/**
 * Cấu hình ứng dụng Express: CORS, JSON, giới hạn yêu cầu, route và xử lý lỗi.
 */
import express from "express";
import cors from "cors";
import router from "./routes/express-router.js";
import { errorHandler } from "./middleware/error-handler.js";
import { requestLimits } from "./middleware/request-limits.js";
import { allowedOrigins } from "./config/cors.js";
import { authAttemptLimits } from "./middleware/auth-attempt-limits.js";

const app = express();

app.disable("x-powered-by");
// Render đặt một reverse proxy trước ứng dụng; local giữ mặc định để không tin IP do client khai.
if (process.env.RENDER === "true") app.set("trust proxy", 1);
app.use((req, res, next) => {
  if (req.headers.origin && !allowedOrigins.includes(req.headers.origin))
    return res.status(403).json({ success: false, error: "Origin không được phép." });
  next();
});
app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
    exposedHeaders: ["Retry-After"],
  }),
);
app.use(requestLimits());
app.use(express.json({ limit: "64kb" }));
app.use(authAttemptLimits());

app.use("/api", router);
app.get("/", (req, res) => res.json({ service: "Auction API", health: "/api/health" }));
app.use((req, res) => res.status(404).json({ success: false, error: "API không tồn tại." }));
app.use(errorHandler);

export default app;
