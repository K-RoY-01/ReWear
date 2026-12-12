import type { Request, Response } from 'express';
import * as uploadService from '../services/upload.service';
import { ok, created } from '../utils/http';
import { badRequest, unauthorized } from '../utils/errors';

const userId = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user.id;
};

export async function upload(req: Request, res: Response) {
  if (!req.file) throw badRequest('Attach an image file in the "image" field.');
  const purpose = (req.query.purpose as uploadService.UploadPurpose) || 'wardrobe';
  const asset = await uploadService.storeImage(userId(req), req.file, purpose);
  return created(res, asset, 'Image uploaded.');
}

export async function removeUploaded(req: Request, res: Response) {
  const url = (req.query.url as string) || req.body?.url;
  if (!url) throw badRequest('Provide the image URL to remove.');
  await uploadService.removeImage(userId(req), String(url));
  return ok(res, { ok: true }, 'Image removed.');
}
