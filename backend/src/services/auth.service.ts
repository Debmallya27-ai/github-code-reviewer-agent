import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../config/db";

const ACCESS_TTL = process.env.ACCESS_TOKEN_TTL || "15m";
const REFRESH_TTL = process.env.REFRESH_TOKEN_TTL || "7d";
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!;

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function signAccessToken(userId: string, email: string) {
  return jwt.sign(
    { sub: userId, email }, 
    ACCESS_SECRET, 
    { expiresIn: ACCESS_TTL as jwt.SignOptions['expiresIn'] }
  );
}

export function signRefreshToken(userId: string) {
  return jwt.sign(
    { sub: userId, typ: "refresh" }, 
    REFRESH_SECRET, 
    { expiresIn: REFRESH_TTL as jwt.SignOptions['expiresIn'] }
  );
}

export function verifyRefreshToken(token: string) {
  try {
    return jwt.verify(token, REFRESH_SECRET) as { sub: string; typ: string; iat: number; exp: number };
  } catch (error) {
    throw new Error('Invalid or expired refresh token');
  }
}

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email } });
}