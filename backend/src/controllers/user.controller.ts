import { Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { logger } from "../config/logger";
import { UpdateKeysSchema } from "../utils/validation";
import { encryptToBlob } from "../utils/crypto";
import { AuthedRequest } from "../middlewares/auth";
import { AuditService } from "../services/audit.service";
import { asyncHandler, AppError } from "../middlewares/errorHandler";

export const me = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const user = await prisma.user.findUnique({ 
    where: { id: req.user!.id },
    select: {
      id: true,
      email: true,
      provider: true,
      githubUsername: true,
      githubAvatarUrl: true,
      createdAt: true,
      lastLoginAt: true,
      updatedAt: true,
    }
  });
  
  if (!user) {
    throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
  }
  
  return res.json(user);
});

export const updateKeys = asyncHandler(async (req: AuthedRequest, res: Response) => {
  const parse = UpdateKeysSchema.safeParse(req.body);
  if (!parse.success) {
    throw new AppError(400, 'Validation failed', 'VALIDATION_ERROR');
  }

  // Use proper Prisma typing instead of 'any'
  const updates: Prisma.UserUpdateInput = {};
  const keyTypes: string[] = [];

  if (parse.data.githubToken) {
    updates.githubTokenEnc = encryptToBlob(parse.data.githubToken);
    keyTypes.push('github');
  }
  
  if (parse.data.llmApiKey) {
    updates.llmApiKeyEnc = encryptToBlob(parse.data.llmApiKey);
    keyTypes.push('llm');
  }

  const user = await prisma.user.update({ 
    where: { id: req.user!.id }, 
    data: updates 
  });

  // Audit log
  await AuditService.logKeyUpdate(req, req.user!.id, keyTypes);

  logger.info({
    requestId: req.requestId,
    userId: req.user!.id,
    keyTypes,
  }, 'User keys updated');

  return res.json({ 
    ok: true, 
    updatedAt: user.updatedAt,
    keyTypes,
  });
});

export const deleteKeys = asyncHandler(async (req: AuthedRequest, res: Response) => {
  // Fix: Use Prisma.DbNull instead of null for database NULL values
  await prisma.user.update({
    where: { id: req.user!.id },
    data: { 
      githubTokenEnc: Prisma.DbNull, 
      llmApiKeyEnc: Prisma.DbNull 
    },
  });

  // Audit log
  await AuditService.logKeyDelete(req, req.user!.id);

  logger.info({
    requestId: req.requestId,
    userId: req.user!.id,
  }, 'User keys deleted');

  return res.status(204).send();
});