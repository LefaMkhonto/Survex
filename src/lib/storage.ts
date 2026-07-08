import { getServerSupabaseClient } from "./supabase";
import { v4 as uuidv4 } from "uuid";
import type { SupabaseClient } from "@supabase/supabase-js";

const BUCKET_NAME = "A-Class";

export const STORAGE_BUCKETS = {
  businessImages: "business-images",
  listingImages: "listing-images",
  // Private bucket for arbitration evidence files. Must be created in Supabase
  // dashboard: Storage → New bucket → "dispute-evidence" → Private.
  disputeEvidence: "dispute-evidence",
} as const;

const IMAGE_MIME_EXTENSION_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
};

const DOCUMENT_MIME_EXTENSION_MAP: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "text/plain": "txt",
  "text/csv": "csv",
};

const ATTACHMENT_IMAGE_MIME_EXTENSION_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const ATTACHMENT_MIME_EXTENSION_MAP: Record<string, string> = {
  ...ATTACHMENT_IMAGE_MIME_EXTENSION_MAP,
  ...DOCUMENT_MIME_EXTENSION_MAP,
};

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export type AttachmentKind = "image" | "document";

export const classifyAttachmentMime = (mimeType: string): AttachmentKind =>
  mimeType.startsWith("image/") ? "image" : "document";

export const isAllowedAttachmentMime = (mimeType: string): boolean =>
  mimeType in ATTACHMENT_MIME_EXTENSION_MAP;

const parseDataUrl = (dataUrl: string) => {
  const matches = dataUrl.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/,
  );

  if (!matches) {
    throw new Error("Invalid image format");
  }

  const [, mimeType, base64Data] = matches;
  const extension = IMAGE_MIME_EXTENSION_MAP[mimeType] || "png";

  return { mimeType, base64Data, extension };
};

const buildPublicObjectPath = (
  folder: string,
  filePrefix: string,
  extension: string,
) => `${folder}/${filePrefix}-${Date.now()}.${extension}`;

const extractStoragePathFromUrl = (urlValue: string, bucket: string) => {
  try {
    const url = new URL(urlValue);
    const publicMarker = `/storage/v1/object/public/${bucket}/`;
    const signedMarker = `/storage/v1/object/sign/${bucket}/`;

    const publicIndex = url.pathname.indexOf(publicMarker);
    if (publicIndex !== -1) {
      return decodeURIComponent(
        url.pathname.slice(publicIndex + publicMarker.length),
      );
    }

    const signedIndex = url.pathname.indexOf(signedMarker);
    if (signedIndex !== -1) {
      return decodeURIComponent(
        url.pathname.slice(signedIndex + signedMarker.length),
      );
    }

    return "";
  } catch {
    return "";
  }
};

export const getStoragePathFromReference = (
  filePathOrUrl: string,
  bucket: string,
) => {
  if (!filePathOrUrl) {
    return "";
  }

  if (
    filePathOrUrl.startsWith("http://") ||
    filePathOrUrl.startsWith("https://")
  ) {
    return extractStoragePathFromUrl(filePathOrUrl, bucket);
  }

  return filePathOrUrl;
};

export const uploadPublicImageFromDataUrl = async ({
  supabase,
  bucket,
  folder,
  filePrefix,
  dataUrl,
}: {
  supabase: SupabaseClient;
  bucket: string;
  folder: string;
  filePrefix: string;
  dataUrl: string;
}) => {
  const { mimeType, base64Data, extension } = parseDataUrl(dataUrl);
  const filePath = buildPublicObjectPath(folder, filePrefix, extension);
  const imageBuffer = Buffer.from(base64Data, "base64");

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(filePath, imageBuffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Upload failed: ${uploadError.message}`);
  }

  const { data: imageUrlData } = supabase.storage
    .from(bucket)
    .getPublicUrl(filePath);

  if (!imageUrlData?.publicUrl) {
    throw new Error("Failed to generate public URL");
  }

  return {
    path: filePath,
    publicUrl: imageUrlData.publicUrl,
  };
};

const parseAttachmentDataUrl = (dataUrl: string) => {
  const matches = dataUrl.match(/^data:([a-zA-Z0-9.+/-]+);base64,([\s\S]+)$/);

  if (!matches) {
    throw new Error("Invalid attachment format");
  }

  const [, mimeType, base64Data] = matches;

  if (!isAllowedAttachmentMime(mimeType)) {
    throw new Error(`Unsupported attachment type: ${mimeType}`);
  }

  return {
    mimeType,
    base64Data,
    extension: ATTACHMENT_MIME_EXTENSION_MAP[mimeType],
  };
};

export const uploadPublicFileFromDataUrl = async ({
  supabase,
  bucket,
  folder,
  filePrefix,
  dataUrl,
}: {
  supabase: SupabaseClient;
  bucket: string;
  folder: string;
  filePrefix: string;
  dataUrl: string;
}) => {
  const { mimeType, base64Data, extension } = parseAttachmentDataUrl(dataUrl);
  const fileBuffer = Buffer.from(base64Data, "base64");

  if (fileBuffer.byteLength > MAX_ATTACHMENT_BYTES) {
    throw new Error("Attachment exceeds the 10MB size limit");
  }

  const filePath = buildPublicObjectPath(folder, filePrefix, extension);

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(filePath, fileBuffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Upload failed: ${uploadError.message}`);
  }

  const { data: fileUrlData } = supabase.storage
    .from(bucket)
    .getPublicUrl(filePath);

  if (!fileUrlData?.publicUrl) {
    throw new Error("Failed to generate public URL");
  }

  return {
    path: filePath,
    publicUrl: fileUrlData.publicUrl,
    mimeType,
  };
};

