"use server";

import { revalidatePath } from "next/cache";
import { updateAccountEmail, updateUserProfile } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * Server action for the identity profile form (GINI M3b). Writes through the
 * real `updateUserProfile` use-case (dev store in dev, `user_profile` table in
 * production) so the same validation / rejection rules hold end-to-end.
 *
 * Privacy: the national id is only persisted when a NEW 10-digit value is
 * submitted — an empty field leaves the stored value untouched, and the raw
 * value is never echoed back to the client.
 */

export interface IdentityFormState {
  ok: boolean;
  message: string | null;
  rejected: string[];
}

function str(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v : "";
}

export async function updateIdentityAction(
  _prev: IdentityFormState,
  formData: FormData,
): Promise<IdentityFormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "ابتدا وارد شو", rejected: [] };

  // The avatar picker writes its active selection into a hidden `avatarUrl`
  // field (a default-avatar path, an `initials:<hex>` token, or the uploaded
  // photo route). Persist it with the rest of the identity so the profile card
  // AND the passport image both reflect the choice. An empty value clears the
  // active image (the picker's «حذف تصویر فعال»).
  const patch = {
    firstNameFa: str(formData.get("firstNameFa")),
    lastNameFa: str(formData.get("lastNameFa")),
    firstNameEn: str(formData.get("firstNameEn")),
    lastNameEn: str(formData.get("lastNameEn")),
    birthDate: str(formData.get("birthDate")),
    fatherNameFa: str(formData.get("fatherNameFa")),
    cityFa: str(formData.get("cityFa")),
    cityEn: str(formData.get("cityEn")),
    provinceFa: str(formData.get("provinceFa")),
    provinceEn: str(formData.get("provinceEn")),
    countryFa: str(formData.get("countryFa")),
    countryEn: str(formData.get("countryEn")),
    bio: str(formData.get("bio")),
    avatarUrl: str(formData.get("avatarUrl")),
  };

  const nationalId = str(formData.get("nationalId")).trim();
  const fullPatch = nationalId ? { ...patch, nationalId } : patch;

  const { rejected } = await updateUserProfile(user.userId, fullPatch);

  // Email is a separate account-level field (unique, validated). Only attempt
  // when the user actually typed a value; an empty field leaves it untouched.
  const emailInput = str(formData.get("email")).trim();
  let emailError: string | null = null;
  if (emailInput) {
    const res = await updateAccountEmail(user.userId, emailInput);
    if (!res.ok) {
      if (res.reason === "invalid") emailError = "ایمیل معتبر نیست";
      else if (res.reason === "taken") emailError = "این ایمیل قبلاً ثبت شده است";
      else emailError = "ذخیرهٔ ایمیل ممکن نشد";
      rejected.push("email");
    }
  }

  revalidatePath("/profile");
  revalidatePath("/passport");

  if (rejected.length > 0) {
    return {
      ok: false,
      message: emailError ?? "بعضی از فیلدها نامعتبر بودند و ذخیره نشدند؛ دوباره بررسی کن",
      rejected,
    };
  }

  return { ok: true, message: "اطلاعات هویتی ذخیره شد", rejected: [] };
}
