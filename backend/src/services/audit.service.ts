import { Request } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../config/db";
import { logger } from "../config/logger";

export interface AuditLogData {
  userId?: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  metadata?: Record<string, any>;
  success?: boolean;
  errorMessage?: string;
}

export class AuditService {
  static async logAction(req: Request, data: AuditLogData) {
    const requestId = req.requestId;
    const ipAddress = req.ip || req.connection.remoteAddress || null;
    const userAgent = req.get('User-Agent') || null;

    // Use proper Prisma typing for audit log creation
    const auditData:  Prisma.AuditLogUncheckedCreateInput  = {
      userId: data.userId || null,
      action: data.action,
      resourceType: data.resourceType || null,
      resourceId: data.resourceId || null,
      requestId,
      ipAddress,
      userAgent,
      // Fix: Use Prisma.DbNull for null JSON values instead of plain null
      metadata: data.metadata ? data.metadata : Prisma.DbNull,
      success: data.success ?? true,
      errorMessage: data.errorMessage || null,
    };

    try {
      // Save to database
      await prisma.auditLog.create({ data: auditData });

      // Also log to application logger for immediate visibility
      const logContext = {
        requestId,
        userId: data.userId,
        action: data.action,
        resourceType: data.resourceType,
        resourceId: data.resourceId,
        success: data.success ?? true,
        ipAddress,
        userAgent,
        metadata: data.metadata,
      };

      if (data.success !== false) {
        logger.info(logContext, `Audit: ${data.action}`);
      } else {
        logger.warn(logContext, `Audit Failed: ${data.action} - ${data.errorMessage}`);
      }
    } catch (error) {
      // Never fail the main request due to audit logging issues
      logger.error(
        { error: error instanceof Error ? error.message : error, requestId, originalData: data },
        'Failed to save audit log'
      );
    }
  }

  // Convenience methods for common actions
  static async logLogin(req: Request, userId: string, success: boolean = true, errorMessage?: string) {
    await this.logAction(req, {
      userId,
      action: 'login',
      resourceType: 'user',
      resourceId: userId,
      success,
      errorMessage,
    });
  }

  static async logRegister(req: Request, userId: string, email: string) {
    await this.logAction(req, {
      userId,
      action: 'register',
      resourceType: 'user',
      resourceId: userId,
      metadata: { email },
    });
  }

  static async logKeyUpdate(req: Request, userId: string, keyTypes: string[]) {
    await this.logAction(req, {
      userId,
      action: 'update_keys',
      resourceType: 'user',
      resourceId: userId,
      metadata: { keyTypes },
    });
  }

  static async logKeyDelete(req: Request, userId: string) {
    await this.logAction(req, {
      userId,
      action: 'delete_keys',
      resourceType: 'user',
      resourceId: userId,
    });
  }

  static async logTokenRefresh(req: Request, userId: string) {
    await this.logAction(req, {
      userId,
      action: 'refresh_token',
      resourceType: 'user',
      resourceId: userId,
    });
  }

  static async logLogout(req: Request, userId?: string) {
    await this.logAction(req, {
      userId,
      action: 'logout',
      resourceType: 'user',
      resourceId: userId,
    });
  }
}