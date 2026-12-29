"use client";

/**
 * PlanMediaUploader — cover, gallery, and thumbnail for a plan.
 *
 * The host can upload real photos (JPEG/PNG, < 1 MB), pick which one is the
 * cover, pick an explicit thumbnail, and remove any photo. Uploads go to
 * `/api/plans/[id]/media` (multipart `file`); the server validates + EXIF-strips
 * and derives a thumbnail. The first upload becomes the cover automatically.
 *
 * When the plan is still an unsaved draft, `ensureDraft` creates it first so
 * the upload has a real plan id to attach to.
 */
import { useCallback, useRef, useState } from "react";
import { IconImage, IconPlus } from "@/components/ui/icons";

export interface PlanMediaItem {
  id: string;
  url: string;
  thumbUrl: string;
  kind: "photo";
  isCover?: boolean;
}

export interface PlanMediaUploaderProps {
  planId: string | null;
  ensureDraft: () => Promise<string | null>;
  items: PlanMediaItem[];
  onChange: (items: PlanMediaItem[]) => void;
  coverId: string | null;
  onCoverChange: (id: string | null) => void;
  thumbId: string | null;
  onThumbChange: (id: string | null) => void;
  max?: number;
}

const MAX_BYTES = 1024 * 1024;

/** POST a FormData with real upload progress (XHR — fetch has no progress). */
function uploadWithProgress(
  url: string,
  form: FormData,
  onProgress: (pct: number) => void,
): Promise<{ ok?: boolean; media?: PlanMediaItem; message_fa?: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      try {
        resolve(JSON.parse(xhr.responseText) as { ok?: boolean; media?: PlanMediaItem; message_fa?: string });
      } catch {
        resolve({ ok: false, message_fa: "بارگذاری تصویر ناموفق بود" });
      }
    };
    xhr.onerror = () => resolve({ ok: false, message_fa: "بارگذاری تصویر ناموفق بود" });
    xhr.send(form);
  });
}

