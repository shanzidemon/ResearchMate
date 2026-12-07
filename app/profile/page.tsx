import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/Forms";
import { requireUser } from "@/lib/server";
import { safeNext } from "@/lib/model";
export const metadata = { title: "Profile" };
export default async function Profile({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; onboard?: string }>;
}) {
  const params = await searchParams;
  const next = safeNext(params.next || "/profile");
  const { profile } = await requireUser(next, false);
  if (profile && params.onboard === "1" && next !== "/profile") redirect(next);
  return <ProfileForm p={profile} next={next} />;
}
