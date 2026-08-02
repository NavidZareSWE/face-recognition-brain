import * as faceapi from "@vladmandic/face-api";

const MODEL_URL = "/models";
const MODEL_NAME = "ssd_mobilenetv1_model";
const MANIFEST_URL = `${MODEL_URL}/${MODEL_NAME}-weights_manifest.json`;

/** Marker written by scripts/copy-models.mjs. */
const PAYLOAD_FORMAT = "base64-weights-v1";

const detectorOptions = new faceapi.SsdMobilenetv1Options({
  minConfidence: 0.5,
});

/**
 * Bytes per stored element, matching the table TensorFlow.js uses when it
 * decodes a weight buffer. Quantized weights are stored in the quantization
 * dtype and expanded on decode, which is why `quantization` wins over `dtype`.
 */
const BYTES_PER_ELEMENT = {
  float32: 4,
  float16: 2,
  int32: 4,
  uint16: 2,
  uint8: 1,
  bool: 1,
  complex64: 8,
};

/** Thrown when the caller aborts. Callers use `isCancelled` to tell it apart. */
export class DetectionCancelled extends Error {
  constructor() {
    super("Detection cancelled");
    this.name = "DetectionCancelled";
  }
}

/** Thrown when the weights can't be fetched or don't look like weights. */
export class ModelLoadError extends Error {
  constructor(message) {
    super(message);
    this.name = "ModelLoadError";
  }
}

export const isCancelled = (err) =>
  err instanceof DetectionCancelled ||
  err?.name === "AbortError" ||
  err?.name === "DetectionCancelled";

const throwIfAborted = (signal) => {
  if (signal?.aborted) throw new DetectionCancelled();
};

/** Yields one frame so pending paint (the scan line, a status change) lands. */
const nextFrame = () =>
  new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });

/**
 * Hands control back to the browser mid-loop.
 *
 * scheduler.yield() is the purpose-built API and keeps this task at the front
 * of the queue when it resumes; setTimeout is the fallback everywhere else.
 * https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield
 */
