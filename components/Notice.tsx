import Link from "next/link";
import {
  ArrowUpRight,
  Clock3,
  UsersRound,
  BriefcaseBusiness,
  GraduationCap,
  FlaskConical,
  Check,
} from "lucide-react";
import type { Summary } from "@/lib/types";
import { shortDate } from "@/lib/model";
export function Kind({ kind }: { kind: string }) {
  const Icon = kind === "Thesis" ? GraduationCap : FlaskConical;
  return (
    <span className={"kind " + (kind === "Thesis" ? "thesis" : "research")}>
      <Icon size={15} />
      {kind}
    </span>
  );
}
export function Places({ post }: { post: Summary }) {
  return (
    <span className={"places " + (post.state !== "Open" ? "inactive" : "")}>
      <span className="dot" />
      {post.state === "Open"
        ? post.places + " " + (post.places === 1 ? "place" : "places") + " open"
        : post.state}
    </span>
  );
}
export function Notice({
  post,
  href,
  reasons = [],
}: {
  post: Summary;
  href?: string;
  reasons?: string[];
}) {
  return (
    <article
      className={"notice " + (post.kind === "Thesis" ? "blue" : "amber")}
    >
      <div className="spread">
        <Kind kind={post.kind} />
        <Places post={post} />
      </div>
      <div className="notice-area">
        {post.domain}
        {post.subdomain && (
          <>
            <span> / </span>
            {post.subdomain}
          </>
        )}
      </div>
      <h2>
        {href ? (
          <Link href={href}>
            {post.title}
            <ArrowUpRight size={20} />
          </Link>
        ) : (
          post.title
        )}
      </h2>
      <div className="notice-meta">
        <span>
          <BriefcaseBusiness />
          {post.roles.join(" · ") || "Contribution open"}
        </span>
        {post.hours != null && (
          <span>
            <Clock3 />
            {post.hours} hrs/week
          </span>
        )}
      </div>
      <div className="notice-foot">
        <div className="tags">
          {post.skills.slice(0, 4).map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
          {post.skills.length > 4 && <span>+{post.skills.length - 4}</span>}
        </div>
        <time dateTime={post.created_at}>{shortDate(post.created_at)}</time>
      </div>
      {reasons.length > 0 && (
        <div className="fit">
          {reasons.map((r) => (
            <span key={r}>
              <Check size={14} />
              {r}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="empty panel">
      <span className="empty-icon">
        <UsersRound />
      </span>
      <h2>{title}</h2>
      {children}
    </div>
  );
}
