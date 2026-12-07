"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, Check } from "lucide-react";
import { change } from "@/app/actions";
import { Feedback, useAction } from "./Forms";
import { Empty, Places } from "./Notice";
import type { Activity as Data, Application, Thread } from "@/lib/types";
import { contactLink, shortDate } from "@/lib/model";
function Decision({ app }: { app: Application }) {
  const task = useAction();
  const router = useRouter();
  function decide(decision: string) {
    void task.run(
      () => change("decide_application", { application_key: app.id, decision }),
      () => router.refresh(),
    );
  }
  return (
    <div className="request">
      <div className="spread">
        <strong>{app.review ? app.name : app.author}</strong>
        <span className={"badge " + (app.status === "Accepted" ? "good" : "")}>
          {app.status}
        </span>
      </div>
      {app.review && (
        <p className="hint">
          {app.department}
          {app.interests.length ? " · " + app.interests.join(", ") : ""}
        </p>
      )}
      <p className="body-text">{app.intro}</p>
      <p>
        <b>{app.role}</b>
        {app.hours ? " · " + app.hours + " hrs/week" : ""}
      </p>
      {app.contact && (
        <div className="contact-reveal">
          <strong>
            <Check size={16} />
            Contact unlocked
          </strong>
          <a href={contactLink(app.contact)}>
            <Mail size={16} />
            {app.contact}
          </a>
          <small>Your shared address · {app.own_contact}</small>
        </div>
      )}
      {app.status === "Pending" && (
        <>
          <div className="action-row">
            {app.review ? (
              <>
                <button
                  className="primary"
                  disabled={task.pending || app.state !== "Open"}
                  onClick={() => decide("Accepted")}
                >
                  {app.state === "Open" ? "Accept" : app.state}
                </button>
                <button
                  className="secondary"
                  disabled={task.pending}
                  onClick={() => decide("Declined")}
                >
                  Decline
                </button>
              </>
            ) : (
              <>
                <button
                  className="secondary"
                  disabled={task.pending}
                  onClick={() => decide("Withdrawn")}
                >
                  Withdraw application
                </button>
                {app.state !== "Open" && (
                  <span className="badge">{app.state}</span>
                )}
              </>
            )}
          </div>
          <Feedback error={task.error} />
        </>
      )}
    </div>
  );
}
function Conversation({ thread }: { thread: Thread }) {
  const task = useAction(),
    router = useRouter();
  const [body, setBody] = useState("");
  return (
    <section className="panel activity-card">
      <h2>
        <Link href={"/opportunity/" + thread.post_id}>{thread.title}</Link>
      </h2>
      <p className="hint">Private conversation with {thread.other}</p>
      <ol className="conversation">
        {thread.messages.map((m, i) => (
          <li key={i} className={m.mine ? "mine" : ""}>
            <small>
              {m.mine ? "You" : thread.other} · {shortDate(m.created_at)}
            </small>
            <p className="body-text">{m.body}</p>
          </li>
        ))}
      </ol>
      {!thread.hidden && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(
              () =>
                change("send_message", {
                  post_key: thread.post_id,
                  thread_key: thread.id,
                  body,
                }),
              () => {
                setBody("");
                router.refresh();
              },
            );
          }}
        >
          <label>
            Reply
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={2}
              required
              maxLength={4000}
            />
          </label>
          <Feedback error={task.error} />
          <button className="secondary" disabled={task.pending}>
            Send reply
          </button>
        </form>
      )}
    </section>
  );
}
function OwnedPost({
  post,
  requests,
}: {
  post: Data["posts"][number];
  requests: Application[];
}) {
  const task = useAction(),
    router = useRouter();
  return (
    <section className="panel activity-card">
      <Places post={post} />
      <h2>
        {post.hidden ? (
          post.title
        ) : (
          <Link href={"/opportunity/" + post.id}>{post.title}</Link>
        )}
      </h2>
      {!post.hidden && (
        <div className="action-row">
          <Link className="secondary" href={"/post?edit=" + post.id}>
            Edit post
          </Link>
          <button
            className="secondary"
            disabled={task.pending}
            onClick={() =>
              task.run(
                () =>
                  change("set_closed", {
                    post_key: post.id,
                    closed_value: !post.closed,
                  }),
                () => router.refresh(),
              )
            }
          >
            {post.closed ? "Reopen post" : "Close post"}
          </button>
        </div>
      )}
      <Feedback error={task.error} />
      <h3>Applicants ({requests.length})</h3>
      {requests.map((a) => (
        <Decision app={a} key={a.id} />
      ))}
      {!requests.length && (
        <p className="hint">Applications will appear here.</p>
      )}
    </section>
  );
}
export function ActivityView({
  data,
  tab,
  sent,
}: {
  data: Data;
  tab: string;
  sent: boolean;
}) {
  const own = data.applications.filter((a) => !a.review);
  const empty =
    tab === "posts"
      ? !data.posts.length
      : tab === "applications"
        ? !own.length
        : !data.threads.length;
  return (
    <div className="reading">
      <div className="page-head">
        <h1>My Activity</h1>
      </div>
      <nav className="tabs" aria-label="Activity views">
        {["posts", "applications", "questions"].map((t, i) => (
          <Link
            key={t}
            aria-current={tab === t ? "page" : undefined}
            href={"/activity?tab=" + t}
          >
            {["My posts", "Applications", "Questions"][i]}
          </Link>
        ))}
      </nav>
      {sent && (
        <p role="status" className="success">
          {tab === "applications" ? "Application sent." : "Question sent."}
        </p>
      )}
      {empty && (
        <Empty
          title={
            tab === "posts"
              ? "You haven’t posted yet"
              : tab === "applications"
                ? "No applications yet"
                : "No private questions yet"
          }
        >
          <p>
            {tab === "posts"
              ? "Describe a project and invite a teammate."
              : tab === "applications"
                ? "Find a project and introduce yourself to its author."
                : "Open an opportunity to ask its author about the work."}
          </p>
          <Link className="primary" href={tab === "posts" ? "/post" : "/"}>
            {tab === "posts" ? "Post an opportunity" : "Explore opportunities"}
          </Link>
        </Empty>
      )}
      {tab === "posts" &&
        data.posts.map((p) => (
          <OwnedPost
            key={p.id}
            post={p}
            requests={data.applications.filter(
              (a) => a.review && a.post_id === p.id,
            )}
          />
        ))}
      {tab === "applications" &&
        own.map((a) => (
          <section key={a.id} className="panel activity-card">
            <h2>
              <Link href={"/opportunity/" + a.post_id}>{a.title}</Link>
            </h2>
            <Decision app={a} />
          </section>
        ))}
      {tab === "questions" &&
        data.threads.map((t) => <Conversation key={t.id} thread={t} />)}
    </div>
  );
}
