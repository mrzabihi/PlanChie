import { getAccountIdentity, getUserProfile } from "@planchie/core";

/**
 * PR05 — resolve the avatar + display name for the app chrome (header menu and
 * sidebar footer) from the SAME stored profile the profile card and passport
 * read. Server-only; returns nulls for a guest.
 */
export async function getHeaderAvatar(
  userId: string,
): Promise<{ avatarUrl: string | null; name: string }> {
  const [profile, account] = await Promise.all([
    getUserProfile(userId),
    getAccountIdentity(userId),
  ]);
  const name =
    profile.firstNameFa ?? profile.firstNameEn ?? account?.displayName ?? "";
  return { avatarUrl: profile.avatarUrl, name };
}
