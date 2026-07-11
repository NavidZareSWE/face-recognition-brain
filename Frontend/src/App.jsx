import Navigation from "./components/Navigation";
import { Routes, Route } from "react-router-dom";
import ParticlesBg from "particles-bg";
import { useContext, useEffect, useState } from "react";
import { Toaster } from "react-hot-toast";
import MainApp from "./components/MainApp";
import SignIn from "./components/SignIn";
import Register from "./components/Register";
import { AppContext } from "../context/AppContext";
import Welcome from "./components/Welcome";
import RequireAuth from "./components/RequireAuth";

const App = () => {
  // const { token, setToken, navigate } = useContext(AppContext);
  const { navigate, user } = useContext(AppContext);
  const [imageURL, setImageURL] = useState("");

  useEffect(() => {
    if (user.id !== "") navigate("/home");
  }, [navigate, user.id]);



  return (
    <div className="App">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 5000,
          error: {
            style: {
              background: "#FEE2E2",
              color: "#991B1B",
            },
          },
        }}
      />
      <ParticlesBg color="#ffffff" num={100} type="cobweb" bg={true} />
      {/* <Navigation token={token} setToken={setToken} /> */}
      <Navigation />
      <Routes>
          {/* Public */}
        <Route key={"/"} path={"/"} element={<Welcome />} />
        <Route key={"signin"} path={"/signin"} element={<SignIn />} />
        <Route key={"register"} path={"/register"} element={<Register />} />
        {/* Protected */}
        <Route element={<RequireAuth user={user} />}>
        <Route
          key={MainApp}
          path={"/home"}
          element={<MainApp setImageURL={setImageURL} imageURL={imageURL} />}
          />
          </Route>
      </Routes>
    </div>
  );
};

export default App;
