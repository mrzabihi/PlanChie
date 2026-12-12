export type BadgeTone = "ok" | "warn" | "danger" | "info" | "neutral";

/** Semantic status badge. Tone is explicit so meaning never relies on color alone. */
export function Badge({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

/** Map a plan status to a badge tone + Persian label. */
export function planStatusBadge(status: string): { tone: BadgeTone; label: string } {
  switch (status) {
    case "published":
      return { tone: "ok", label: "منتشرشده" };
    case "pending_review":
      return { tone: "warn", label: "در بازبینی" };
    case "approved":
      return { tone: "ok", label: "تأییدشده" };
    case "rejected":
      return { tone: "danger", label: "ردشده" };
    case "archived":
      return { tone: "neutral", label: "بایگانی" };
    case "draft":
      return { tone: "neutral", label: "پیش‌نویس" };
    case "cancelled":
      return { tone: "danger", label: "لغوشده" };
    case "completed":
      return { tone: "info", label: "برگزارشده" };
    default:
      return { tone: "neutral", label: status };
  }
}

/** Map a user role to a badge tone + Persian label. */
export function roleBadge(role: string): { tone: BadgeTone; label: string } {
  switch (role) {
    case "admin":
      return { tone: "danger", label: "مدیر" };
    case "curator":
      return { tone: "info", label: "سردبیر" };
    case "user":
      return { tone: "neutral", label: "کاربر" };
    default:
      return { tone: "neutral", label: role };
  }
}
