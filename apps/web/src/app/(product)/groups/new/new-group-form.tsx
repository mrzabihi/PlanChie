"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ArtChoice } from "@planchie/core/artwork";
import { PlanCover } from "@/components/sticker/plan-cover";
import { useToast } from "@/components/ui/toast";

/**
 * Group creation form (Channel = group).
 *
 * Fields: name, handle (@), description, visibility, join policy, and an
 * emblem chosen through the shared StickerPicker (via PlanCover's editable
 * mode, which resolves an auto suggestion from the group's name).
 *
 * The handle is canonicalized server-side (Arabic→Persian, ZWNJ strip, slug);
 * the client only does a light preview so the user sees what they'll get.
 */

type Visibility = "public" | "private" | "secret";
type JoinPolicy = "open" | "approval" | "invite_only";

const VISIBILITY_OPTIONS: { value: Visibility; label: string; hint: string }[] = [
  { value: "public", label: "عمومی", hint: "در فهرست گروه‌ها دیده می‌شود." },
  { value: "private", label: "خصوصی", hint: "فقط با لینک دعوت دیده می‌شود." },
  { value: "secret", label: "پنهان", hint: "در جست‌وجو و فهرست نمی‌آید." },
];

const JOIN_OPTIONS: { value: JoinPolicy; label: string; hint: string }[] = [
  { value: "open", label: "آزاد", hint: "هر کسی می‌تواند مستقیم عضو شود." },
  { value: "approval", label: "با تأیید", hint: "درخواست عضویت باید تأیید شود." },
  { value: "invite_only", label: "فقط با دعوت", hint: "تنها با دعوت می‌توان عضو شد." },
];

/** Light client-side preview of the canonical handle (server is authoritative). */
function previewHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, "")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\u200c/g, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\u0600-\u06FFa-z0-9_-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
}

export function NewGroupForm() {
  const router = useRouter();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [joinPolicy, setJoinPolicy] = useState<JoinPolicy>("open");
  const [artChoice, setArtChoice] = useState<ArtChoice | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePreview = previewHandle(handle);
  const nameValid = name.trim().length >= 2;
  const handleValid = handlePreview.length >= 3 && handlePreview.length <= 30;
  const canSubmit = nameValid && handleValid && !submitting;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nameValid) {
      setError("نام گروه باید حداقل ۲ نویسه باشد.");
      return;
    }
    if (!handleValid) {
      setError("نشانی (@) باید بین ۳ تا ۳۰ نویسهٔ مجاز باشد.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          handle: handlePreview,
          description: description.trim() || null,
          visibility,
          joinPolicy,
          artChoice: artChoice ?? undefined,
        }),
      });
      const data = (await res.json()) as {
        id?: string;
        handle?: string;
        message_fa?: string;
      };
      if (!res.ok) {
        setError(data.message_fa ?? "ساخت گروه ممکن نشد.");
        return;
      }
      toast("گروه ساخته شد.");
      router.push("/groups");
      router.refresh();
    } catch {
      setError("ارتباط برقرار نشد. دوباره تلاش کن.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="group-form" onSubmit={onSubmit} noValidate>
      <div className="group-form__emblem">
        <PlanCover
          world={null}
          topic={name.trim() || null}
          value={artChoice}
          onChange={(choice) => setArtChoice(choice)}
          size={112}
        />
        <p className="hint">نشان گروه — می‌توانی خودکار بگذاری یا از استیکرها انتخاب کنی.</p>
      </div>

      <div className="field">
        <label htmlFor="group-name">نام گروه</label>
        <input
          id="group-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="مثلاً: رفقای پنجشنبه"
          maxLength={80}
          required
        />
      </div>

      <div className="field">
        <label htmlFor="group-handle">نشانی گروه</label>
        <div className="group-form__handle">
          <span aria-hidden="true">@</span>
          <input
            id="group-handle"
            type="text"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="rafigha"
            dir="ltr"
            maxLength={30}
            required
          />
        </div>
        {handlePreview && (
          <span className="hint">
            نشانی نهایی: <span dir="ltr">@{handlePreview}</span>
          </span>
        )}
      </div>

      <div className="field">
        <label htmlFor="group-desc">توضیح کوتاه (اختیاری)</label>
        <textarea
          id="group-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="این گروه برای چه جمعی است؟"
          maxLength={500}
        />
      </div>

      <fieldset className="field">
        <legend>سطح دید</legend>
        <div className="wizard2__radios">
          {VISIBILITY_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className={`wizard2__radio${visibility === opt.value ? " is-active" : ""}`}
            >
              <input
                type="radio"
                name="visibility"
                value={opt.value}
                checked={visibility === opt.value}
                onChange={() => setVisibility(opt.value)}
              />
              <span>
                <strong>{opt.label}</strong>
                <span className="hint">{opt.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>نحوهٔ عضویت</legend>
        <div className="wizard2__radios">
          {JOIN_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className={`wizard2__radio${joinPolicy === opt.value ? " is-active" : ""}`}
            >
              <input
                type="radio"
                name="joinPolicy"
                value={opt.value}
                checked={joinPolicy === opt.value}
                onChange={() => setJoinPolicy(opt.value)}
              />
              <span>
                <strong>{opt.label}</strong>
                <span className="hint">{opt.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}

      <div className="wizard2__actions">
        <button type="submit" className="btn btn--lg" disabled={!canSubmit}>
          {submitting ? "در حال ساخت…" : "ساخت گروه"}
        </button>
      </div>
    </form>
  );
}
