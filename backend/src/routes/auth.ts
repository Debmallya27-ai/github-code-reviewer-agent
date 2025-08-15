// src/routes/auth.ts
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { login, logout, refresh, register } from "../controllers/auth.controller";

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/refresh", authLimiter, refresh);
router.post("/logout", logout);

export default router;
