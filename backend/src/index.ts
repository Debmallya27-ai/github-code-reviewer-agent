import express from "express";
import cors from "cors";
import helmet from "helmet";
import { ENV } from "./config/env";
import { httpLogger, logger } from "./config/logger";
import { requestIdMiddleware } from "./middlewares/requestId";
import { errorHandler } from "./middlewares/errorHandler";
import authRoutes from "./routes/auth";
import userRoutes from "./routes/user";

const app = express();

// Trust proxy (for proper IP detection behind reverse proxies)
app.set('trust proxy', 1);

// Core middlewares (order matters!)
app.use(requestIdMiddleware);  // Must be first to generate request ID
app.use(httpLogger);           // Pino HTTP logger (replaces Morgan)
app.use(cors());
app.use(helmet());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Routes
app.use("/auth", authRoutes);
app.use("/", userRoutes);

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ 
    status: "ok", 
    timestamp: new Date().toISOString(),
    requestId: req.requestId,
    environment: process.env.NODE_ENV || 'development'
  });
});

// 404 handler
app.use((req, res) => {
  logger.warn({ 
    requestId: req.requestId, 
    method: req.method, 
    url: req.url 
  }, 'Route not found');
  
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
      requestId: req.requestId,
    },
  });
});

// Global error handler (must be last)
app.use(errorHandler);

// Graceful shutdown handling
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

// Start server
app.listen(ENV.PORT, () => {
  logger.info({ port: ENV.PORT }, `🚀 Server running on port ${ENV.PORT}`);
});