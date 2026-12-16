/**
 * Notification categories for the unified inbox.
 *
 * The product has NO direct messaging (non-negotiable #7: no DM). «پیام‌ها» in
 * the inbox therefore means platform/team communications — system notices,
 * group broadcasts, and review results — while «اعلان‌ها» means plan activity
 * (invites, reminders, membership decisions, tickets). Both are real
 * notification kinds; the split is purely a presentation grouping so the owner
 * can tell "something the platform told me" from "something happening in my
 * plans".
 */
export type NotificationCategory = "messages" | "alerts";

/**
 * The kinds that belong to the «پیام‌ها» tab. Kept as a local literal union so
 * this module stays dependency-free and safe to import from a client bundle
 * (the notification barrel pulls node:crypto via the dev store).
 */
export type MessageKind = "system" | "group_broadcast" | "review_result" | "marketing";

const MESSAGE_KINDS: ReadonlySet<string> = new Set<MessageKind>([
  "system",
  "group_broadcast",
  "review_result",
  "marketing",
]);

/** Classify a notification kind into the inbox tab it belongs to. */
export function notificationCategory(kind: string): NotificationCategory {
  return MESSAGE_KINDS.has(kind) ? "messages" : "alerts";
}

/** Persian tab labels. */
export const CATEGORY_LABEL: Record<NotificationCategory, string> = {
  messages: "پیام‌ها",
  alerts: "اعلان‌ها",
};
