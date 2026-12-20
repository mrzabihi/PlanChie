import { resolveAvatar } from "@/lib/profile/avatar-display";

/**
 * Renders the profile avatar in the page header. Handles the three stored
 * shapes: a default-avatar image path (`/brand/avatars/…`), a generated
 * initials token (`initials:<hex>`), or nothing (fall back to the first letter
 * of the name on the gold gradient). Server component — no client JS.
 *
 * PR05: uses the shared `resolveAvatar` so the profile card, the header menu
 * and the passport all agree, and an external URL is never rendered.
 */
export function ProfileAvatar({
  avatarUrl,
  initial,
}: {
  avatarUrl: string | null;
  initial: string;
}) {
  const avatar = resolveAvatar(avatarUrl, initial);

  if (avatar.kind === "initials") {
    return (
      <span
        className="avatar avatar--lg"
        aria-hidden="true"
        style={{ background: avatar.color, color: "#fff" }}
      >
        {avatar.letter}
      </span>
    );
  }

  if (avatar.kind === "image") {
    return (
      <span className="avatar avatar--lg avatar--img" aria-hidden="true">
        <img src={avatar.src} alt="" width={72} height={72} />
      </span>
    );
  }

  return (
    <span className="avatar avatar--lg" aria-hidden="true">
      {avatar.letter}
    </span>
  );
}
