import { useContext, useState } from "react";
import toast from "react-hot-toast";
import Rank from "./Rank";
import ImageLinkForm from "./ImageLinkForm";
import FaceRecognition from "./FaceRecognition";
import { AppContext } from "../../context/AppContext";
import { apiFetch } from "../utils/errorHandler";

const MainApp = () => {
  const { BACKEND_URL, user, setUser } = useContext(AppContext);
  const [imageURL, setImageURL] = useState("");
  const [faces, setFaces] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | detecting | done | error

  // Called by the form with a ready-to-load (proxied) image URL.
  const handleScan = (proxiedUrl) => {
    setFaces([]);
    setStatus("loading");
    setImageURL(proxiedUrl);
  };

  const handleDetectStart = () => setStatus("detecting");

  // Detection finished — record the boxes, log the scan, update the count.
  const handleFaces = async (boxes) => {
    setFaces(boxes);
    setStatus("done");
    toast.success(
      boxes.length === 0
        ? "No faces found in that image."
        : `${boxes.length} face${boxes.length === 1 ? "" : "s"} detected.`
    );

    try {
      const entryData = await apiFetch(BACKEND_URL + "/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id }),
      });
      if (entryData?.success) {
        setUser((prev) => ({ ...prev, entries: entryData.entries.entries }));
      }
    } catch {
      // Toast already shown by apiFetch
    }
  };

  const handleError = () => {
    setStatus("error");
    toast.error("Couldn't read that image. Try a different URL.");
  };

  const busy = status === "loading" || status === "detecting";

  return (
    <div className="console">
      <Rank status={status} faceCount={faces.length} />
      <ImageLinkForm onScan={handleScan} busy={busy} />
      <FaceRecognition
        imageURL={imageURL}
        faces={faces}
        status={status}
        onDetectStart={handleDetectStart}
        onFaces={handleFaces}
        onError={handleError}
      />
    </div>
  );
};

export default MainApp;
