import dotenv from "dotenv";
dotenv.config();

export const ENV = {
  PORT: process.env.PORT || 3000,
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY || "default_key",
};
