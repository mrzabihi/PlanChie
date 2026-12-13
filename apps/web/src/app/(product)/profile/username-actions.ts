"use server";

import { revalidatePath } from "next/cache";
import { checkUsername, setUsername } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * Username (handle) server actions. The canonical form + uniqueness live in
 * `@planchie/core` (single source of truth); these actions only bind them to
 * the current session and revalidate the affected surfaces.
 */

export interface UsernameCheckState {
  status: "available" | "taken" | "invalid" | "unchanged" | "error";
  display: string;
  message: string | null;
  suggestions: string[];
}

export async function checkUsernameAction(raw: string): Promise<UsernameCheckState> {
  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", display: "", message: "ابتدا وارد شو.", suggestions: [] };
  }
  const r = await checkUsername(user.userId, raw);
  return {
    status: r.status,
    display: r.display,
    message: r.message ?? null,
    suggestions: r.suggestions ?? [],
  };
}

export interface SetUsernameState {
  ok: boolean;
  display: string;
  message: string | null;
  suggestions: string[];
}

export async function setUsernameAction(raw: string): Promise<SetUsernameState> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, display: "", message: "ابتدا وارد شو.", suggestions: [] };
  }
  const r = await setUsername(user.userId, raw);
  if (r.ok) {
    revalidatePath("/profile");
    revalidatePath("/passport");
    return { ok: true, display: r.display, message: "نام کاربری ذخیره شد.", suggestions: [] };
  }
  if (r.status === "taken") {
    return {
      ok: false,
      display: "",
      message: "این نام کاربری قبلاً گرفته شده است.",
      suggestions: r.suggestions,
    };
  }
  return { ok: false, display: "", message: r.message ?? "نام کاربری معتبر نیست.", suggestions: [] };
}
