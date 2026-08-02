import Navigation from "./components/Navigation";
import { Routes, Route } from "react-router-dom";
import { useContext, useEffect } from "react";
import { Toaster } from "react-hot-toast";
import MainApp from "./components/MainApp";
import SignIn from "./components/SignIn";
import Register from "./components/Register";
import { AppContext } from "../context/AppContext";
import Welcome from "./components/Welcome";
import RequireAuth from "./components/RequireAuth";

const App = () => {
  const { navigate, user } = useContext(AppContext);

  useEffect(() => {
    if (user.id !== "") navigate("/home");
  }, [navigate, user.id]);

  return (
    <div className="app-shell">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 5000,
          style: {
            background: "#141b24",
            color: "#e8eef5",
            border: "1px solid #253040",
            fontFamily: "'JetBrains Mono', ui-monospace, monospace",
            fontSize: "0.85rem",
          },
          error: { iconTheme: { primary: "#ff6b6b", secondary: "#141b24" } },
          success: { iconTheme: { primary: "#4fe3c1", secondary: "#141b24" } },
        }}
      />
      <Navigation />
      <main className="app-main">
        <Routes>
          {/* Public */}
          <Route key={"/"} path={"/"} element={<Welcome />} />
          <Route key={"signin"} path={"/signin"} element={<SignIn />} />
          <Route key={"register"} path={"/register"} element={<Register />} />
          {/* Protected */}
          <Route element={<RequireAuth user={user} />}>
            <Route key={"home"} path={"/home"} element={<MainApp />} />
          </Route>
        </Routes>
      </main>
    </div>
  );
};

export default App;
