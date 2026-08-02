import { useContext } from "react";
import { AppContext } from "../../context/AppContext";

const ReticleGlyph = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="2" />
  </svg>
);

const Navigation = () => {
  const { navigate, user, loadUser } = useContext(AppContext);

  const signedIn = user.id !== "";

  const brand = (
    <div
      className="brand"
      onClick={() => navigate(signedIn ? "/home" : "/")}
      role="button"
      tabIndex={0}
    >
      <span className="brand__glyph">
        <ReticleGlyph />
      </span>
      <span className="brand__name">
        Smart<b>Brain</b>
      </span>
    </div>
  );

  const signOut = () => {
    loadUser({ id: "", name: "", password: "", email: "", entries: 0, joined: "" });
    localStorage.clear("token");
    navigate("/signin");
  };

  return (
    <header className="topbar">
      {brand}
      <nav className="nav-actions">
        {signedIn ? (
          <button className="btn btn--ghost" onClick={signOut}>
            Sign out
          </button>
        ) : (
          <>
            <button className="btn btn--ghost" onClick={() => navigate("/signin")}>
              Sign in
            </button>
            <button className="btn" onClick={() => navigate("/register")}>
              Create account
            </button>
          </>
        )}
      </nav>
    </header>
  );
};

export default Navigation;