export function PlanMediaUploader({
  planId,
  ensureDraft,
  items,
  onChange,
  coverId,
  onCoverChange,
  thumbId,
  onThumbChange,
  max = 12,
}: PlanMediaUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const upload = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return;
      // A late result from an earlier selection must never overwrite a newer
      // one: only one upload batch runs at a time.
      if (busy) return;
      setError(null);
      setBusy(true);
      try {
        const id = planId ?? (await ensureDraft());
        if (!id) throw new Error("پیش‌نویس پلن ساخته نشد");

        const next = [...items];
        for (const file of Array.from(files)) {
          if (next.length >= max) {
            setError(`حداکثر ${max} تصویر برای هر پلن`);
            break;
          }
          if (file.size >= MAX_BYTES) {
            setError("حجم تصویر باید کمتر از ۱ مگابایت باشد");
            continue;
          }
          const lower = file.name.toLowerCase();
          const isHeic = /\.(heic|heif)$/.test(lower) || /heic|heif/i.test(file.type);
          if (isHeic) {
            setError(
              "عکس‌های HEIC پشتیبانی نمی‌شوند؛ لطفاً از دوربین یا گالری، عکس را به JPEG یا PNG تبدیل کن و دوباره بارگذاری کن",
            );
            continue;
          }
          if (file.type && !/^image\/(jpeg|png)$/.test(file.type)) {
            setError("فقط تصویر JPEG یا PNG پذیرفته می‌شود");
            continue;
          }
          const form = new FormData();
          form.append("file", file);
          const data = await uploadWithProgress(`/api/plans/${id}/media`, form, (pct) =>
            setProgress(pct),
          );
          if (!data.ok || !data.media) {
            setError(data.message_fa ?? "بارگذاری تصویر ناموفق بود");
            continue;
          }
          next.push(data.media);
          if (data.media.isCover) onCoverChange(data.media.id);
        }
        onChange(next);
      } catch (err) {
        setError(err instanceof Error ? err.message : "بارگذاری تصویر ناموفق بود");
      } finally {
        setBusy(false);
        setProgress(0);
        if (inputRef.current) inputRef.current.value = "";
      }
    },
    [planId, ensureDraft, items, onChange, onCoverChange, max, busy],
  );

  const patch = useCallback(
    async (body: { coverId?: string | null; thumbId?: string | null }) => {
      if (!planId) return;
      try {
        await fetch(`/api/plans/${planId}/media`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } catch {
        /* selection still applies locally; next save retries */
      }
    },
    [planId],
  );

  const pickCover = useCallback(
    (id: string) => {
      onCoverChange(id);
      void patch({ coverId: id });
    },
    [onCoverChange, patch],
  );

  const pickThumb = useCallback(
    (id: string | null) => {
      onThumbChange(id);
      void patch({ thumbId: id });
    },
    [onThumbChange, patch],
  );

  const remove = useCallback(
    async (mediaId: string) => {
      if (!planId) return;
      setError(null);
      setBusy(true);
      try {
        const res = await fetch(`/api/plans/${planId}/media/${mediaId}`, { method: "DELETE" });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { message_fa?: string };
          setError(data.message_fa ?? "حذف تصویر ناموفق بود");
          return;
        }
        onChange(items.filter((m) => m.id !== mediaId));
        if (coverId === mediaId) onCoverChange(null);
        if (thumbId === mediaId) onThumbChange(null);
      } finally {
        setBusy(false);
      }
    },
    [planId, items, onChange, coverId, thumbId, onCoverChange, onThumbChange],
  );

  return (
    <div className="plan-media">
      <div className="plan-media__head">
        <span className="plan-media__title">
          <IconImage size={18} />
          تصاویر پلن
        </span>
        <span className="plan-media__count subtle fa-num">
          {items.length} از {max}
        </span>
      </div>

      <div
        className={`plan-media__grid${dragOver ? " is-dragover" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void upload(e.dataTransfer.files);
        }}
      >
        {items.map((m) => {
          const isCover = coverId === m.id;
          const isThumb = thumbId === m.id;
          return (
            <figure
              key={m.id}
              className={`plan-media__item${isCover ? " is-cover" : ""}${isThumb ? " is-thumb" : ""}`}
            >
              <img src={m.thumbUrl} alt="تصویر پلن" loading="lazy" decoding="async" />
              <figcaption className="plan-media__badges">
                {isCover && <span className="badge badge--info">کاور</span>}
                {isThumb && <span className="badge">بندانگشتی</span>}
              </figcaption>
              <div className="plan-media__actions">
                <button
                  type="button"
                  className="plan-media__act"
                  onClick={() => pickCover(m.id)}
                  disabled={busy || isCover}
                  aria-label="انتخاب به‌عنوان کاور"
                >
                  کاور
                </button>
                <button
                  type="button"
                  className="plan-media__act"
                  onClick={() => pickThumb(isThumb ? null : m.id)}
                  disabled={busy}
                  aria-label="انتخاب به‌عنوان بندانگشتی"
                >
                  بندانگشتی
                </button>
                <button
                  type="button"
                  className="plan-media__act plan-media__act--danger"
                  onClick={() => void remove(m.id)}
                  disabled={busy}
                  aria-label="حذف تصویر"
                >
                  حذف
                </button>
              </div>
            </figure>
          );
        })}

        {items.length < max && (
          <button
            type="button"
            className="plan-media__add"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <IconPlus size={20} />
            <span>{busy ? `در حال بارگذاری… ${progress}٪` : "افزودن عکس"}</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        className="sr-only"
        aria-label="بارگذاری عکس پلن"
        onChange={(e) => void upload(e.target.files)}
      />

      {error && (
        <p className="plan-media__error" role="alert">
          {error}
        </p>
      )}
      <p className="hint">
        عکس‌های واقعی پلن (JPEG یا PNG، هر کدام کمتر از ۱ مگابایت). اولین عکس به‌طور خودکار کاور
        می‌شود و می‌توانی کاور و بندانگشتی را عوض کنی.
      </p>
    </div>
  );
}
