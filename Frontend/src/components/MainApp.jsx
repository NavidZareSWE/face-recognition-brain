import { useCallback, useContext, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import Rank from "./Rank";
import ImageLinkForm from "./ImageLinkForm";
import FaceRecognition from "./FaceRecognition";
import { AppContext } from "../../context/AppContext";
import { prefetchModels } from "../utils/faceDetect";

/**
 * How long the scan line takes to dissolve before the boxes appear. Must match
 * the `.scanline` opacity transition in index.css.
 */
const REVEAL_MS = 450;

const MainApp = () => {
  const { BACKEND_URL, user, setUser, refreshUser } = useContext(AppContext);
  const [imageURL, setImageURL] = useState("");
  const [faces, setFaces] = useState([]);
  // idle | loading | detecting | revealing | done | cancelled | error
  const [status, setStatus] = useState("idle");
  const [runKey, setRunKey] = useState(0);
  const [signal, setSignal] = useState(null);

  const controllerRef = useRef(null);
  const revealTimer = useRef(null);

  const clearRevealTimer = () => {
    if (revealTimer.current) {
      clearTimeout(revealTimer.current);
      revealTimer.current = null;
    }
  };

  // Start fetching the weights while the user is still typing a URL, so the
  // first scan doesn't begin with a multi-megabyte download.
  useEffect(() => {
    prefetchModels();
    return () => {
      clearRevealTimer();
      controllerRef.current?.abort();
    };
  }, []);

  // The scan counter lives in the database. Re-read it whenever the tab comes
  // back into view, so a POST /image that failed earlier corrects itself on
  // the next look rather than leaving the number permanently behind.
  // (The first read happens in AppContext, on mount.)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshUser();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refreshUser]);

  const startRun = () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setSignal(controller.signal);
    return controller;
  };

  // Called by the form with a ready-to-load (proxied) image URL.
  const handleScan = (proxiedUrl) => {
    clearRevealTimer();
    startRun();
    setFaces([]);
    setStatus("loading");
    setImageURL(proxiedUrl);
  };

  const handleCancel = () => {
    clearRevealTimer();
    controllerRef.current?.abort();
    setStatus("cancelled");
  };

  const handleResume = () => {
    clearRevealTimer();
    startRun();
    setFaces([]);
    setStatus("detecting");
    // Re-runs detection against the image that's already loaded, without
    // re-fetching it through the proxy.
    setRunKey((key) => key + 1);
  };

  const handleReset = () => {
    clearRevealTimer();
    controllerRef.current?.abort();
    controllerRef.current = null;
    setSignal(null);
    setFaces([]);
    setImageURL("");
    setStatus("idle");
  };

  const handleDetectStart = () => setStatus("detecting");

  const handleCancelled = () => setStatus("cancelled");

  /**
   * Records the scan and syncs the counter.
   *
   * Deliberately not routed through `apiFetch`: this is bookkeeping the user
   * didn't ask for, so a failure shouldn't raise a toast over their results.
   * If the write fails, `refreshUser` re-reads the authoritative value.
   */
  const recordScan = useCallback(async () => {
    if (!user.id || !BACKEND_URL) return;
    try {
      const res = await fetch(`${BACKEND_URL}/image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: user.id }),
      });
      const data = await res.json();

      if (res.ok && Number.isFinite(Number(data?.entries))) {
        setUser((prev) => ({ ...prev, entries: Number(data.entries) }));
        return;
      }
      console.warn("[Scan count] Server did not confirm the increment.", data);
      await refreshUser();
    } catch (err) {
      console.warn("[Scan count] Could not record the scan.", err);
      await refreshUser();
    }
  }, [BACKEND_URL, user.id, setUser, refreshUser]);

  // Detection finished. Hold the boxes back until the scan line has faded, so
  // the sweep never appears to stall - it runs, dissolves, then the reticles
  // land.
  const handleFaces = (boxes) => {
    setStatus("revealing");
    recordScan();

    clearRevealTimer();
    revealTimer.current = setTimeout(() => {
      revealTimer.current = null;
      setFaces(boxes);
      setStatus("done");
      toast.success(
        boxes.length === 0
          ? "No faces found in that image."
          : `${boxes.length} face${boxes.length === 1 ? "" : "s"} detected.`
      );
    }, REVEAL_MS);
  };

  const handleError = (err) => {
    clearRevealTimer();
    setStatus("error");
    toast.error(
      err?.name === "ModelLoadError"
        ? "Couldn't load the detector. Check the console for details."
        : "Couldn't read that image. Try a different URL."
    );
  };

  const busy =
    status === "loading" || status === "detecting" || status === "revealing";

  return (
    <div className="console">
      <Rank status={status} faceCount={faces.length} />
      <ImageLinkForm
        onScan={handleScan}
        onCancel={handleCancel}
        onResume={handleResume}
        onReset={handleReset}
        busy={busy}
        cancelled={status === "cancelled"}
      />
      <FaceRecognition
        imageURL={imageURL}
        faces={faces}
        status={status}
        runKey={runKey}
        signal={signal}
        onDetectStart={handleDetectStart}
        onFaces={handleFaces}
        onCancelled={handleCancelled}
        onError={handleError}
      />
    </div>
  );
};

export default MainApp;
