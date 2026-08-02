import { useContext, useState } from "react";
import { AppContext } from "../../context/AppContext";
import toast from "react-hot-toast";
import { apiFetch } from "../utils/errorHandler";

const Register = () => {
  const { navigate, BACKEND_URL, loadUser } = useContext(AppContext);
  const [registerEmail, setEmail] = useState("");
  const [registerPassword, setPassword] = useState("");
  const [registerName, setName] = useState("");

  const onRegister = async (e) => {
    e.preventDefault();
    if (!registerName || !registerEmail || !registerPassword) {
      toast.error("Please fill in all fields.");
      return;
    }
    try {
      const user = await apiFetch(BACKEND_URL + "/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: registerEmail,
          password: registerPassword,
          name: registerName,
        }),
      });
      if (user.id) {
        loadUser(user);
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
          <p className="eyebrow">Get started</p>
          <h2 className="auth-card__title">Create account</h2>
        </div>

        <form className="form-stack" onSubmit={onRegister}>
          <div>
            <label className="label" htmlFor="name">
              Name
            </label>
            <input
              className="field"
              value={registerName}
              onChange={(e) => setName(e.target.value)}
              id="name"
              name="name"
              type="text"
              required
              placeholder="Your name"
            />
          </div>

          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              className="field"
              value={registerEmail}
              onChange={(e) => setEmail(e.target.value)}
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
              value={registerPassword}
              onChange={(e) => setPassword(e.target.value)}
              id="password"
              name="password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Choose a password"
            />
          </div>

          <button className="btn btn--primary" type="submit">
            Create account
          </button>
        </form>

        <p className="auth-alt">
          Already have an account?{" "}
          <a onClick={() => navigate("/signin")}>Sign in</a>
        </p>
      </div>
    </div>
  );
};

export default Register;
