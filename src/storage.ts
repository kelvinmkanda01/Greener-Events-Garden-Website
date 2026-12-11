import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { config } from "./config.js";

const allowedTypes = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/avif", ".avif"]
]);
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const client = config.r2Enabled
  ? new S3Client({
      region: "auto",
      endpoint: `https://${config.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.R2_ACCESS_KEY_ID,
        secretAccessKey: config.R2_SECRET_ACCESS_KEY
      }
    })
  : null;

export function isAllowedImageType(contentType: string): boolean {
  return allowedTypes.has(contentType);
}

export async function createImageUploadUrl(
  originalName: string,
  contentType: string,
  sizeBytes: number
): Promise<{ key: string; uploadUrl: string; publicUrl: string }> {
  if (!client || !config.r2Enabled) {
    throw Object.assign(new Error("Media storage is not configured yet."), { statusCode: 503 });
  }
  const extension = allowedTypes.get(contentType);
  if (!extension || sizeBytes < 1 || sizeBytes > MAX_IMAGE_BYTES) {
    throw Object.assign(new Error("Unsupported image type or file size."), { statusCode: 400 });
  }

  const key = `site-media/${randomUUID()}${extension}`;
  const command = new PutObjectCommand({
    Bucket: config.R2_BUCKET_NAME,
    Key: key,
    ContentType: contentType,
    ContentLength: sizeBytes
  });
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 300 });
  const publicUrl = `${config.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/${key}`;
  return { key, uploadUrl, publicUrl };
}

export async function verifyUploadedImage(key: string, expectedType: string, expectedSize: number): Promise<boolean> {
  if (!client || !config.r2Enabled) return false;
  try {
    const result = await client.send(new HeadObjectCommand({ Bucket: config.R2_BUCKET_NAME, Key: key }));
    return result.ContentType === expectedType && result.ContentLength === expectedSize;
  } catch {
    return false;
  }
}

export function isManagedMediaKey(key: string): boolean {
  return key.startsWith("site-media/") && !key.includes("..");
}