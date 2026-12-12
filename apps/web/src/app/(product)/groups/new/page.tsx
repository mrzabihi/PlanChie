import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { NewGroupForm } from "./new-group-form";

export const metadata = { title: "ساخت گروه" };

/**
 * Group creation (Channel = group, CIMO phase 1).
 *
 * A group is a permanent collection that hosts many plans — distinct from a
 * single Plan. Creation requires login (ownership); the form carries a
 * StickerPicker for the group emblem (J1–J4).
 */
export default async function NewGroupPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth?next=/groups/new");

  return (
    <div className="container container--narrow">
      <Breadcrumbs items={getBreadcrumbs("/groups/new")} />

      <header className="page-head">
        <div className="page-head__text">
          <span className="eyebrow">گروه و جامعه</span>
          <h1 className="page-head__title">گروه تازه</h1>
          <p className="page-head__lead">
            یک جمع هم‌علاقه بساز تا پلن‌های مشترک را زیر یک سقف جمع کنی. اتصال اجتماعی همیشه
            اختیاری و با رضایت دوطرفه است.
          </p>
        </div>
      </header>

      <NewGroupForm />
    </div>
  );
}
