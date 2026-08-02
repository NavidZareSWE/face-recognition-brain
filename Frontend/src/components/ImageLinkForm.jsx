import { useContext, useState } from "react";
import toast from "react-hot-toast";
import { AppContext } from "../../context/AppContext";

const isWhitespaceString = (str) => !str.replace(/\s/g, "").length;

const ImageLinkForm = ({ onScan, busy }) => {
  const [inputValue, setInputValue] = useState("");
  const { BACKEND_URL } = useContext(AppContext);

  const isValidURL = (input) => {
    if (input.length === 0) {
      toast.error("You haven't entered anything.");
      return false;
    }
    if (isWhitespaceString(input)) {
      toast.error("That's just whitespace.");
      return false;
    }
    const pattern =
      /^(https?:\/\/)?(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&//=]*)$/;
    if (!pattern.test(input)) {
      toast.error("That doesn't look like a valid URL.");
      return false;
    }
    return true;
  };

  const submit = () => {
    const raw = inputValue.trim();
    if (!isValidURL(raw)) return;
    // Route the image through the backend proxy so the browser can read its
    // pixels for detection regardless of the source host's CORS policy.
    const proxied = `${BACKEND_URL}/api/ai/proxy-image?url=${encodeURIComponent(
      raw
    )}`;
    onScan(proxied);
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") submit();
  };

  return (
    <div className="panel scan-form">
      <p className="scan-form__hint">
        Paste an image URL and SmartBrain will outline every face it finds.
      </p>
      <div className="scan-form__row">
        <input
          className="field"
          placeholder="https://images.example.com/photo.jpg"
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button
          className="btn btn--primary"
          onClick={submit}
          disabled={busy}
        >
          {busy ? "Scanning…" : "Detect faces"}
        </button>
      </div>
    </div>
  );
};

export default ImageLinkForm;
