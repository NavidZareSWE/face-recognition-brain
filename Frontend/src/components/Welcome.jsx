import { useContext } from "react";
import { AppContext } from "../../context/AppContext";

const Welcome = () => {
  const { navigate } = useContext(AppContext);
  return (
    <section className="hero">
      <p className="eyebrow">Computer vision · runs in your browser</p>
      <h1 className="hero__title">
        See who&rsquo;s in <em>the frame</em>.
      </h1>
      <p className="hero__sub">
        Paste an image URL and SmartBrain outlines every face it finds. Detection
        runs locally with TensorFlow.js — no upload, no API key, nothing leaves
        the page.
      </p>
      <div className="hero__cta">
        <button className="btn btn--primary" onClick={() => navigate("/register")}>
          Create account
        </button>
        <button className="btn" onClick={() => navigate("/signin")}>
          Sign in
        </button>
      </div>
    </section>
  );
};

export default Welcome;