const yieldToBrowser = () => {
  if (typeof scheduler !== "undefined" && typeof scheduler.yield === "function") {
    return scheduler.yield();
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
};

/**
 * Decodes base64 to an ArrayBuffer without holding the main thread.
 *
 * The weight payload is ~7.5 MB of base64, and a single tight loop over it is
 * one uninterruptible task long enough to drop frames - which is exactly the
 * kind of stall this file is trying to avoid elsewhere. Yielding between
 * chunks lets the browser paint in the gaps. atob() itself is fast; the
 * per-character copy is the expensive part.
 */
const base64ToArrayBuffer = async (base64) => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  const CHUNK = 1 << 18; // 256 KB per slice

  for (let start = 0; start < binary.length; start += CHUNK) {
    const end = Math.min(start + CHUNK, binary.length);
    for (let i = start; i < end; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    if (end < binary.length) await yieldToBrowser();
  }
  return bytes.buffer;
};

/** Byte size a single weight occupies inside the packed buffer. */
const specByteLength = (spec) => {
  const elements = spec.shape.reduce((total, dim) => total * dim, 1);
  const dtype = spec.quantization ? spec.quantization.dtype : spec.dtype;
  const width = BYTES_PER_ELEMENT[dtype];
  if (!width) {
    throw new ModelLoadError(`Unsupported weight dtype "${dtype}".`);
  }
  return elements * width;
};

/**
 * Fetches one shard and returns its bytes.
 *
 * The base64-JSON form is the one `scripts/copy-models.mjs` produces; a raw
 * binary is still accepted so an older `public/models` folder keeps working.
 * Every failure mode reports what actually came back, because the alternative
 * is TensorFlow.js reporting a tensor shape mismatch several layers away from
 * the real cause.
 */
const fetchShard = async (url, signal) => {
  let response;
  try {
    response = await fetch(url, { signal });
  } catch (err) {
    if (isCancelled(err)) throw new DetectionCancelled();
    throw new ModelLoadError(`Could not reach ${url}: ${err.message}`);
  }

  if (!response.ok) {
    throw new ModelLoadError(
      `${url} returned HTTP ${response.status}. The model files are missing ` +
        "from /public/models - run `npm run setup:models`."
    );
  }

  if (url.endsWith(".json")) {
    const payload = await response.json();

    if (payload?.format !== PAYLOAD_FORMAT || typeof payload.data !== "string") {
      throw new ModelLoadError(
        `${url} is not a ${PAYLOAD_FORMAT} payload. Re-run ` +
          "`npm run setup:models` to regenerate it."
      );
    }

    const buffer = await base64ToArrayBuffer(payload.data);

    if (payload.byteLength && buffer.byteLength !== payload.byteLength) {
      throw new ModelLoadError(
        `${url} decoded to ${buffer.byteLength} bytes but declares ` +
          `${payload.byteLength}. The file is truncated.`
      );
    }
    return buffer;
  }

  const buffer = await response.arrayBuffer();

  // A zero-length body is the signature of a download-manager extension
  // intercepting the request, or of an SPA fallback serving index.html.
  if (buffer.byteLength === 0) {
    throw new ModelLoadError(
      `${url} returned an empty body (content-type ` +
        `"${response.headers.get("content-type") || "unknown"}"). A browser ` +
        "download-manager extension may be intercepting it."
    );
  }
  return buffer;
};

/**
 * Loads the SSD MobileNet v1 weights and installs them on the face-api net.
 *
 * This mirrors what `net.loadFromUri()` does internally - fetch the manifest,
 * fetch the shards it lists, decode, hand the tensor map to the net - but with
 * the fetching under our control so requests are abortable and failures are
 * legible. `loadFromWeightMap` and `tf.io.decodeWeights` are both part of the
 * package's public API surface.
 *
 * face-api NeuralNetwork source:
 * https://github.com/vladmandic/face-api/blob/master/src/NeuralNetwork.ts
 * tf.io.decodeWeights:
 * https://js.tensorflow.org/api/latest/#io.decodeWeights
 */
const loadSsdModel = async (signal) => {
  await faceapi.tf.ready();
  throwIfAborted(signal);

  let manifest;
  try {
    const response = await fetch(MANIFEST_URL, { signal });
    if (!response.ok) {
      throw new ModelLoadError(
        `${MANIFEST_URL} returned HTTP ${response.status}. Run ` +
          "`npm run setup:models` to populate /public/models."
      );
    }
    manifest = await response.json();
  } catch (err) {
    if (isCancelled(err)) throw new DetectionCancelled();
    if (err instanceof ModelLoadError) throw err;
    throw new ModelLoadError(`Could not read the model manifest: ${err.message}`);
  }

  if (!Array.isArray(manifest) || manifest.length === 0) {
    throw new ModelLoadError("The model manifest is empty or malformed.");
  }

  const specs = manifest.flatMap((group) => group.weights);
  const shardPaths = manifest.flatMap((group) => group.paths);

  const buffers = [];
  for (const path of shardPaths) {
    throwIfAborted(signal);
    buffers.push(await fetchShard(`${MODEL_URL}/${path}`, signal));
  }
  throwIfAborted(signal);

  const received = buffers.reduce((total, buf) => total + buf.byteLength, 0);
  const expected = specs.reduce((total, spec) => total + specByteLength(spec), 0);

  // Catch a short buffer here, where the message can say so, rather than
  // letting the decoder fail on whichever tensor happens to run out first.
  if (received < expected) {
    throw new ModelLoadError(
      `Weights are incomplete: got ${received} bytes, expected ${expected}.`
    );
  }

  faceapi.nets.ssdMobilenetv1.loadFromWeightMap(
    faceapi.tf.io.decodeWeights(buffers, specs)
  );
};

/**
 * One tiny inference on a blank canvas. The first real detection otherwise
 * pays for backend kernel setup on top of the actual work, which is the part
 * that reads as a freeze. Failures here are ignored on purpose - this is an
 * optimisation, not a prerequisite.
 */
const warmUp = async () => {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  try {
    await faceapi.detectAllFaces(canvas, detectorOptions);
  } catch {
    /* ignored */
  }
};

let modelPromise = null;
let modelAbort = null;

/**
 * Loads the model once and shares the result.
 *
 * A rejected attempt clears the cached promise, so a retry after a failed or
 * cancelled load actually retries instead of replaying the same error - which
 * is what the previous version did.
 *
 * The app runs one detection at a time, so a caller's `signal` aborts the
 * shared load directly.
 */
export const loadModels = (signal) => {
  if (faceapi.nets.ssdMobilenetv1.isLoaded) return Promise.resolve();

  if (!modelPromise) {
    modelAbort = new AbortController();
    modelPromise = loadSsdModel(modelAbort.signal)
      .then(warmUp)
      .catch((err) => {
        modelPromise = null;
        modelAbort = null;
        throw err;
      });
  }

  if (!signal) return modelPromise;

  const onAbort = () => modelAbort?.abort();
  signal.addEventListener("abort", onAbort, { once: true });
  return modelPromise.finally(() =>
    signal.removeEventListener("abort", onAbort)
  );
};

/**
 * Starts the download in the background so the first scan doesn't pay for it.
 *
 * Deferred to idle time: this kicks off on mount, and both the fetch handling
 * and the warm-up inference want main-thread time that the initial render has
 * a better claim on. Safe to call more than once; errors surface later, on the
 * real detection.
 * https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback
 */
export const prefetchModels = () => {
  const start = () =>
    loadModels().catch(() => {
      /* reported when a detection is actually requested */
    });

  if (typeof requestIdleCallback === "function") {
    requestIdleCallback(start, { timeout: 2000 });
  } else {
    setTimeout(start, 300);
  }
};

/**
 * Runs detection and returns boxes in normalized (0-1) image coordinates.
 *
 * On cancellation this throws `DetectionCancelled`. Note the limit: an abort
 * before the forward pass starts skips the work entirely, but once the pass is
 * running there is no way to interrupt it - TensorFlow.js exposes no such
 * control. The result is discarded instead, so the UI stops immediately even
 * though the computation finishes.
 */
export const detectFaces = async (imageEl, { signal } = {}) => {
  throwIfAborted(signal);
  await loadModels(signal);
  throwIfAborted(signal);

  // Give the browser a frame first: the status change that shows the scan line
  // is queued at this point, and the forward pass will occupy the main thread.
  await nextFrame();
  throwIfAborted(signal);

  const detections = await faceapi.detectAllFaces(imageEl, detectorOptions);
  throwIfAborted(signal);

  return detections.map((detection) => {
    const { x, y, width, height } = detection.relativeBox;
    return {
      leftCol: x,
      topRow: y,
      rightCol: x + width,
      bottomRow: y + height,
      score: detection.score,
    };
  });
};