"use client";

import { useRef, useState } from "react";
import { DEFAULT_AVATARS, defaultAvatarPath } from "@planchie/core/profile/avatars";
import { AvatarCropper } from "./avatar-cropper";

/**
 * Avatar picker — choose one of the 12 illustrated default avatars, generate an
 * "initials" avatar, or use an uploaded photo. The value written to the hidden
 * `avatarUrl` field is one of:
 *   - `/brand/avatars/…`   → a default illustrated avatar
 *   - `initials:<hex>`     → a generated initials avatar
 *   - `/api/profile/photo` → the owner's uploaded photo
 *
 * Uploading a photo and choosing an avatar are INDEPENDENT: uploading does not
 * force the photo to become active, and choosing a default avatar does not
 * delete the uploaded photo. The owner picks which source is active here.
 */

const COLORS = [
  "#c6a154", // gold
  "#b5654a", // clay
  "#5b7a5a", // sage
  "#4a6b8a", // slate blue
  "#8a5a7a", // plum
  "#a8763e", // amber
] as const;

const PHOTO_URL = "/api/profile/photo";

function initialsOf(name: string): string {
  const t = name.trim();
  return t ? t.slice(0, 1) : "پ";
}

export function AvatarPicker({
  initialAvatar,
  name,
  hasPhoto = false,
}: {
  initialAvatar: string | null;
  name: string;
  /** Whether the owner already has an uploaded photo (shows it as an option). */
  hasPhoto?: boolean;
}) {
  const [value, setValue] = useState<string | null>(initialAvatar);
  const [color, setColor] = useState<string>(COLORS[0]);
  const [photoAvailable, setPhotoAvailable] = useState<boolean>(hasPhoto);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [photoVersion, setPhotoVersion] = useState(0);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isInitials = value?.startsWith("initials:") ?? false;
  const isPhoto = value === PHOTO_URL;
  const initialsColor = isInitials ? `#${value!.slice("initials:".length)}` : color;

  function pickDefault(id: string) {
    setValue(defaultAvatarPath(id));
  }

  function pickInitials(c: string) {
    setColor(c);
    setValue(`initials:${c.replace("#", "")}`);
  }

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    // PR05: validate the type before opening the cropper; an invalid file is
    // rejected without touching the current avatar.
    if (!/^image\/(png|jpeg)$/.test(file.type)) {
      setUploadError("فقط تصویر PNG یا JPG پذیرفته می‌شود");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setCropFile(file);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function uploadCropped(blob: Blob) {
    setUploadError(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", new File([blob], "avatar.jpg", { type: "image/jpeg" }));
      const res = await fetch(PHOTO_URL, { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message_fa?: string };
      if (!res.ok || !data.ok) {
        setUploadError(data.message_fa ?? "بارگذاری عکس ناموفق بود");
        return;
      }
      setPhotoAvailable(true);
      setPhotoVersion((v) => v + 1);
      setValue(PHOTO_URL); // make the freshly uploaded photo the active image
      setCropFile(null);
    } catch {
      setUploadError("بارگذاری عکس ناموفق بود");
    } finally {
      setUploading(false);
    }
  }

  async function removePhoto() {
    setUploadError(null);
    try {
      await fetch(PHOTO_URL, { method: "DELETE" });
    } catch {
      /* best-effort; the UI still drops the option */
    }
    setPhotoAvailable(false);
    if (isPhoto) setValue(null);
  }

  return (
    <div className="avatar-picker">
      <input type="hidden" name="avatarUrl" value={value ?? ""} />

      {cropFile ? (
        <AvatarCropper
          file={cropFile}
          busy={uploading}
          onConfirm={uploadCropped}
          onCancel={() => {
            setCropFile(null);
            setUploadError(null);
          }}
        />
      ) : null}

      <div className="avatar-picker__preview" aria-hidden="true">
        {isPhoto ? (
          <img
            src={`${PHOTO_URL}?v=${photoVersion}`}
            alt=""
            width={88}
            height={88}
            className="avatar-picker__img"
          />
        ) : value && !isInitials ? (
          <img src={value} alt="" width={88} height={88} className="avatar-picker__img" />
        ) : (
          <span className="avatar-picker__initials" style={{ background: initialsColor }}>
            {initialsOf(name)}
          </span>
        )}
      </div>

      <div className="avatar-picker__body">
        {/* Uploaded photo — independent of the avatar choices below. */}
        <p className="avatar-picker__label">عکس شخصی</p>
        <div className="avatar-picker__photo">
          {photoAvailable ? (
            <button
              type="button"
              role="radio"
              aria-checked={isPhoto}
              className={`avatar-picker__opt avatar-picker__opt--photo${isPhoto ? " is-selected" : ""}`}
              onClick={() => setValue(PHOTO_URL)}
              aria-label="استفاده از عکس بارگذاری‌شده"
            >
              <img src={`${PHOTO_URL}?v=${photoVersion}`} alt="" width={48} height={48} />
            </button>
          ) : null}
          <label className="btn btn--ghost avatar-picker__upload">
            {uploading ? "در حال بارگذاری…" : photoAvailable ? "تغییر عکس" : "بارگذاری عکس"}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg"
              onChange={onFileChange}
              disabled={uploading}
              hidden
            />
          </label>
          {photoAvailable ? (
            <button type="button" className="link-button" onClick={removePhoto}>
              حذف عکس
            </button>
          ) : null}
        </div>
        <span className="hint">PNG یا JPG، کمتر از ۱ مگابایت. فراداده (EXIF) پیش از ذخیره حذف می‌شود.</span>
        {uploadError ? (
          <span className="hint hint--error" role="alert">
            {uploadError}
          </span>
        ) : null}

        <p className="avatar-picker__label">آواتار پیش‌فرض</p>
        <div className="avatar-picker__grid" role="radiogroup" aria-label="انتخاب آواتار">
          {DEFAULT_AVATARS.map((id) => {
            const path = defaultAvatarPath(id);
            const selected = value === path;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`آواتار ${id}`}
                className={`avatar-picker__opt${selected ? " is-selected" : ""}`}
                onClick={() => pickDefault(id)}
              >
                <img src={path} alt="" width={48} height={48} loading="lazy" />
              </button>
            );
          })}
        </div>

        <p className="avatar-picker__label">یا آواتار حرفی</p>
        <div className="avatar-picker__colors" role="radiogroup" aria-label="رنگ آواتار حرفی">
          {COLORS.map((c) => {
            const token = `initials:${c.replace("#", "")}`;
            const selected = value === token;
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`رنگ ${c}`}
                className={`avatar-picker__swatch${selected ? " is-selected" : ""}`}
                style={{ background: c }}
                onClick={() => pickInitials(c)}
              />
            );
          })}
        </div>

        {value ? (
          <button
            type="button"
            className="link-button avatar-picker__clear"
            onClick={() => setValue(null)}
          >
            حذف تصویر فعال
          </button>
        ) : null}
      </div>
    </div>
  );
}
