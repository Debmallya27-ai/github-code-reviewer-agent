import { z } from "zod";

export const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export const LoginSchema = RegisterSchema;

export const RefreshSchema = z.object({
  refreshToken: z.string().min(10),
});

export const UpdateKeysSchema = z.object({
  githubToken: z.string().min(20).optional(),
  llmApiKey: z.string().min(10).optional(),
}).refine(d => d.githubToken || d.llmApiKey, {
  message: "Provide at least one of githubToken or llmApiKey",
});
