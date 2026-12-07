import { ActivityView } from "@/components/Activity";
import { requireUser, read } from "@/lib/server";
import type { Activity } from "@/lib/types";
export const metadata = { title: "My Activity" };
export default async function MyActivity({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; sent?: string }>;
}) {
  const q = await searchParams,
    tab = ["questions", "applications"].includes(q.tab || "")
      ? q.tab!
      : "posts";
  await requireUser("/activity?tab=" + tab);
  return (
    <ActivityView
      data={await read<Activity>("my_activity")}
      tab={tab}
      sent={q.sent === "1"}
    />
  );
}
