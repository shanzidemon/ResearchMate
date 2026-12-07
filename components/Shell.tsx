"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Compass, SquarePen, Layers3, UserRound } from "lucide-react";
const nav = [
  { href: "/", label: "Explore", Icon: Compass },
  { href: "/post", label: "Post", Icon: SquarePen },
  { href: "/activity", label: "My Activity", Icon: Layers3 },
];
export function Shell() {
  const path = usePathname();
  const links = nav.map(({ href, label, Icon }) => {
    const active =
      href === "/"
        ? path === "/" || path.startsWith("/opportunity")
        : path === href;
    return (
      <Link key={href} href={href} aria-current={active ? "page" : undefined}>
        <Icon size={17} />
        {label}
      </Link>
    );
  });
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="mast">
        <div className="container mast-inner">
          <Link href="/" className="brand">
            <span className="brandmark">
              <BookOpen size={22} strokeWidth={2.2} />
            </span>
            <strong>ResearchMate</strong> <span className="campus">AIUB</span>
            <span className="sr-only"> home</span>
          </Link>
          <nav className="desktop-nav" aria-label="Primary navigation">
            {links}
          </nav>
          <Link
            href="/profile"
            className="profile-link"
            aria-current={path === "/profile" ? "page" : undefined}
          >
            <UserRound size={17} />
            Profile
          </Link>
        </div>
      </header>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {links}
      </nav>
    </>
  );
}
