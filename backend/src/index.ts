import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { ENV } from "./config/env";
import authRoutes from "./routes/auth";
import userRoutes from "./routes/user";
const app = express();

// Middlewares
app.use(cors());
app.use(helmet());
app.use(express.json());
app.use(morgan("dev"));
app.use("/auth", authRoutes);
app.use("/", userRoutes)
// Health route
app.get("/let's start with phase2 I ", (_req, res) => {
  res.json({ status: "ok" });
});

app.listen(ENV.PORT, () => {
  console.log(`🚀 Server running on port ${ENV.PORT}`);
});
