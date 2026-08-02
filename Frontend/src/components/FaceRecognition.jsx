import LoadingImage from "./LoadingImage";
import { Suspense, lazy } from "react";

const ImageWithFallback = lazy(() => import("./ImageWithFallback"));

const FaceRecognition = ({
  imageURL,
  faces,
  status,
  onDetectStart,
  onFaces,
  onError,
}) => {
  if (imageURL === "") return null;

  return (
    <div className="center" style={{ display: "flex", justifyContent: "center" }}>
      <div className="viewport">
        {/* bottom viewfinder ticks; top two come from CSS ::before/::after */}
        <span className="corner bl" />
        <span className="corner br" />
        <div className="viewport__frame">
          <Suspense fallback={<LoadingImage />}>
            <ImageWithFallback
              fallback="/404 - Not Found.jpg"
              src={imageURL}
              faces={faces}
              status={status}
              onDetectStart={onDetectStart}
              onFaces={onFaces}
              onError={onError}
            />
          </Suspense>
        </div>
      </div>
    </div>
  );
};

export default FaceRecognition;
