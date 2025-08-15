import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { logger } from "../config/logger";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public code?: string,
    public isOperational: boolean = true
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  const requestId = req.requestId || 'unknown';
  
  // Default error response
  let statusCode = 500;
  let message = 'Internal server error';
  let code = 'INTERNAL_ERROR';
  let details: any = undefined;

  // Handle different error types
  if (err instanceof AppError) {
    // Custom application errors
    statusCode = err.statusCode;
    message = err.message;
    code = err.code || 'APP_ERROR';
  } else if (err instanceof ZodError) {
    // Validation errors
    statusCode = 400;
    message = 'Validation failed';
    code = 'VALIDATION_ERROR';
    details = err.flatten();
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    // Database errors
    statusCode = 400;
    code = 'DATABASE_ERROR';
    
    switch (err.code) {
      case 'P2002':
        message = 'Resource already exists';
        code = 'DUPLICATE_ERROR';
        break;
      case 'P2025':
        message = 'Resource not found';
        code = 'NOT_FOUND';
        statusCode = 404;
        break;
      case 'P2003':
        message = 'Invalid reference';
        code = 'INVALID_REFERENCE';
        break;
      default:
        message = 'Database operation failed';
    }
  } else if (err.name === 'JsonWebTokenError') {
    // JWT errors
    statusCode = 401;
    message = 'Invalid token';
    code = 'INVALID_TOKEN';
  } else if (err.name === 'TokenExpiredError') {
    // JWT expired
    statusCode = 401;
    message = 'Token expired';
    code = 'TOKEN_EXPIRED';
  } else if (err.name === 'SyntaxError' && err.message.includes('JSON')) {
    // Malformed JSON in request body
    statusCode = 400;
    message = 'Invalid JSON in request body';
    code = 'INVALID_JSON';
  }

  // Log the error
  const errorContext = {
    requestId,
    statusCode,
    code,
    message,
    userId: (req as any).user?.id,
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  };

  if (statusCode >= 500) {
    // Server errors - log with full stack trace
    logger.error({
      ...errorContext,
      error: {
        name: err.name,
        message: err.message,
        stack: err.stack,
      },
    }, 'Server error occurred');
  } else {
    // Client errors - log as warning
    logger.warn(errorContext, 'Client error occurred');
  }

  // Prepare response
  const errorResponse: any = {
    error: {
      code,
      message,
      requestId,
    },
  };

  // Add details for validation errors in development
  if (details && process.env.NODE_ENV === 'development') {
    errorResponse.error.details = details;
  }

  // Add stack trace in development for server errors
  if (statusCode >= 500 && process.env.NODE_ENV === 'development') {
    errorResponse.error.stack = err.stack;
  }

  res.status(statusCode).json(errorResponse);
}

// Async error wrapper
export function asyncHandler(fn: Function) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}