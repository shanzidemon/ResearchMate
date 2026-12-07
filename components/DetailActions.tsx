"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, MessageCircle, Flag } from "lucide-react";
import { Contact, Feedback, formValues, useAction } from "./Forms";
import { change } from "@/app/actions";
import type { Detail } from "@/lib/types";
export function DetailActions({
  p,
  email,
  ready,
  initial,
  back,
}: {
  p: Detail;
  email?: string;
  ready: boolean;
  initial: string;
  back: string;
}) {
  const [mode, setMode] = useState(initial),
    [sent, setSent] = useState("");
  const task = useAction();
  const router = useRouter();
  const state = p.state === "Open" ? "Request to join" : p.state;
  const blocked =
    p.state !== "Open" ||
    p.application === "Pending" ||
    p.application === "Accepted";
  function select(next: string) {
    const url =
      "/opportunity/" +
      p.id +
      "?back=" +
      encodeURIComponent(back) +
      "&action=" +
      next;
    if (!email || !ready) {
      router.push(
        (email ? "/profile" : "/signin") + "?next=" + encodeURIComponent(url),
      );
      return;
    }
    setMode(next);
  }
  return (
    <>
      {p.mine ? (
        <div className="action-row">
          <Link className="primary" href={"/post?edit=" + p.id}>
            Edit opportunity
          </Link>
          <Link className="secondary" href="/activity">
            Review applications
          </Link>
        </div>
      ) : (
        <div className="detail-actions">
          <button
            className="primary"
            disabled={blocked}
            onClick={() => select("apply")}
          >
            {p.application === "Pending"
              ? "Pending"
              : p.application === "Accepted"
                ? "Accepted"
                : state}
            <ArrowRight size={16} />
          </button>
          <button className="secondary" onClick={() => select("question")}>
            <MessageCircle size={16} />
            Ask a question
          </button>
        </div>
      )}
      {email && ready && mode && (!blocked || mode !== "apply") && (
        <section id="response-form" className="panel form-panel">
          <h2>
            {mode === "question"
              ? "Ask a private question"
              : mode === "report"
                ? "Report this post"
                : "Request to join"}
          </h2>
          <form
            key={mode}
            onSubmit={(e) => {
              e.preventDefault();
              const v = formValues(e.currentTarget);
              const cmd =
                mode === "question"
                  ? "send_message"
                  : mode === "report"
                    ? "report_post"
                    : "apply_to_post";
              const args =
                mode === "question"
                  ? { post_key: p.id, body: v.body }
                  : mode === "report"
                    ? { post_key: p.id, reason: v.body }
                    : {
                        post_key: p.id,
                        data: {
                          ...v,
                          hours: v.hours || null,
                          consent: v.consent === "on",
                        },
                      };
              void task.run(
                () => change(cmd, args),
                () => {
                  if (mode === "report") {
                    setMode("");
                    setSent("Report sent for review.");
                  } else {
                    router.push(
                      "/activity?tab=" +
                        (mode === "question" ? "questions" : "applications") +
                        "&sent=1",
                    );
                    router.refresh();
                  }
                },
              );
            }}
          >
            {mode === "apply" ? (
              <>
                <label>
                  Short introduction
                  <textarea
                    autoFocus
                    name="intro"
                    required
                    rows={3}
                    maxLength={4000}
                  />
                </label>
                <label>
                  Role or contribution offered
                  <input name="role" maxLength={120} required />
                </label>
                <label>
                  Weekly availability (optional)
                  <input name="hours" type="number" min={1} max={168} />
                </label>
                <Contact email={email} applicant />
              </>
            ) : (
              <label>
                {mode === "report"
                  ? "Why are you reporting this post?"
                  : "Your question"}
                <textarea
                  autoFocus
                  name="body"
                  maxLength={4000}
                  rows={3}
                  required
                />
                {mode === "question" && (
                  <span className="hint">
                    Only you and the author can read this exchange. Asking does
                    not reserve a place.
                  </span>
                )}
              </label>
            )}
            <Feedback error={task.error} />
            <div className="action-row">
              <button className="primary" disabled={task.pending}>
                {task.pending
                  ? "Sending…"
                  : mode === "apply"
                    ? "Submit application"
                    : mode === "report"
                      ? "Send report"
                      : "Send question"}
              </button>
              <button
                className="secondary"
                type="button"
                disabled={task.pending}
                onClick={() => setMode("")}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}
      {sent && <p role="status">{sent}</p>}
      {!p.mine && (
        <button className="back text-btn" onClick={() => select("report")}>
          <Flag size={14} />
          Report this post
        </button>
      )}
    </>
  );
}
