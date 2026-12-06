/**
 * Đăng ký route vào Express và xác thực/phân quyền trước khi gọi controller.
 */
import express from "express";
import { routes } from "./index.js";
import { authenticate } from "../services/auth.service.js";
import { requireEmailForAction } from "../middleware/email-action-policy.js";

const router = express.Router();
for (const [method, path, controller, access] of routes) {
  router[method.toLowerCase()]("/" + path, async (req, res, next) => {
    try {
      req.urlObject = new URL(req.originalUrl, "http://localhost");
      if (access !== "public" && (access !== "optional" || req.headers.authorization)) {
        req.user = await authenticate(req, access === "admin");
      }
      requireEmailForAction(method, path, req.user);
      await controller(req, res, next);
    } catch (error) {
      next(error);
    }
  });
}
export default router;
