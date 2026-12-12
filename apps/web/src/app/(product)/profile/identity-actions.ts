"use server";

import { revalidatePath } from "next/cache";
import { updateUserProfile } from "@planchie/core";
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

  const patch = {
    firstNameFa: str(formData.get("firstNameFa")),
    lastNameFa: str(formData.get("lastNameFa")),
    firstNameEn: str(formData.get("firstNameEn")),
    lastNameEn: str(formData.get("lastNameEn")),
    birthDate: str(formData.get("birthDate")),
    fatherNameFa: str(formData.get("fatherNameFa")),
    cityFa: str(formData.get("cityFa")),
  };

  const nationalId = str(formData.get("nationalId")).trim();
  const fullPatch = nationalId ? { ...patch, nationalId } : patch;

  const { rejected } = await updateUserProfile(user.userId, fullPatch);

  revalidatePath("/profile");
  revalidatePath("/passport");

  if (rejected.length > 0) {
    return {
      ok: false,
      message: "بعضی از فیلدها نامعتبر بودند و ذخیره نشدند؛ دوباره بررسی کن.",
      rejected,
    };
  }

  return { ok: true, message: "اطلاعات هویتی ذخیره شد.", rejected: [] };
}
