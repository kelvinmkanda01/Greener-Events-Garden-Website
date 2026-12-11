import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand
} from "@aws-sdk/client-s3";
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
): Promise<{ key: string; uploadUrl: string; publicUrl: string; headers: { "Content-Type": string } }> {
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

  return { key: objectKey, uploadUrl, publicUrl, headers: { "Content-Type": contentType } };
}

export function hasExpectedImageSignature(bytes: Uint8Array, contentType: string): boolean {
  const data = Buffer.from(bytes);
  if (contentType === "image/jpeg") {
    return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (contentType === "image/png") {
    return data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (contentType === "image/webp") {
    return data.length >= 12 &&
      data.toString("ascii", 0, 4) === "RIFF" &&
      data.toString("ascii", 8, 12) === "WEBP";
  }
  if (contentType === "image/avif") {
    return data.length >= 12 &&
      data.toString("ascii", 4, 8) === "ftyp" &&
      ["avif", "avis"].includes(data.toString("ascii", 8, 12));
  }
  return false;
}

export async function verifyUploadedImage(
  objectKey: string,
  expectedContentType: string,
  expectedSizeBytes: number
): Promise<boolean> {
  if (
    !storageClient ||
    !config.r2Enabled ||
    !isManagedMediaKey(objectKey) ||
    !isAllowedImageType(expectedContentType) ||
    expectedSizeBytes < 1 ||
    expectedSizeBytes > MAX_IMAGE_BYTES
  ) return false;

  try {
    const objectMetadata = await storageClient.send(
      new HeadObjectCommand({ Bucket: config.R2_BUCKET_NAME, Key: objectKey })
    );
    if (
      objectMetadata.ContentType !== expectedContentType ||
      objectMetadata.ContentLength !== expectedSizeBytes
    ) return false;

    // Content-Type metadata is supplied by the uploader, so verify the actual file signature too.
    const object = await storageClient.send(
      new GetObjectCommand({
        Bucket: config.R2_BUCKET_NAME,
        Key: objectKey,
        Range: "bytes=0-31"
      })
    );
    if (!object.Body) return false;
    const signature = await object.Body.transformToByteArray();
    return hasExpectedImageSignature(signature, expectedContentType);
  } catch {
    return false;
  }
}

export async function deleteManagedImage(objectKey: string): Promise<void> {
  if (!storageClient || !config.r2Enabled || !isManagedMediaKey(objectKey)) {
    throw Object.assign(new Error("Media storage is not configured for this asset."), { statusCode: 503 });
  }
  await storageClient.send(new DeleteObjectCommand({
    Bucket: config.R2_BUCKET_NAME,
    Key: objectKey
  }));
}

export function isManagedMediaKey(objectKey: string): boolean {
  return /^site-media\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp|avif)$/.test(objectKey);
}

export function isAllowedPublicMediaUrl(publicUrl: string): boolean {
  if (!config.R2_PUBLIC_BASE_URL) return false;
  try {
    const expectedBase = new URL(config.R2_PUBLIC_BASE_URL);
    const candidate = new URL(publicUrl);
    const expectedPath = `${expectedBase.pathname.replace(/\/$/, "")}/site-media/`;
    if (
      candidate.origin !== expectedBase.origin ||
      candidate.protocol !== "https:" ||
      candidate.username !== "" ||
      candidate.password !== "" ||
      candidate.search !== "" ||
      candidate.hash !== "" ||
      !candidate.pathname.startsWith(expectedPath)
    ) return false;

    const objectKey = `site-media/${candidate.pathname.slice(expectedPath.length)}`;
    return isManagedMediaKey(objectKey);
  } catch {
    return false;
  }
}
