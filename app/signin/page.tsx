import { redirect } from "next/navigation";
import { SignInForm } from "@/components/Forms";
import { getCatalog, identity } from "@/lib/server";
import { safeNext } from "@/lib/model";
export const metadata = { title: "Sign in" };
export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  if (await identity()) redirect(next);
  return <SignInForm next={next} domains={(await getCatalog()).domains} />;
}
