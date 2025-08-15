import { Request, Response } from "express";
import { prisma } from "../config/db";
import { LoginSchema, RefreshSchema, RegisterSchema } from "../utils/validation";
import { hashPassword, verifyPassword, signAccessToken, signRefreshToken, verifyRefreshToken } from "../services/auth.service";

export async function register(req: Request, res: Response) {
  const parse = RegisterSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  const { email, password } = parse.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return res.status(409).json({ error: "email already registered" });

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({ data: { email, passwordHash, provider: "local" } });

  const accessToken = signAccessToken(user.id, user.email);
  const refreshToken = signRefreshToken(user.id);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  return res.status(201).json({
    user: { id: user.id, email: user.email },
    tokens: { accessToken, refreshToken },
  });
}

export async function login(req: Request, res: Response) {
  const parse = LoginSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  const { email, password } = parse.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash) return res.status(401).json({ error: "invalid credentials" });

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return res.status(401).json({ error: "invalid credentials" });

  const accessToken = signAccessToken(user.id, user.email);
  const refreshToken = signRefreshToken(user.id);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  return res.json({
    user: { id: user.id, email: user.email },
    tokens: { accessToken, refreshToken },
  });
}

export async function refresh(req: Request, res: Response) {
  const parse = RefreshSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  try {
    const payload = verifyRefreshToken(parse.data.refreshToken);
    if (payload.typ !== "refresh") throw new Error("bad token");
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) return res.status(401).json({ error: "invalid token" });

    const accessToken = signAccessToken(user.id, user.email);
    const refreshToken = signRefreshToken(user.id);

    return res.json({ tokens: { accessToken, refreshToken } });
  } catch {
    return res.status(401).json({ error: "invalid or expired refresh token" });
  }
}

export async function logout(_req: Request, res: Response) {
  // stateless for now — client discards tokens.
  return res.status(204).send();
}