export const getStoragePathFromPublicUrl = (
  publicUrl: string,
  bucket: string,
) => {
  return extractStoragePathFromUrl(publicUrl, bucket);
};

export const deletePublicImageByUrl = async ({
  supabase,
  bucket,
  publicUrl,
}: {
  supabase: SupabaseClient;
  bucket: string;
  publicUrl: string;
}) => {
  const filePath = getStoragePathFromPublicUrl(publicUrl, bucket);
  if (!filePath) {
    return;
  }

  const { error } = await supabase.storage.from(bucket).remove([filePath]);

  if (error) {
    console.error("Failed to delete image from storage:", error);
  }
};

export const deleteImageByReference = async ({
  supabase,
  bucket,
  filePathOrUrl,
}: {
  supabase: SupabaseClient;
  bucket: string;
  filePathOrUrl: string;
}) => {
  const filePath = getStoragePathFromReference(filePathOrUrl, bucket);
  if (!filePath) {
    return;
  }

  const { error } = await supabase.storage.from(bucket).remove([filePath]);

  if (error) {
    console.error("Failed to delete image from storage:", error);
  }
};

export const getSignedUrlForBucketFile = async ({
  bucket,
  filePathOrUrl,
  expiresIn = 3600,
}: {
  bucket: string;
  filePathOrUrl: string;
  expiresIn?: number;
}): Promise<string> => {
  const filePath = getStoragePathFromReference(filePathOrUrl, bucket);
  if (!filePath) {
    return "";
  }

  const supabase = getServerSupabaseClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(filePath, expiresIn);

  if (error) {
    throw new Error(`Failed to create signed URL: ${error.message}`);
  }

  return data?.signedUrl || "";
};

export const getPublicUrlForBucketFile = ({
  bucket,
  filePathOrUrl,
}: {
  bucket: string;
  filePathOrUrl: string;
}): string => {
  const filePath = getStoragePathFromReference(filePathOrUrl, bucket);
  if (!filePath) {
    return "";
  }

  const supabase = getServerSupabaseClient();
  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);

  return data?.publicUrl || "";
};

/**
 * Upload a file to Supabase Storage
 * @param file - The file to upload (File or Blob)
 * @param fileName - Optional custom filename (will generate UUID-based name if not provided)
 * @param userId - Optional user ID (will use the current user if not provided)
 * @returns Promise<string> - The file path (not URL) for storage in database
 */
export async function uploadFileToSupabase(
  file: File | Blob,
  fileName?: string,
  userId?: string,
): Promise<string> {
  try {
    const supabase = getServerSupabaseClient();

    // Get the user ID if not provided
    const uid = userId || (await supabase.auth.getUser()).data.user?.id;
    if (!uid) {
      throw new Error("User not authenticated");
    }

    // Generate a unique filename if not provided
    const uniqueFileName = fileName || `${uuidv4()}-${Date.now()}.pdf`;

    // Upload to user-specific folder
    const filePath = `${uid}/${uniqueFileName}`;
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }

    if (!data) {
      throw new Error("No data returned from upload");
    }

    // Return the path (not URL) - we'll generate signed URLs when needed
    return data.path;
  } catch (error) {
    console.error("Error uploading file to Supabase:", error);
    throw error;
  }
}

/**
 * Get a signed URL for a file (valid for 1 hour)
 * @param filePath - The path of the file in storage
 * @returns Promise<string> - The signed URL
 */
export async function getSignedUrl(filePath: string): Promise<string> {
  try {
    const supabase = getServerSupabaseClient();

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(filePath, 3600); // 1 hour expiry

    if (error) {
      throw new Error(`Failed to create signed URL: ${error.message}`);
    }

    if (!data?.signedUrl) {
      throw new Error("No signed URL returned");
    }

    return data.signedUrl;
  } catch (error) {
    console.error("Error creating signed URL:", error);
    throw error;
  }
}

/**
 * Delete a file from Supabase Storage
 * @param filePathOrUrl - The file path or public URL of the file to delete
 */
export async function deleteFileFromSupabase(
  filePathOrUrl: string,
): Promise<void> {
  try {
    const supabase = getServerSupabaseClient();

    // Extract path from URL if it's a URL
    let filePath = filePathOrUrl;

    // Check if it's a URL and extract the path
    if (filePathOrUrl.includes("http")) {
      const pathMatch = filePathOrUrl.match(/A-Class\/(.+?)(\?|$)/);
      if (!pathMatch) {
        throw new Error("Invalid file URL format");
      }
      filePath = pathMatch[1];
    }

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([filePath]);

    if (error) {
      throw new Error(`Delete failed: ${error.message}`);
    }
  } catch (error) {
    console.error("Error deleting file from Supabase:", error);
    throw error;
  }
}
