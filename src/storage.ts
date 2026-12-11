import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { config } from "./config.js";

const ALLOWED_IMAGE_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/avif", ".avif"]
]);
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const storageClient = config.r2Enabled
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
  return ALLOWED_IMAGE_TYPES.has(contentType);
}

export async function createImageUploadUrl(
  _originalName: string,
  contentType: string,
  sizeBytes: number
): Promise<{ key: string; uploadUrl: string; publicUrl: string }> {
  if (!storageClient || !config.r2Enabled) {
    throw Object.assign(new Error("Image storage has not been configured."), { statusCode: 503 });
  }

  const extension = ALLOWED_IMAGE_TYPES.get(contentType);
  if (!extension || sizeBytes < 1 || sizeBytes > MAX_IMAGE_BYTES) {
    throw Object.assign(new Error("Choose a supported image smaller than 10 MB."), { statusCode: 400 });
  }

  const objectKey = `site-media/${randomUUID()}${extension}`;
  const uploadCommand = new PutObjectCommand({
    Bucket: config.R2_BUCKET_NAME,
    Key: objectKey,
    ContentType: contentType,
    ContentLength: sizeBytes
  });
  const uploadUrl = await getSignedUrl(storageClient, uploadCommand, { expiresIn: 300 });
  const publicUrl = `${config.R2_PUBLIC_BASE_URL.replace(/\/$/, "")}/${objectKey}`;

  return { key: objectKey, uploadUrl, publicUrl };
}

export async function verifyUploadedImage(
  objectKey: string,
  expectedContentType: string,
  expectedSizeBytes: number
): Promise<boolean> {
  if (!storageClient || !config.r2Enabled) return false;

  try {
    const objectMetadata = await storageClient.send(
      new HeadObjectCommand({ Bucket: config.R2_BUCKET_NAME, Key: objectKey })
    );
    return (
      objectMetadata.ContentType === expectedContentType &&
      objectMetadata.ContentLength === expectedSizeBytes
    );
  } catch {
    return false;
  }
}

export function isManagedMediaKey(objectKey: string): boolean {
  return /^site-media\/[0-9a-f-]{36}\.(jpg|png|webp|avif)$/.test(objectKey);
}

export function isAllowedPublicMediaUrl(publicUrl: string): boolean {
  if (!config.R2_PUBLIC_BASE_URL) return false;
  try {
    const expectedBase = new URL(config.R2_PUBLIC_BASE_URL);
    const candidate = new URL(publicUrl);
    return (
      candidate.origin === expectedBase.origin &&
      candidate.pathname.startsWith(`${expectedBase.pathname.replace(/\/$/, "")}/site-media/`) &&
      candidate.protocol === "https:"
    );
  } catch {
    return false;
  }
}