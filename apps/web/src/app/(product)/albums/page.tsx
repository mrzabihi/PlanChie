import Link from "next/link";
import { redirect } from "next/navigation";
import { listMyMemories, listMyMemoryMedia } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { StickerImage } from "@/components/sticker";
import { EMPTY_STATE_STICKERS, stickerPath } from "@/lib/sticker-assets";

export const metadata = { title: "آلبوم تصاویر" };
export const dynamic = "force-dynamic";

/**
 * The photo/video album — every media item the caller attached to their OWN
 * memories. Owner-scoped (`listMyMemories`), so nothing from another user can
 * appear. Media URLs are whatever the memory studio stored; we never invent
 * images. Empty state is real and links to the memory studio.
 */
export default async function AlbumsPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/albums"));

  const memories = await listMyMemories(user.userId);
  const titleByMemory = new Map(memories.map((m) => [m.id, m.title]));
  // Album independence from the consent seal: `listMyMemoryMedia` never
  // consults publication status, so a private or revoked memory's photo stays
  // in the owner's album while its public entry points are closed.
  const stored = await listMyMemoryMedia(user.userId);
  const items = stored.map((media, i) => ({
    key: `${media.memoryId}-${i}`,
    url: media.url,
    thumbUrl: media.thumbUrl,
    kind: media.kind,
    title: titleByMemory.get(media.memoryId) ?? "خاطره",
    memoryId: media.memoryId,
  }));

  const breadcrumbs = getBreadcrumbs("/albums");

  return (
    <div className="container container--narrow">
      <Breadcrumbs items={breadcrumbs} />

      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">آلبوم تصاویر</h1>
          <p className="page-head__lead">
            همهٔ عکس‌ها و ویدیوهایی که در خاطره‌هایت ثبت کرده‌ای، یک‌جا
          </p>
        </div>
      </header>

      {items.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__sticker" aria-hidden="true">
            <StickerImage src={stickerPath(EMPTY_STATE_STICKERS.albums) ?? ""} alt="" size={120} />
          </span>
          <h2 className="empty-state__title">هنوز رسانه‌ای ثبت نکرده‌ای</h2>
          <p className="empty-state__text">
            در استودیوی خاطره، عکس یا ویدیوی یک تجربه را اضافه کن تا این‌جا جمع شود
          </p>
          <Link href="/magazine/memory" className="btn">
            رفتن به استودیوی خاطره
          </Link>
        </div>
      ) : (
        <ul className="album-grid" aria-label="رسانه‌های خاطره‌ها">
          {items.map((it) => (
            <li key={it.key} className="album-tile">
              <Link href={`/magazine/memory`} className="album-tile__link">
                {it.kind === "video" ? (
                  <video
                    className="album-tile__media"
                    src={it.url}
                    muted
                    playsInline
                    preload="metadata"
                    aria-label={it.title}
                  />
                ) : (
                  // User media from an arbitrary host — next/image cannot optimize it.
                  <img className="album-tile__media" src={it.thumbUrl} alt={it.title} loading="lazy" />
                )}
                <span className="album-tile__caption">{it.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
