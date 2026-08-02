import { useContext } from "react";
import { AppContext } from "../../context/AppContext";

const STATUS_LABEL = {
  idle: "Ready",
  loading: "Loading image…",
  detecting: "Detecting…",
  revealing: "Drawing results…",
  done: "Detection complete",
  cancelled: "Scan cancelled",
  error: "Detection failed",
};

const Rank = ({ status = "idle" }) => {
  const { user } = useContext(AppContext);

  return (
    <div className="panel status-strip">
      <div>
        <p className="eyebrow">{STATUS_LABEL[status] || "Ready"}</p>
        <div className="status-strip__greeting">Hi {user.name || "there"}</div>
      </div>
      <div className="stat">
        <span className="stat__label">Scans</span>
        <span className="stat__value">{Number(user.entries) || 0}</span>
      </div>
    </div>
  );
};

export default Rank;
