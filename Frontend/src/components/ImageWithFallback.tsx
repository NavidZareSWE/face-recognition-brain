import React, { useEffect, useRef, useState } from "react";
import { detectFaces, isCancelled } from "../utils/faceDetect";

type Face = {
  topRow: number;
  leftCol: number;
  bottomRow: number;
  rightCol: number;
  score?: number;
};

interface Props extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallback: string;
  faces: Face[];
  status?: string;
  /** Bumped by the parent to re-run detection on the image already loaded. */
  runKey?: number;
  /** Aborts the in-flight load/detection. */
  signal?: AbortSignal;
  onDetectStart?: () => void;
  onFaces?: (faces: Face[]) => void;
  onCancelled?: () => void;
  onError?: (err: unknown) => void;
}

export default function ImageWithFallback({
  fallback,
  src,
  faces,
  status,
  runKey = 0,
  signal,
  onDetectStart,
  onFaces,
  onCancelled,
  onError,
  ...props
}: Props) {
  const [imgSrc, setImgSrc] = useState<string | undefined>(src);
  const [isFallback, setIsFallback] = useState(false);
  const [decoded, setDecoded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Callbacks change identity on every parent render. Reading them through a
  // ref keeps them out of the detection effect's dependencies, so a parent
  // re-render can't restart a scan that's already running.
  const handlers = useRef({ onDetectStart, onFaces, onCancelled, onError });
  handlers.current = { onDetectStart, onFaces, onCancelled, onError };

  // Reset when a new image is requested.
  useEffect(() => {
    setImgSrc(src);
    setIsFallback(false);
    setDecoded(false);
  }, [src]);

  // Detection runs from an effect rather than straight out of `onLoad`, so a
  // resume (a bumped `runKey`) can re-run it against the same loaded image.
  useEffect(() => {
    if (!decoded || isFallback) return;
    const image = imgRef.current;
    if (!image) return;

    let stale = false;

    (async () => {
      try {
        handlers.current.onDetectStart?.();
        const detected = await detectFaces(image, { signal });
        if (!stale) handlers.current.onFaces?.(detected);
      } catch (err) {
        if (stale) return;
        if (isCancelled(err)) {
          handlers.current.onCancelled?.();
          return;
        }
        console.error("[Face detection]", err);
        handlers.current.onError?.(err);
      }
    })();

    return () => {
      stale = true;
    };
  }, [decoded, runKey, isFallback, signal]);

  const handleLoad = async () => {
    if (isFallback) return;
    const image = imgRef.current;
    if (!image) return;
    // Ensure pixels are decoded before the model reads them.
    if (image.decode) {
      try {
        await image.decode();
      } catch {
        /* decode is best-effort; onLoad already fired */
      }
    }
    setDecoded(true);
  };

  const handleError = () => {
    setImgSrc(fallback);
    setIsFallback(true);
    setDecoded(false);
    handlers.current.onError?.(new Error("Image failed to load"));
  };

  const scanning =
    status === "loading" || status === "detecting" || status === "revealing";
  // During "revealing" the line is still mounted but transitioning to zero
  // opacity, so the sweep never stops mid-stroke - it dissolves.
  const dissolving = status === "revealing";
  const showBoxes = !isFallback && status !== "revealing";

  return (
    <div className="viewport__stage">
      <img
        key={imgSrc}
        ref={imgRef}
        className="viewport__img"
        id="inputImg"
        src={imgSrc || fallback}
        crossOrigin="anonymous"
        onLoad={handleLoad}
        onError={handleError}
        alt="Scanned input"
        {...props}
      />

      {scanning && !isFallback && (
        <div className={`scanline${dissolving ? " scanline--out" : ""}`}>
          <div className="scanline__sweep" />
        </div>
      )}

      {showBoxes &&
        faces.map((face, index) => (
          <div
            key={index}
            className="reticle"
            style={{
              // Percentages instead of measured pixels: the box tracks the
              // image through any resize without a listener or a re-render.
              left: `${face.leftCol * 100}%`,
              top: `${face.topRow * 100}%`,
              width: `${(face.rightCol - face.leftCol) * 100}%`,
              height: `${(face.bottomRow - face.topRow) * 100}%`,
              animationDelay: `${index * 60}ms`,
            }}
          >
            <span className="tl" />
            <span className="tr" />
            <span className="bl" />
            <span className="br" />
            <span className="reticle__tag">
              FACE ·{" "}
              {face.score != null
                ? `${Math.round(face.score * 100)}%`
                : "detected"}
            </span>
          </div>
        ))}
    </div>
  );
}