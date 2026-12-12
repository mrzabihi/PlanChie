import { redirect } from "next/navigation";
import { seedMemoryDemo } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { MemoryStudio } from "./memory-studio";
import "./memory.css";

export const metadata = {
  title: "استودیوی خاطره — پلن‌چیه؟",
  description: "خاطره‌ات را خصوصی بنویس؛ فقط با رضایت صریح خودت عمومی می‌شود.",
};

/**
 * The memory studio — app surface. A memory is private-first; publishing to the
 * magazine is a separate, consented action. Guests bounce to login and return.
 */
export default async function MemoryStudioPage() {
  seedMemoryDemo();
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/magazine/memory")}`);
  }
  return <MemoryStudio />;
}
