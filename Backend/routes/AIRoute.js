import express from "express";
import { proxyImage } from "../controllers/ProxyController.js";

// Routes related to the in-browser face detector.
// Detection itself runs client-side (TensorFlow.js); this router only proxies
// the source image so the browser can read its pixels without CORS problems.
const AIRouter = express.Router();
AIRouter.get("/proxy-image", proxyImage);

export default AIRouter;
