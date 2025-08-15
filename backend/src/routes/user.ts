// src/routes/user.ts
import { Router } from "express";
import { requireAuth } from "../middlewares/auth";
import { deleteKeys, me, updateKeys } from "../controllers/user.controller";

const router = Router();
router.get("/me", requireAuth, me);
router.put("/me/keys", requireAuth, updateKeys);
router.delete("/me/keys", requireAuth, deleteKeys);

export default router;
