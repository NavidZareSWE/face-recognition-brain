import * as faceapi from "@vladmandic/face-api";

const MODEL_URL = "/models";
const detectorOptions = new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 });

let modelLoadPromise = null;

export const loadModels = () => {
  if (!modelLoadPromise) {
    modelLoadPromise = faceapi.tf
      .ready() // wait for whichever backend (webgl/wasm/cpu) finishes initializing
      .then(() => faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL));
  }
  return modelLoadPromise;
};

export const detectFaces = async (imageEl) => {
  await loadModels();

  const detections = await faceapi.detectAllFaces(imageEl, detectorOptions);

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