import dotenv from "dotenv";

// Load environment variables
dotenv.config();

export const ENV = {
  // Server
  PORT: parseInt(process.env.PORT || "3000", 10),
  NODE_ENV: process.env.NODE_ENV || "development",
  
  // Database
  DATABASE_URL: process.env.DATABASE_URL!,
  
  // Security & Encryption
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY!,
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET!,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET!,
  
  // Token TTL
  ACCESS_TOKEN_TTL: process.env.ACCESS_TOKEN_TTL || "15m",
  REFRESH_TOKEN_TTL: process.env.REFRESH_TOKEN_TTL || "7d",
  
  // Logging
  LOG_LEVEL: process.env.LOG_LEVEL || "info",
  
  // GitHub OAuth (for Phase 3)
  GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID || "",
  GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET || "",
  GITHUB_CALLBACK_URL: process.env.GITHUB_CALLBACK_URL || "http://localhost:3000/auth/github/callback",
  
  // Webhooks
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET || "",
  
  // Development helpers
  isDevelopment: process.env.NODE_ENV === "development",
  isProduction: process.env.NODE_ENV === "production",
  isTest: process.env.NODE_ENV === "test",
} as const;

// Validation: Check required environment variables
const requiredVars = [
  'DATABASE_URL',
  'ENCRYPTION_KEY', 
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET'
] as const;

const missingVars = requiredVars.filter(varName => !process.env[varName]);

if (missingVars.length > 0) {
  const errorMessage = `❌ Missing required environment variables:\n${missingVars.map(v => `  - ${v}`).join('\n')}`;
  console.error(errorMessage);
  process.exit(1);
}

// Optional validation warnings (won't crash app)
const optionalVars = [
  'GITHUB_CLIENT_ID',
  'GITHUB_CLIENT_SECRET',
] as const;

if (ENV.NODE_ENV === 'development') {
  const missingOptional = optionalVars.filter(varName => !process.env[varName]);
  if (missingOptional.length > 0) {
    console.warn(`⚠️  Optional environment variables missing (needed for GitHub OAuth):\n${missingOptional.map(v => `  - ${v}`).join('\n')}`);
  }
}

// Type safety: Export types for better IDE support
export type Environment = typeof ENV;