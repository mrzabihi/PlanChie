"use client";

import { useState } from "react";
import { DEFAULT_AVATARS, defaultAvatarPath } from "@planchie/core/profile/avatars";

/**
 * Avatar picker — choose one of the 12 illustrated default avatars, or generate
 * an "initials" avatar (first letter of the name on a chosen colour). The value
 * written to the hidden `avatarUrl` field is either a relative internal path
 * (`/brand/avatars/…`) or a generated token (`initials:<hex>`), both of which
 * the core validator accepts and neither of which makes an external request.
 */

const COLORS = [
  "#c6a154", // gold
  "#b5654a", // clay
  "#5b7a5a", // sage
  "#4a6b8a", // slate blue
  "#8a5a7a", // plum
  "#a8763e", // amber
] as const;

function initialsOf(name: string): string {
  const t = name.trim();
  return t ? t.slice(0, 1) : "پ";
}

export function AvatarPicker({
  initialAvatar,
  name,
}: {
  initialAvatar: string | null;
  name: string;
}) {
  const [value, setValue] = useState<string | null>(initialAvatar);
  const [color, setColor] = useState<string>(COLORS[0]);

  const isInitials = value?.startsWith("initials:") ?? false;
  const initialsColor = isInitials ? `#${value!.slice("initials:".length)}` : color;

  function pickDefault(id: string) {
    setValue(defaultAvatarPath(id));
  }

  function pickInitials(c: string) {
    setColor(c);
    setValue(`initials:${c.replace("#", "")}`);
  }

  return (
    <div className="avatar-picker">
      <input type="hidden" name="avatarUrl" value={value ?? ""} />

      <div className="avatar-picker__preview" aria-hidden="true">
        {value && !isInitials ? (
          <img src={value} alt="" width={88} height={88} className="avatar-picker__img" />
        ) : (
          <span
            className="avatar-picker__initials"
            style={{ background: initialsColor }}
          >
            {initialsOf(name)}
          </span>
        )}
      </div>

      <div className="avatar-picker__body">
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
            حذف آواتار
          </button>
        ) : null}
      </div>
    </div>
  );
}
