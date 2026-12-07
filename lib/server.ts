import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import type { Catalog, Profile, Summary } from "./types";

export const db = cache(async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw Error("Database configuration is missing.");
  const jar = await cookies();
  return createServerClient(url, key, {
    global: {
      fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }),
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        try {
          for (const { name, value, options } of values)
            jar.set(name, value, options);
        } catch {
          /* Server components read refreshed cookies from the proxy. */
        }
      },
    },
  });
});
export const identity = cache(async () => {
  const client = await db();
  const { data } = await client.auth.getUser();
  const user = data.user;
  if (!user?.email_confirmed_at || !user.email) return null;
  const catalog = await getCatalog();
  return catalog.domains.includes(user.email.split("@").pop()!.toLowerCase())
    ? { id: user.id, email: user.email }
    : null;
});
export async function read<T>(
  fn: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await (await db()).rpc(fn, args);
  if (error) throw Error("Board service unavailable.");
  return data as T;
}
export const getCatalog = cache(() => read<Catalog>("board_catalog"));
export const profile = cache(async () =>
  (await identity()) ? read<Profile | null>("my_profile") : null,
);
export async function requireUser(next: string, complete = true) {
  const user = await identity();
  if (!user) redirect("/signin?next=" + encodeURIComponent(next));
  const p = await profile();
  if (complete && !p) redirect("/profile?next=" + encodeURIComponent(next));
  return { user, profile: p };
}
export async function getFeed() {
  const client = await db(),
    posts: Summary[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client
      .rpc("board_feed")
      .range(offset, offset + 499);
    if (error) throw Error("Board service unavailable.");
    posts.push(...(data as Summary[]));
    if (data.length < 500) return posts;
  }
}
