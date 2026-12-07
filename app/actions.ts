"use server";
import { db, getCatalog } from "@/lib/server";

export async function requestCode(email: string) {
  try {
    const { domains } = await getCatalog();
    if (
      !domains.some((d) =>
        email
          .trim()
          .toLowerCase()
          .endsWith("@" + d),
      ) ||
      !/^\S+@[^@\s]+$/u.test(email) ||
      email.split("@").length !== 2
    )
      return {
        error: "Use a student mailbox at " + domains.join(" or ") + ".",
      };
    const { error } = await (
      await db()
    ).auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: true },
    });
    return error
      ? {
          error:
            error.status === 429
              ? "Please wait before requesting another code."
              : "Could not send a code. Check your address and try again.",
        }
      : { ok: true };
  } catch {
    return { error: "Could not reach the sign-in service. Please retry." };
  }
}
export async function verifyCode(email: string, token: string) {
  try {
    const { error } = await (
      await db()
    ).auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: "email",
    });
    return error
      ? { error: "Check the code or request a new one if it has expired." }
      : { ok: true };
  } catch {
    return { error: "Could not reach the sign-in service. Please retry." };
  }
}
export async function signOut() {
  const { error } = await (await db()).auth.signOut({ scope: "local" });
  return error ? { error: "Could not sign out. Please retry." } : { ok: true };
}
const commands = [
  "save_profile",
  "save_post",
  "set_closed",
  "apply_to_post",
  "decide_application",
  "send_message",
  "report_post",
] as const;
export async function change(
  command: (typeof commands)[number],
  args: Record<string, unknown>,
): Promise<{ error?: string; id?: string }> {
  if (!commands.includes(command)) return { error: "Unknown action." };
  try {
    const { data, error } = await (await db()).rpc(command, args);
    if (!error) return { id: typeof data === "string" ? data : undefined };
    if (error.code === "P0001") return { error: error.message };
    if (error.code?.startsWith("22") || error.code?.startsWith("23"))
      return {
        error:
          "Check the field values, tag lengths, contact address and whole numbers, then retry.",
      };
    return {
      error: "Could not save. Check your connection and sign-in, then retry.",
    };
  } catch {
    return {
      error:
        "Could not reach the board. Your input is still here. Please retry.",
    };
  }
}
