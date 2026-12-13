/**
 * Renders the profile avatar in the page header. Handles the three stored
 * shapes: a default-avatar image path (`/brand/avatars/…`), a generated
 * initials token (`initials:<hex>`), or nothing (fall back to the first letter
 * of the name on the gold gradient). Server component — no client JS.
 */
export function ProfileAvatar({
  avatarUrl,
  initial,
}: {
  avatarUrl: string | null;
  initial: string;
}) {
  if (avatarUrl && avatarUrl.startsWith("initials:")) {
    const color = `#${avatarUrl.slice("initials:".length)}`;
    return (
      <span
        className="avatar avatar--lg"
        aria-hidden="true"
        style={{ background: color, color: "#fff" }}
      >
        {initial}
      </span>
    );
  }

  if (avatarUrl && avatarUrl.startsWith("/")) {
    return (
      <span className="avatar avatar--lg avatar--img" aria-hidden="true">
        <img src={avatarUrl} alt="" width={72} height={72} />
      </span>
    );
  }

  return (
    <span className="avatar avatar--lg" aria-hidden="true">
      {initial}
    </span>
  );
}
