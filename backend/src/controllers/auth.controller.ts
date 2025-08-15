import { Request, Response } from "express";
import { prisma } from "../config/db";
import { logger } from "../config/logger";
import { LoginSchema, RefreshSchema, RegisterSchema } from "../utils/validation";
import { hashPassword, verifyPassword, signAccessToken, signRefreshToken, verifyRefreshToken } from "../services/auth.service";
import { AuditService } from "../services/audit.service";
import { asyncHandler, AppError } from "../middlewares/errorHandler";

export const register = asyncHandler(async (req: Request, res: Response) => {
  const parse = RegisterSchema.safeParse(req.body);
  if (!parse.success) {
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR');
  }

  const { email, password } = parse.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await AuditService.logAction(req, {
      action: 'register_failed',
      metadata: { email, reason: 'email_already_exists' },
      success: false,
      errorMessage: 'Email already registered',
    });
    throw new AppError(409, 'Email already registered', 'EMAIL_EXISTS');
  }

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.create({ 
    data: { email, passwordHash, provider: "local" } 
  });

  const accessToken = signAccessToken(user.id, user.email);
  const refreshToken = signRefreshToken(user.id);
  
  await prisma.user.update({ 
    where: { id: user.id }, 
    data: { lastLoginAt: new Date() } 
  });

  // Audit log
  await AuditService.logRegister(req, user.id, user.email);

  logger.info({ 
    requestId: req.requestId, 
    userId: user.id, 
    email: user.email 
  }, 'User registered successfully');

  return res.status(201).json({
    user: { id: user.id, email: user.email },
    tokens: { accessToken, refreshToken },
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const parse = LoginSchema.safeParse(req.body);
  if (!parse.success) {
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR');
  }

  const { email, password } = parse.data;
  const user = await prisma.user.findUnique({ where: { email } });
  
  if (!user || !user.passwordHash) {
    await AuditService.logLogin(req, '', false, 'Invalid credentials');
    throw new AppError(401, 'Invalid credentials', 'INVALID_CREDENTIALS');
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    await AuditService.logLogin(req, user.id, false, 'Invalid password');
    throw new AppError(401, 'Invalid credentials', 'INVALID_CREDENTIALS');
  }

  const accessToken = signAccessToken(user.id, user.email);
  const refreshToken = signRefreshToken(user.id);
  
  await prisma.user.update({ 
    where: { id: user.id }, 
    data: { lastLoginAt: new Date() } 
  });

  // Audit log
  await AuditService.logLogin(req, user.id);

  logger.info({ 
    requestId: req.requestId, 
    userId: user.id, 
    email: user.email 
  }, 'User logged in successfully');

  return res.json({
    user: { id: user.id, email: user.email },
    tokens: { accessToken, refreshToken },
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const parse = RefreshSchema.safeParse(req.body);
  if (!parse.success) {
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR');
  }

  try {
    const payload = verifyRefreshToken(parse.data.refreshToken);
    if (payload.typ !== "refresh") {
      throw new Error("Invalid token type");
    }
    
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) {
      throw new AppError(401, 'Invalid token', 'INVALID_TOKEN');
    }

    const accessToken = signAccessToken(user.id, user.email);
    const refreshToken = signRefreshToken(user.id);

    // Audit log
    await AuditService.logTokenRefresh(req, user.id);

    return res.json({ tokens: { accessToken, refreshToken } });
  } catch (error) {
    throw new AppError(401, 'Invalid or expired refresh token', 'INVALID_TOKEN');
  }
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  // Get user from token if available (optional for logout)
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  let userId: string | undefined;

  if (token) {
    try {
      const jwt = await import('jsonwebtoken');
      const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET!) as any;
      userId = payload.sub;
    } catch {
      // Ignore invalid token on logout
    }
  }

  // Audit log
  await AuditService.logLogout(req, userId);

  return res.status(204).send();
});