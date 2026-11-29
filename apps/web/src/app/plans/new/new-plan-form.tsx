"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const WORLDS = ["آرامش", "ماجراجویی", "اجتماعی", "خلاقیت", "فرهنگ", "طبیعت", "شبانه"];

export function NewPlanForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [world, setWorld] = useState(WORLDS[0]);
  const [priceModel, setPriceModel] = useState<"free" | "paid">("free");
  const [capacity, setCapacity] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          world,
          priceModel,
          capacity: capacity ? Number(capacity) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message_fa ?? "خطا در ساخت پلن");
      router.push("/plans");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card" style={{ marginBlockStart: "var(--space-4)" }}>
      <div className="field">
        <label htmlFor="title">عنوان پلن</label>
        <input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="مثلاً: پیاده‌روی صبحگاهی در دربند"
          required
          minLength={3}
        />
      </div>

      <div className="field">
        <label htmlFor="world">جهان</label>
        <select id="world" value={world} onChange={(e) => setWorld(e.target.value)}>
          {WORLDS.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="price">نوع قیمت</label>
        <select
          id="price"
          value={priceModel}
          onChange={(e) => setPriceModel(e.target.value as "free" | "paid")}
        >
          <option value="free">رایگان</option>
          <option value="paid">پولی</option>
        </select>
      </div>

      <div className="field">
        <label htmlFor="capacity">
          ظرفیت {priceModel === "paid" ? "(برای پلن پولی الزامی)" : "(خالی = نامحدود)"}
        </label>
        <input
          id="capacity"
          type="number"
          min={1}
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
          required={priceModel === "paid"}
        />
      </div>

      {error && <p className="error-text">{error}</p>}
      <button className="btn" type="submit" disabled={busy} style={{ width: "100%" }}>
        {busy ? "در حال ساخت…" : "ساخت پیش‌نویس"}
      </button>
    </form>
  );
}
