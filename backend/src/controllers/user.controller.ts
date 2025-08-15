import { Response } from "express";
import { prisma } from "../config/db";
import { UpdateKeysSchema } from "../utils/validation";
import { encryptToBlob } from "../utils/crypto";
import { AuthedRequest } from "../middlewares/auth";

export async function me(req: AuthedRequest, res: Response) {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) return res.status(404).json({ error: "not found" });
  return res.json({
    id: user.id,
    email: user.email,
    provider: user.provider,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    // never return encrypted blobs or secrets here
  });
}

export async function updateKeys(req: AuthedRequest, res: Response) {
  const parse = UpdateKeysSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });

  const updates: any = {};
  if (parse.data.githubToken) updates.githubTokenEnc = encryptToBlob(parse.data.githubToken);
  if (parse.data.llmApiKey) updates.llmApiKeyEnc = encryptToBlob(parse.data.llmApiKey);

  const user = await prisma.user.update({ where: { id: req.user!.id }, data: updates });
  return res.json({ ok: true, updatedAt: user.updatedAt });
}

export async function deleteKeys(req: AuthedRequest, res: Response) {
  await prisma.user.update({
    where: { id: req.user!.id },
    data: { githubTokenEnc: null, llmApiKeyEnc: null },
  });
  return res.status(204).send();
}
