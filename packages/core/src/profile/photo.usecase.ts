import { eq } from "drizzle-orm";
import { db, userPhoto } from "@planchie/db";
import { devDeletePhoto, devGetPhoto, devSetPhoto, isDevProfileMode } from "./dev-store";
import { photoMime, validateAndCleanPhotoStrict, type PhotoValidation } from "./image";

/**
 * Profile photo usecase — validate + EXIF-strip + store the owner's photo.
 *
 * The photo is stored as cleaned bytes (metadata removed) and served only via
 * an owner-scoped API route. Uploading a photo does NOT change the active image
 * source by itself; the caller decides whether to point `avatarUrl` at it (see
 * `setActiveImageSource`). This keeps avatar choice and uploaded photo
 * independent, as the spec requires.
 */

export const PHOTO_ROUTE = "/api/profile/photo";

export interface StoredPhotoMeta {
  mime: string;
  byteSize: number;
  updatedAt: number;
}

export type UploadPhotoResult =
  | { ok: true; meta: StoredPhotoMeta }
  | { ok: false; error: NonNullable<PhotoValidation["error"]>; message: string };

/** Validate, clean, and store a photo for the owner. Replaces any previous one. */
export async function uploadProfilePhoto(userId: string, bytes: Buffer): Promise<UploadPhotoResult> {
  const v = await validateAndCleanPhotoStrict(bytes);
  if (!v.ok || !v.cleaned || !v.format) {
    return { ok: false, error: v.error ?? "corrupt", message: v.message ?? "فایل معتبر نیست" };
  }
  const mime = photoMime(v.format);
  const byteSize = v.cleaned.length;

  if (isDevProfileMode()) {
    devSetPhoto(userId, { data: v.cleaned, mime, byteSize });
    return { ok: true, meta: { mime, byteSize, updatedAt: Date.now() } };
  }

  await db
    .insert(userPhoto)
    .values({ userId, data: v.cleaned, mime, byteSize: String(byteSize) })
    .onConflictDoUpdate({
      target: userPhoto.userId,
      set: { data: v.cleaned, mime, byteSize: String(byteSize), updatedAt: new Date() },
    });
  return { ok: true, meta: { mime, byteSize, updatedAt: Date.now() } };
}

/** Read the owner's stored photo bytes (for the owner-scoped serving route). */
export async function getProfilePhoto(
  userId: string,
): Promise<{ data: Buffer; mime: string } | null> {
  if (isDevProfileMode()) {
    const p = devGetPhoto(userId);
    return p ? { data: p.data, mime: p.mime } : null;
  }
  const [row] = await db
    .select({ data: userPhoto.data, mime: userPhoto.mime })
    .from(userPhoto)
    .where(eq(userPhoto.userId, userId))
    .limit(1);
  return row ? { data: Buffer.from(row.data), mime: row.mime } : null;
}

/** Whether the owner has an uploaded photo (drives the «حذف عکس» affordance). */
export async function hasProfilePhoto(userId: string): Promise<boolean> {
  if (isDevProfileMode()) return devGetPhoto(userId) !== null;
  const [row] = await db
    .select({ userId: userPhoto.userId })
    .from(userPhoto)
    .where(eq(userPhoto.userId, userId))
    .limit(1);
  return Boolean(row);
}

/** Delete the owner's uploaded photo (does not touch the active avatar choice). */
export async function deleteProfilePhoto(userId: string): Promise<void> {
  if (isDevProfileMode()) {
    devDeletePhoto(userId);
    return;
  }
  await db.delete(userPhoto).where(eq(userPhoto.userId, userId));
}
