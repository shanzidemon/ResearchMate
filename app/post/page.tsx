import { notFound } from "next/navigation";
import { PostForm } from "@/components/PostForm";
import { getCatalog, requireUser, read } from "@/lib/server";
import type { Detail } from "@/lib/types";
export const metadata = { title: "Post an opportunity" };
export default async function Post({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>;
}) {
  const { edit } = await searchParams;
  const { user } = await requireUser(
    "/post" + (edit ? "?edit=" + encodeURIComponent(edit) : ""),
  );
  const post = edit
    ? await read<Detail | null>("post_detail", { post_key: edit })
    : null;
  if (edit && !post?.mine) notFound();
  return (
    <PostForm
      post={post || undefined}
      email={user.email}
      catalog={await getCatalog()}
    />
  );
}
