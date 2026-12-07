import type { Profile, Summary } from "./types";
export function normalize(value: string) {
  return value.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
}
export function tags(value: string) {
  return [
    ...new Set(
      value
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ];
}
export function fitReasons(
  post: Pick<Summary, "skills" | "hours">,
  profile: Pick<Profile, "skills" | "hours"> | null,
) {
  if (!profile) return [];
  const mine = new Set(profile.skills.map(normalize));
  const common = post.skills.find((s) => mine.has(normalize(s)));
  const reasons = [];
  if (common) reasons.push("Skill in common: " + common);
  if (
    profile.hours != null &&
    post.hours != null &&
    post.hours <= profile.hours
  )
    reasons.push("Fits your " + profile.hours + " hours/week");
  return reasons;
}
export function matchesSearch(post: Summary, query: string) {
  const terms = normalize(query).split(" ").filter(Boolean);
  const text = normalize(
    [
      post.title,
      post.domain,
      post.subdomain,
      ...post.roles,
      ...post.skills,
    ].join(" "),
  );
  return terms.every((term) => text.includes(term));
}
export function safeNext(value: unknown) {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u001f]/u.test(value)
  )
    return "/";
  try {
    const url = new URL(value, "https://local.invalid");
    return url.origin === "https://local.invalid"
      ? url.pathname + url.search + url.hash
      : "/";
  } catch {
    return "/";
  }
}
export function dhakaDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function shortDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function contactLink(email: string) {
  return "mailto:" + email.split("@").map(encodeURIComponent).join("@");
}
