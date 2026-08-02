import { useContext, useState } from "react";
import { AppContext } from "../../context/AppContext";
import toast from "react-hot-toast";
import { apiFetch } from "../utils/errorHandler";

const SignIn = () => {
  const { navigate, BACKEND_URL, loadUser } = useContext(AppContext);
  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");

  const onSubmitSignIn = async (e) => {
    e.preventDefault();
    if (!signInEmail || !signInPassword) {
      toast.error("Please fill in all fields.");
      return;
    }
    try {
      const data = await apiFetch(BACKEND_URL + "/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: signInEmail, password: signInPassword }),
      });
      if (data.success) {
        loadUser(data.user);
        navigate("/home");
      }
    } catch {
      // Toast already shown by apiFetch
    }
  };

  return (
    <div className="auth-wrap">
      <div className="panel auth-card">
        <div className="auth-card__head">
          <p className="eyebrow">Welcome back</p>
          <h2 className="auth-card__title">Sign in</h2>
        </div>

        <form className="form-stack" onSubmit={onSubmitSignIn}>
          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              className="field"
              value={signInEmail}
              onChange={(e) => setSignInEmail(e.target.value)}
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="label" htmlFor="password">
              Password
            </label>
            <input
              className="field"
              value={signInPassword}
              onChange={(e) => setSignInPassword(e.target.value)}
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
            />
          </div>

          <button className="btn btn--primary" type="submit">
            Sign in
          </button>
        </form>

        <p className="auth-alt">
          New here?{" "}
          <a onClick={() => navigate("/register")}>Create an account</a>
        </p>
      </div>
    </div>
  );
};

export default SignIn;
