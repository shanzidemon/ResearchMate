import { Board } from "@/components/Board";
import { getCatalog, getFeed, profile } from "@/lib/server";
export default async function Explore() {
  const [posts, catalog, member] = await Promise.all([
    getFeed(),
    getCatalog(),
    profile(),
  ]);
  return <Board posts={posts} catalog={catalog} profile={member} />;
}
