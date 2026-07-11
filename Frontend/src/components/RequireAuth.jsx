import { Navigate, Outlet, useLocation } from "react-router-dom";

function RequireAuth({ user }) {
  const location = useLocation();
  if (user.id === "") {
    return <Navigate to="/" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

export default RequireAuth