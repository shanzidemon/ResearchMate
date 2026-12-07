import { notFound } from "next/navigation";
import Link from "next/link";
import {
  BriefcaseBusiness,
  Clock3,
  LockKeyhole,
  UsersRound,
} from "lucide-react";
import { Back } from "@/components/Forms";
import { Kind, Places } from "@/components/Notice";
import { DetailActions } from "@/components/DetailActions";
import { read, identity, profile } from "@/lib/server";
import type { Detail } from "@/lib/types";
import { safeNext, shortDate } from "@/lib/model";
export const metadata = { title: "Opportunity details" };
export default async function Opportunity({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ back?: string; action?: string }>;
}) {
  const { id } = await params;
  if (
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)
  )
    notFound();
  const [p, user, member, q] = await Promise.all([
    read<Detail | null>("post_detail", { post_key: id }),
    identity(),
    profile(),
    searchParams,
  ]);
  if (!p) notFound();
  const back = safeNext(q.back),
    initial = ["apply", "question", "report"].includes(q.action || "")
      ? q.action!
      : "";
  return (
    <div className="reading">
      <Back href={back} />
      <article className="detail panel">
        <div className="spread">
          <Kind kind={p.kind} />
          <Places post={p} />
        </div>
        <div className="notice-area">
          {p.domain}
          {p.subdomain ? " / " + p.subdomain : ""}
        </div>
        <h1>{p.title}</h1>
        <p className="byline">
          {p.author ? p.author + " · " + p.department + " · " : ""}
          {shortDate(p.created_at)}
        </p>
        <div className="facts">
          <div>
            <BriefcaseBusiness />
            <small>Roles needed</small>
            <strong>{p.roles.join(", ") || "Open contribution"}</strong>
          </div>
          <div>
            <Clock3 />
            <small>Weekly commitment</small>
            <strong>{p.hours ? p.hours + " hrs/week" : "Unspecified"}</strong>
          </div>
          <div>
            <UsersRound />
            <small>Topic stage</small>
            <strong>{p.stage}</strong>
          </div>
        </div>
        {p.skills.length > 0 && (
          <div className="tags">
            {p.skills.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
        )}
        {p.description ? (
          <>
            <h2>About the project</h2>
            <p className="body-text">{p.description}</p>
            <dl className="data-list">
              <div>
                <dt>Team</dt>
                <dd>
                  {p.existing} existing · {p.accepted} newly accepted
                </dd>
              </div>
              <div>
                <dt>Supervisor (author-reported)</dt>
                <dd>
                  {p.supervisor === "Looking for one"
                    ? "Looking for a supervisor"
                    : p.supervisor}
                  {p.supervisor_name ? " · " + p.supervisor_name : ""}
                </dd>
              </div>
              {p.meeting && (
                <div>
                  <dt>Meetings</dt>
                  <dd>{p.meeting}</dd>
                </div>
              )}
              {p.deadline && (
                <div>
                  <dt>Applications close</dt>
                  <dd>{shortDate(p.deadline)} at 11:59 pm, Dhaka</dd>
                </div>
              )}
            </dl>
          </>
        ) : (
          <div className="guest-note">
            <LockKeyhole size={19} />
            <p>
              <Link
                href={
                  "/signin?next=" +
                  encodeURIComponent(
                    "/opportunity/" + id + "?back=" + encodeURIComponent(back),
                  )
                }
              >
                Sign in with student email
              </Link>{" "}
              to see the author, project description and team details.
            </p>
          </div>
        )}
      </article>
      <DetailActions
        p={p}
        email={user?.email}
        ready={!!member}
        initial={initial}
        back={back}
      />
    </div>
  );
}
