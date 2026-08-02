import React, { useEffect, useRef, useState } from "react";
import { detectFaces } from "../utils/faceDetect";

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
  onDetectStart?: () => void;
  onFaces?: (faces: Face[]) => void;
  onError?: (err: unknown) => void;
}

export default function ImageWithFallback({
  fallback,
  src,
  faces,
  status,
  onDetectStart,
  onFaces,
  onError,
  ...props
}: Props) {
  const [imgSrc, setImgSrc] = useState<string | undefined>(src);
  const [isFallback, setIsFallback] = useState(false);
  const [boxes, setBoxes] = useState<React.ReactElement[]>([]);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Reset when a new image is requested.
  useEffect(() => {
    setImgSrc(src);
    setIsFallback(false);
  }, [src]);

  // Position bracket reticles over the rendered image from normalized coords.
  useEffect(() => {
    const image = imgRef.current;
    if (!image) return;

    const draw = () => {
      const rect = image.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const { width, height } = rect;

      const drawn = faces.map((face, index) => {
        const style: React.CSSProperties = {
          top: face.topRow * height,
          left: face.leftCol * width,
          right: width - face.rightCol * width,
          bottom: height - face.bottomRow * height,
        };
        const pct =
          face.score != null ? `${Math.round(face.score * 100)}%` : "detected";
        return (
          <div key={index} className="reticle" style={style}>
            <span className="tl" />
            <span className="tr" />
            <span className="bl" />
            <span className="br" />
            <span className="reticle__tag">FACE · {pct}</span>
          </div>
        );
      });
      setBoxes(drawn);
    };

    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, [faces]);

  const handleLoad = async () => {
    if (isFallback) return;
    const image = imgRef.current;
    if (!image) return;
    try {
      // Ensure pixels are decoded before running the model.
      if (image.decode) {
        try {
          await image.decode();
        } catch {
          /* decode not critical; onLoad already fired */
        }
      }
      onDetectStart?.();
      const detected = await detectFaces(image);
      onFaces?.(detected);
    } catch (err) {
      console.error("[Face detection]", err);
      onError?.(err);
    }
  };

  const handleError = () => {
    setImgSrc(fallback);
    setIsFallback(true);
    onError?.(new Error("Image failed to load"));
  };

  const scanning = status === "loading" || status === "detecting";

  return (
    <div style={{ position: "relative", lineHeight: 0 }}>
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
      {scanning && !isFallback && <div className="scanline" />}
      {!isFallback && boxes}
    </div>
  );
}
