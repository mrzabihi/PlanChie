"use server";

import { revalidatePath } from "next/cache";
import { updateUserProfile } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * PR06 — save ONLY the province + city from the «شهر و علاقه‌ها» card.
 *
 * Goes through the same `updateUserProfile` use-case as the identity form, so
 * the province→city validation (offline catalog, no coordinates) is identical
 * on both surfaces. A rejected city/province is reported back, never silently
 * dropped.
 */
export interface LocationFormState {
  ok: boolean;
  message: string | null;
  rejected: string[];
}

function str(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v : "";
}

export async function saveLocationAction(
  _prev: LocationFormState,
  formData: FormData,
): Promise<LocationFormState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "ابتدا وارد شو", rejected: [] };

  const provinceFa = str(formData.get("provinceFa")).trim();
  const cityFa = str(formData.get("cityFa")).trim();

  const { rejected } = await updateUserProfile(user.userId, {
    provinceFa: provinceFa || null,
    cityFa: cityFa || null,
  });

  revalidatePath("/profile");
  revalidatePath("/discover");

  if (rejected.length > 0) {
    return {
      ok: false,
      message: "شهر باید متعلق به استان انتخاب‌شده باشد",
      rejected,
    };
  }
  return { ok: true, message: "شهر و استان ذخیره شد", rejected: [] };
}
