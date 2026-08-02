/**
 * Prepares the pretrained face-api weights that ship inside @vladmandic/face-api
 * for serving from Frontend/public/models.
 *
 * Why this isn't a plain copy any more
 * -----------------------------------
 * The upstream weights are raw binaries (`*.bin`, served as
 * application/octet-stream). Browser download-manager extensions (IDM and
 * friends) hook responses by file extension and content type, and when one of
 * them claims the request the page gets a "save file?" prompt and an empty
 * response body. TensorFlow.js then fails while decoding the first tensor:
 *
 *   Based on the provided shape, [1,1,512,9], the tensor should have 4608
 *   values but has 0
 *
 * To keep the bytes out of reach of extension heuristics, each shard is
 * re-emitted as a genuine JSON document with the payload base64-encoded, and
 * the model manifest is rewritten to point at it. `src/utils/faceDetect.js`
 * decodes it back to an ArrayBuffer before handing it to TensorFlow.js.
 *
 * Base64 inflates the payload by ~33% on disk, but JSON responses are
 * text/compressible, so what actually travels the wire is usually close to the
 * original size. The decode itself is a single pass over the buffer.
 *
 * Runs automatically after `npm install` (postinstall) and can be re-run with
 * `npm run setup:models`. It never fails the install.
 */
import { access, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");
const source = resolve(projectRoot, "node_modules/@vladmandic/face-api/model");
const dest = resolve(projectRoot, "public/models");

/**
 * Only the detectors the app actually loads. Everything else in the upstream
 * model folder (recognition, landmarks, expressions, age/gender) is ~7 MB of
 * weights this project never asks for, so it isn't published.
 */
const MODELS = ["ssd_mobilenetv1_model"];

/** Payload marker read back by faceDetect.js, so a stale/foreign file is caught. */
const PAYLOAD_FORMAT = "base64-weights-v1";

/** `ssd_mobilenetv1_model.bin` -> `ssd_mobilenetv1_model.weights.json` */
const toJsonShardName = (path) => `${path.replace(/\.bin$/, "")}.weights.json`;

async function emitModel(name) {
  const manifestName = `${name}-weights_manifest.json`;
  const manifest = JSON.parse(
    await readFile(resolve(source, manifestName), "utf8")
  );

  let totalBytes = 0;

  for (const group of manifest) {
    const rewritten = [];

    for (const shardPath of group.paths) {
      const bytes = await readFile(resolve(source, shardPath));
      const shardName = toJsonShardName(shardPath);

      await writeFile(
        resolve(dest, shardName),
        JSON.stringify({
          format: PAYLOAD_FORMAT,
          source: shardPath,
          byteLength: bytes.byteLength,
          data: bytes.toString("base64"),
        })
      );

      totalBytes += bytes.byteLength;
      rewritten.push(shardName);
    }

    group.paths = rewritten;
  }

  await writeFile(resolve(dest, manifestName), JSON.stringify(manifest));
  return totalBytes;
}

async function main() {
  try {
    await access(source);
  } catch {
    console.warn(
      "[setup:models] @vladmandic/face-api model folder not found yet.\n" +
        "               Run `npm install` first, then `npm run setup:models`."
    );
    return;
  }

  await mkdir(dest, { recursive: true });

  // Clear the directory rather than merging. Leftover `*.bin` files from an
  // earlier version of this script would still be served, and a download
  // manager grabbing one of those is exactly the failure being avoided.
  for (const entry of await readdir(dest)) {
    await rm(resolve(dest, entry), { recursive: true, force: true });
  }

  for (const name of MODELS) {
    const bytes = await emitModel(name);
    console.log(
      `[setup:models] ${name}: ${(bytes / 1024 / 1024).toFixed(1)} MB -> ${dest}`
    );
  }
}

main().catch((err) => {
  console.warn("[setup:models] Skipped:", err.message);
});
