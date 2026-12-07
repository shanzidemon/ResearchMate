"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { change, requestCode, signOut, verifyCode } from "@/app/actions";
import { tags } from "@/lib/model";
import type { Profile } from "@/lib/types";
export function useAction() {
  const lock = useRef(false);
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  async function run(
    action: () => Promise<{ error?: string }>,
    done: () => void,
  ) {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError("");
    try {
      const result = await action();
      if (result.error) setError(result.error);
      else done();
    } catch {
      setError("Connection interrupted. Your input is still here. Try again.");
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return { pending, error, run };
}
export function Feedback({ error }: { error: string }) {
  return error ? (
    <p role="alert" className="error">
      {error}
    </p>
  ) : null;
}
export function Back({
  href = "/",
  children = "Back to Explore",
}: {
  href?: string;
  children?: React.ReactNode;
}) {
  return (
    <Link href={href} className="back">
      <ArrowLeft size={16} />
      {children}
    </Link>
  );
}
export function formValues(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form).entries()) as Record<
    string,
    string
  >;
}
export function Contact({
  email,
  initial = "",
  applicant = false,
}: {
  email: string;
  initial?: string;
  applicant?: boolean;
}) {
  const [value, setValue] = useState(initial);
  return (
    <div className="contact-group">
      <label>
        Contact email
        <input
          type="email"
          name="contact"
          required
          maxLength={254}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="off"
        />
      </label>
      <button
        type="button"
        className="text-btn"
        onClick={() => setValue(email)}
      >
        <Mail size={15} />
        Use my verified email
      </button>
      <label className="check consent">
        <input
          type="checkbox"
          name="consent"
          required
          defaultChecked={!!initial}
        />
        {applicant
          ? "I agree to share this address with the post author if they accept me."
          : "I agree to share this address with each applicant I accept."}
      </label>
    </div>
  );
}
export function SignInForm({
  next,
  domains,
}: {
  next: string;
  domains: string[];
}) {
  const [sent, setSent] = useState(false),
    [email, setEmail] = useState(""),
    [code, setCode] = useState(""),
    [notice, setNotice] = useState("");
  const task = useAction();
  return (
    <div className="narrow">
      <Back />
      <section className="panel form-panel">
        <span className="form-icon">
          <Mail />
        </span>
        <h1>
          {sent ? "Check your student inbox" : "Sign in with student email"}
        </h1>
        <p>
          {sent
            ? "Enter the one-time code sent to " + email + "."
            : "Use your " +
              domains.join(" or ") +
              " mailbox to participate. Your login address stays private."}
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(
              () => (sent ? verifyCode(email, code) : requestCode(email)),
              () => {
                if (sent)
                  window.location.replace(
                    "/profile?next=" + encodeURIComponent(next) + "&onboard=1",
                  );
                else setSent(true);
              },
            );
          }}
        >
          {sent ? (
            <label>
              Verification code
              <input
                key="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                minLength={6}
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoFocus
              />
            </label>
          ) : (
            <label>
              Student email
              <input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}
          <Feedback error={task.error} />
          <button className="primary" disabled={task.pending}>
            {task.pending
              ? "Please wait…"
              : sent
                ? "Verify code"
                : "Send one-time code"}
            <ArrowRight size={16} />
          </button>
        </form>
        {sent && (
          <div className="inline">
            <button
              className="text-btn"
              disabled={task.pending}
              onClick={() => {
                setSent(false);
                setNotice("");
              }}
            >
              Change email
            </button>
            <button
              className="text-btn"
              disabled={task.pending}
              onClick={() =>
                task.run(
                  () => requestCode(email),
                  () => setNotice("A new code has been sent."),
                )
              }
            >
              Send another code
            </button>
          </div>
        )}
        <p role="status">{notice}</p>
      </section>
    </div>
  );
}
export function ProfileForm({ p, next }: { p: Profile | null; next: string }) {
  const task = useAction();
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  return (
    <div className="narrow">
      <Back />
      <section className="panel form-panel">
        <span className="verified">
          <ShieldCheck size={16} />
          Student email verified
        </span>
        <h1>{p ? "Your profile" : "Introduce yourself"}</h1>
        <p>Your name and department help other students place your work.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = formValues(e.currentTarget);
            void task.run(
              () =>
                change("save_profile", {
                  data: {
                    ...v,
                    skills: tags(v.skills),
                    roles: tags(v.roles),
                    interests: tags(v.interests),
                    hours: v.hours || null,
                  },
                }),
              () => {
                if (next !== "/profile") window.location.assign(next);
                else {
                  setSaved(true);
                  router.refresh();
                }
              },
            );
          }}
        >
          <label>
            Display name
            <input
              name="name"
              autoComplete="name"
              required
              maxLength={120}
              defaultValue={p?.name}
            />
          </label>
          <label>
            Department
            <input
              name="department"
              placeholder="e.g. Computer Science and Engineering"
              required
              maxLength={120}
              defaultValue={p?.department}
            />
          </label>
          <h2>Research preferences</h2>
          <p className="hint">Optional. Separate tags with commas.</p>
          {(["interests", "skills", "roles"] as const).map((key, i) => (
            <label key={key}>
              {["Research interests", "Skills", "Preferred roles"][i]}
              <input
                name={key}
                defaultValue={p?.[key].join(", ")}
                placeholder={
                  [
                    "e.g. NLP, public health",
                    "e.g. annotation, Python",
                    "e.g. literature review",
                  ][i]
                }
              />
            </label>
          ))}
          <label>
            Available hours per week
            <input
              name="hours"
              type="number"
              min={1}
              max={168}
              defaultValue={p?.hours ?? ""}
            />
          </label>
          <Feedback error={task.error} />
          {saved && <p role="status">Profile saved.</p>}
          <button className="primary" disabled={task.pending}>
            {task.pending ? "Saving…" : "Save profile"}
          </button>
        </form>
        <hr />
        <button
          className="text-btn"
          disabled={task.pending}
          onClick={() => task.run(signOut, () => window.location.replace("/"))}
        >
          Sign out
        </button>
      </section>
    </div>
  );
}
