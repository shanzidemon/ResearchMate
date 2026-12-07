import Link from "next/link";
export default function Missing() {
  return (
    <section className="panel empty">
      <h1>Post unavailable</h1>
      <p>This opportunity may have been removed.</p>
      <Link className="primary" href="/">
        Explore opportunities
      </Link>
    </section>
  );
}
