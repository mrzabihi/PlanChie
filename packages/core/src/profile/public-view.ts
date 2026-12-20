/**
 * PR07 — «نمایش برای دیگران» (public profile preview).
 *
 * Builds EXACTLY what an authorized visitor sees for a profile, by running the
 * same server-side gate (`getVisibilityForUser` + `applyIdentityVisibility` /
 * `isFieldVisible` with viewer = "other") that every visitor-facing read path
 * uses. A field the owner marked `private` is `null` here — it never reaches
 * the preview's HTML or API response.
 *
 * Sensitive identity data (national id, father name, email, phone) is never
 * read into the preview at all. Private memories are excluded; only the
 * consented public snapshot of a published memory is included.
 */

import { Errors } from "@planchie/shared";
import { getAccountIdentity, getUserProfile } from "./usecase";
import { getVisibilityForUser } from "./visibility.usecase";
import { applyIdentityVisibility, isFieldVisible } from "./visibility";
import { listMyPlans } from "../plan/list-my-plans.usecase";
import { listMyMemories } from "../magazine/memory.usecase";

export interface PublicProfilePreview {
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
  bio: string | null;
  city: string | null;
  province: string | null;
  birthDate: string | null;
  activities: Array<{ id: string; title: string }> | null;
  memories: Array<{ id: string; title: string; body: string; publishedAt: string }>;
  friends: { available: boolean; note: string };
}

export async function buildPublicProfileView(userId: string): Promise<PublicProfilePreview> {
  if (!userId) throw Errors.forbidden();

  const [account, profile, visibility, plans, memories] = await Promise.all([
    getAccountIdentity(userId),
    getUserProfile(userId),
    getVisibilityForUser(userId),
    listMyPlans(userId),
    listMyMemories(userId),
  ]);

  const name =
    [profile.firstNameFa, profile.lastNameFa].filter(Boolean).join(" ").trim() ||
    account?.displayName ||
    null;

  // The SAME gate a visitor hits: viewer = "other".
  const identity = applyIdentityVisibility(
    { displayName: name, handle: account?.handle ?? null, avatarUrl: profile.avatarUrl ?? null },
    visibility,
    "other",
  );

  const cityVisible = isFieldVisible(visibility.city, "other");
  const city = cityVisible
    ? [profile.cityFa, profile.provinceFa].filter(Boolean).join("، ") || null
    : null;

  const activitiesVisible = isFieldVisible(visibility.activities, "other");
  const activities = activitiesVisible
    ? plans
        .filter((p) => p.visibility === "public" && p.status === "published")
        .map((p) => ({ id: p.id, title: p.title }))
    : null;

  // Only the consented public snapshot of a published memory is visible to
  // others; the private copy (title/body) is never included.
  const memoriesPublic = memories
    .filter((m) => m.status === "published" && m.publicTitle && m.publicBody)
    .map((m) => ({
      id: m.id,
      title: m.publicTitle as string,
      body: m.publicBody as string,
      publishedAt: m.publishedAt ?? "",
    }));

  return {
    displayName: identity.displayName,
    handle: identity.handle,
    avatarUrl: identity.avatarUrl,
    bio: isFieldVisible(visibility.bio, "other") ? profile.bio : null,
    city,
    province: cityVisible ? profile.provinceFa : null,
    birthDate: isFieldVisible(visibility.birthDate, "other") ? profile.birthDate : null,
    activities,
    memories: memoriesPublic,
    friends: {
      available: false,
      note: "هنوز مدل دوستان ساخته نشده؛ در این نما بخشی برای دوستان وجود ندارد",
    },
  };
}
