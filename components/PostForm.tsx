"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ArrowRight } from "lucide-react";
import type { Detail, Catalog, Summary } from "@/lib/types";
import { change } from "@/app/actions";
import { tags, dhakaDate } from "@/lib/model";
import { Contact, Back, Feedback, formValues, useAction } from "./Forms";
import { Notice } from "./Notice";
export function PostForm({
  post: p,
  email,
  catalog,
}: {
  post?: Detail;
  email: string;
  catalog: Catalog;
}) {
  const [domain, setDomain] = useState(p?.domain || ""),
    [sub, setSub] = useState(
      p?.subdomain
        ? catalog.fields[p.domain]?.includes(p.subdomain)
          ? p.subdomain
          : "Other"
        : "",
    );
  const [draft, setDraft] = useState<Summary | null>(null),
    [values, setValues] = useState<Record<string, unknown>>({});
  const previewRef = useRef<HTMLHeadingElement>(null),
    formRef = useRef<HTMLFormElement>(null);
  const task = useAction();
  const router = useRouter();
  function preview(form: HTMLFormElement) {
    const v = formValues(form),
      skills = tags(v.skills),
      roles = tags(v.roles),
      hours = v.hours ? Number(v.hours) : null;
    setValues({
      ...v,
      skills,
      roles,
      hours,
      deadline: v.deadline || null,
      subdomain: sub === "Other" ? v.custom : sub,
      custom_subdomain: sub === "Other",
      consent: v.consent === "on",
    });
    setDraft({
      id: p?.id || "",
      title: v.title,
      kind: v.kind as Summary["kind"],
      stage: v.stage,
      domain,
      subdomain: sub === "Other" ? v.custom : sub,
      roles,
      skills,
      hours,
      places: Number(v.capacity) - (p?.accepted || 0),
      state: p?.closed
        ? "Closed"
        : v.deadline && v.deadline < dhakaDate()
          ? "Expired"
          : Number(v.capacity) === (p?.accepted || 0)
            ? "Team full"
            : "Open",
      created_at: p?.created_at || new Date().toISOString(),
    });
    requestAnimationFrame(() => previewRef.current?.focus());
  }
  return (
    <div className="reading">
      <Back />
      <div className="page-head">
        <h1>
          {draft
            ? "Preview your opportunity"
            : p
              ? "Edit opportunity"
              : "Post an opportunity"}
        </h1>
        <p>
          {draft
            ? "This is the summary students will see in Explore."
            : "Describe the work, the people you need and the time it will take."}
        </p>
      </div>
      <form
        ref={formRef}
        hidden={!!draft}
        className="panel form-panel"
        onSubmit={(e) => {
          e.preventDefault();
          preview(e.currentTarget);
        }}
      >
        <h2>Project details</h2>
        <div className="form-grid">
          <label>
            Project type
            <select name="kind" defaultValue={p?.kind || "Thesis"}>
              <option>Thesis</option>
              <option>Research</option>
            </select>
          </label>
          <label>
            Topic stage
            <select name="stage" defaultValue={p?.stage || "Topic decided"}>
              <option>Topic decided</option>
              <option>Open to ideas</option>
            </select>
          </label>
        </div>
        <label>
          Working title
          <input
            name="title"
            required
            maxLength={180}
            defaultValue={p?.title}
            placeholder="Enter your project title"
          />
        </label>
        <div className="form-grid">
          <label>
            Academic field
            <select
              name="domain"
              value={domain}
              required
              onChange={(e) => {
                setDomain(e.target.value);
                setSub("");
              }}
            >
              <option value="">Choose a domain</option>
              {Object.keys(catalog.fields)
                .sort()
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          </label>
          <label>
            Subdomain (optional)
            <select
              disabled={!domain}
              value={sub}
              onChange={(e) => setSub(e.target.value)}
            >
              <option value="">Choose a subdomain</option>
              {[...(catalog.fields[domain] || []), "Other"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </div>
        {sub === "Other" && (
          <label>
            Custom subdomain
            <input
              name="custom"
              required
              maxLength={120}
              defaultValue={p?.subdomain || ""}
            />
          </label>
        )}
        <label>
          What do you want to explore, and what could a teammate work on first?
          <textarea
            name="description"
            required
            maxLength={4000}
            rows={4}
            defaultValue={p?.description}
          />
        </label>
        <h2>Team and contribution</h2>
        <div className="form-grid">
          <label>
            Existing team, including you
            <input
              name="existing"
              type="number"
              required
              min={1}
              max={1000}
              defaultValue={p?.existing ?? 1}
            />
          </label>
          <label>
            Additional places needed
            <input
              name="capacity"
              type="number"
              required
              min={Math.max(1, p?.accepted || 0)}
              max={1000}
              defaultValue={p?.capacity ?? 1}
            />
          </label>
        </div>
        <label>
          Roles needed
          <input
            name="roles"
            defaultValue={p?.roles.join(", ")}
            placeholder="e.g. Dataset annotation, model evaluation"
          />
        </label>
        <label>
          Skills (optional)
          <input
            name="skills"
            defaultValue={p?.skills.join(", ")}
            placeholder="e.g. annotation, Python"
          />
        </label>
        <p className="hint">
          Separate roles and skills with commas. Up to 12 of each, 60 characters
          per tag.
        </p>
        <details className="optional" open={p ? true : undefined}>
          <summary>
            Availability and supervisor <ChevronDown size={16} />
          </summary>
          <div className="form-grid">
            <label>
              Hours per week
              <input
                name="hours"
                type="number"
                min={1}
                max={168}
                defaultValue={p?.hours ?? ""}
              />
            </label>
            <label>
              Meeting preference
              <select name="meeting" defaultValue={p?.meeting || ""}>
                <option value="">Unspecified</option>
                <option>On campus</option>
                <option>Online</option>
                <option>Hybrid</option>
              </select>
            </label>
            <label>
              Supervisor status
              <select
                name="supervisor"
                defaultValue={p?.supervisor || "Looking for one"}
              >
                {[
                  "Looking for one",
                  "In discussion",
                  "Confirmed",
                  "Not applicable",
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Supervisor name (members only)
              <input
                name="supervisor_name"
                maxLength={120}
                defaultValue={p?.supervisor_name || ""}
              />
            </label>
          </div>
          <label>
            Last application date
            <input
              type="date"
              name="deadline"
              min={
                p?.deadline && p.deadline < dhakaDate()
                  ? p.deadline
                  : dhakaDate()
              }
              defaultValue={p?.deadline || ""}
            />
          </label>
          <p className="hint">
            Applications close at the end of this day in Dhaka.
          </p>
        </details>
        <h2>Contact after acceptance</h2>
        <Contact email={email} initial={p?.contact || ""} />
        <button className="primary">
          Preview card
          <ArrowRight size={16} />
        </button>
      </form>
      {draft && (
        <div>
          <h2 className="sr-only" tabIndex={-1} ref={previewRef}>
            Card preview
          </h2>
          <Notice post={draft} />
          <Feedback error={task.error} />
          <div className="action-row">
            <button
              className="secondary"
              disabled={task.pending}
              onClick={() => {
                setDraft(null);
                requestAnimationFrame(() =>
                  formRef.current?.querySelector("input")?.focus(),
                );
              }}
            >
              Continue editing
            </button>
            <button
              className="primary"
              disabled={task.pending}
              onClick={() => {
                let id = "";
                void task.run(
                  async () => {
                    const res = await change("save_post", {
                      post_key: p?.id || null,
                      data: values,
                    });
                    id = res.id || "";
                    return res;
                  },
                  () => {
                    router.push("/opportunity/" + id);
                    router.refresh();
                  },
                );
              }}
            >
              {task.pending
                ? "Saving…"
                : p
                  ? "Save changes"
                  : "Publish opportunity"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
