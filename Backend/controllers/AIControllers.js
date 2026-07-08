import { ClarifaiStub, grpc } from "clarifai-nodejs-grpc";
import { smartBrainModel } from "../config/Clarifai.js";
import { Errors } from "../errors/errorCodes.js";

const detectFace = (req, res, next) => {
  let faceDetects = [];
  const { imgUrl } = req.body;

  if (!imgUrl) {
    return next(Errors.missingFields(["imgUrl"]));
  }

  const PAT = smartBrainModel.authConfig.pat;
  const USER_ID = smartBrainModel.authConfig.userId;
  const APP_ID = smartBrainModel.authConfig.appId;
  const MODEL_ID = smartBrainModel.modelId;
  const MODEL_VERSION_ID = smartBrainModel.modelVersionId;

  if (!PAT || !USER_ID || !APP_ID || !MODEL_ID) {
    console.error("[Config Error] Missing Clarifai configuration keys.");
    return next(Errors.missingConfig(["CLARIFAI_API_KEY", "CLARIFAI_USER_ID", "CLARIFAI_APP_ID", "CLARIFAI_MODEL_ID"]));
  }

  const IMAGE_URL = imgUrl;
  ///////////////////////////////////////////////////////////////////////////////////
  // YOU DO NOT NEED TO CHANGE ANYTHING BELOW THIS LINE TO RUN THIS EXAMPLE
  ///////////////////////////////////////////////////////////////////////////////////
  const stub = ClarifaiStub.grpc();
  // This will be used by every Clarifai endpoint call
  const metadata = new grpc.Metadata();
  metadata.set("authorization", "Key " + PAT);
  // To use a local text file, uncomment the following lines
  // const fs = require("fs");
  // const imageBytes = fs.readFileSync(IMAGE_FILE_LOCATION);

  stub.PostModelOutputs(
    {
      user_app_id: {
        user_id: USER_ID,
        app_id: APP_ID,
      },
      model_id: MODEL_ID,
      version_id: MODEL_VERSION_ID, // This is optional. Defaults to the latest model version
      inputs: [
        {
          data: {
            image: {
              url: IMAGE_URL,
              // base64: imageBytes,
              allow_duplicate_url: true,
            },
          },
        },
      ],
    },
    metadata,
    (err, response) => {
      if (err) {
        console.error("[Clarifai gRPC Error]", err.message);
        return next(Errors.aiServiceUnavailable());
      }

      if (response.status.code !== 10000) {
        console.error("[Clarifai API Error]", response.status.description);
        return next(Errors.aiServiceError(response.status.description));
      }

      const regions = response.outputs[0].data.regions;

      if (!regions || regions.length === 0) {
        return res.json({ success: true, faceDetects: [] });
      }

      regions.forEach((region) => {
        // Accessing and rounding the bounding box values
        const boundingBox = region.region_info.bounding_box;
        const topRow = boundingBox.top_row.toFixed(3);
        const leftCol = boundingBox.left_col.toFixed(3);
        const bottomRow = boundingBox.bottom_row.toFixed(3);
        const rightCol = boundingBox.right_col.toFixed(3);

        region.data.concepts.forEach((concept) => {
          // Accessing and rounding the concept value
          const name = concept.name;
          const value = concept.value.toFixed(4);
          faceDetects.push({
            topRow,
            leftCol,
            bottomRow,
            rightCol,
          });
        });
      });
      res.json({ success: true, faceDetects });
    }
  );
};

export { detectFace };
