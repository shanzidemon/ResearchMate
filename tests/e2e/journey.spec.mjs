import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import pg from "pg";
const origin =
    "http://127.0.0.1:" + Number(process.env.LOCAL_TEST_APP_PORT || 3000),
  inbox = "http://127.0.0.1:54324";
const example = "Detecting misleading Bangla product reviews";
async function codeFor(email) {
  const response = await fetch(inbox + "/api/v1/messages?limit=100");
  const msg = (await response.json()).messages.find((m) =>
    m.To?.some((to) => to.Address === email),
  );
  if (!msg) return "";
  const content = await (
    await fetch(inbox + "/api/v1/message/" + msg.ID)
  ).json();
  return (content.Text || content.HTML || "").match(/\b\d{6}\b/)?.[0] || "";
}
async function login(page, email, name, skills = "", hours = "") {
  const previous = await codeFor(email);
  await page.getByLabel("Student email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Send one-time code" }).click();
  await expect(page.getByLabel("Verification code")).toBeVisible();
  let token = "";
  await expect
    .poll(
      async () => {
        token = await codeFor(email);
        return !!token && token !== previous;
      },
      { timeout: 18000 },
    )
    .toBe(true);
  await page.getByLabel("Verification code").fill(token);
  await page.getByRole("button", { name: "Verify code" }).click();
  if (name) {
    await page.getByLabel("Display name").fill(name);
    await page.getByLabel("Department").fill("CSE");
    if (skills) await page.getByLabel("Skills", { exact: true }).fill(skills);
    if (hours) await page.getByLabel("Available hours per week").fill(hours);
    await page.getByRole("button", { name: "Save profile" }).click();
  }
}
async function durable(page, assertion) {
  await assertion();
  await page.reload();
  await assertion();
}
async function apply(page, path) {
  await page.goto(origin + path);
  await page.getByRole("button", { name: "Request to join" }).click();
  await page
    .getByLabel("Short introduction")
    .fill("I can review the dataset and compare annotation guidelines.");
  await page.getByLabel("Role or contribution offered").fill("Annotation");
  await page.getByLabel("Weekly availability").fill("4");
  await page.getByLabel("Contact email").fill("accepted-reader@example.test");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Submit application" }).click();
  await durable(page, () =>
    expect(page.getByText("Pending", { exact: true }).first()).toBeVisible(),
  );
}
test("verified students post, correspond, withdraw, decline and connect", async ({
  browser,
}) => {
  const suffix = randomUUID().slice(0, 8),
    emails = ["author", "reader", "third"].map(
      (r) => r + "-" + suffix + "@student.aiub.edu",
    );
  const contexts = await Promise.all(
    emails.map(() =>
      browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      }),
    ),
  );
  const [owner, reader, third] = await Promise.all(
    contexts.map((c) => c.newPage()),
  );
  const ownContact = "accepted-author@example.test";
  let native;
  try {
    native = JSON.parse(await readFile(".local/native-secrets.json", "utf8"));
  } catch {
    /* Docker CLI default local password. */
  }
  const sql = new pg.Client({
    host: "127.0.0.1",
    port: 54322,
    database: "postgres",
    user: "postgres",
    password:
      native?.password || process.env.LOCAL_TEST_DB_PASSWORD || "postgres",
  });
  await sql.connect();
  try {
    await owner.goto(origin + "/post");
    await owner
      .getByLabel("Student email", { exact: true })
      .fill("test@example.test");
    await owner.getByRole("button", { name: "Send one-time code" }).click();
    await expect(owner.locator("p[role=alert]")).toContainText(
      "student.aiub.edu",
    );
    await login(owner, emails[0], "Board author");
    await expect(
      owner.getByRole("heading", { name: "Post an opportunity" }),
    ).toBeVisible();
    const title = owner.getByLabel("Working title");
    await title.fill("বাংলা গবেষণার সম্ভাবনা ".repeat(6));
    await owner.setViewportSize({ width: 360, height: 490 });
    await title.click();
    await expect(title).toBeFocused();
    await mkdir("test-results/evidence", { recursive: true });
    const fieldBox = await title.boundingBox();
    const navBox = await owner
      .getByRole("navigation", { name: "Mobile navigation" })
      .boundingBox();
    expect(fieldBox.y + fieldBox.height).toBeLessThanOrEqual(navBox.y);
    await owner.screenshot({ path: "test-results/evidence/focused-form.png" });
    expect(
      await owner.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await owner.getByLabel("Academic field").selectOption("Data Science");
    await owner.getByLabel("Subdomain (optional)").selectOption("NLP");
    await owner
      .getByLabel("What do you want")
      .fill(
        "Explore misleading Bangla product reviews. Start by annotating examples.",
      );
    await owner.getByLabel("Additional places needed").fill("2");
    await owner
      .getByLabel("Roles needed")
      .fill("Dataset annotation, Model evaluation");
    await owner.getByLabel("Skills (optional)").fill("annotation, Python");
    await owner
      .getByText("Availability and supervisor", { exact: true })
      .click();
    await owner.getByLabel("Hours per week").fill("3");
    await owner.getByRole("button", { name: "Use my verified email" }).click();
    await expect(owner.getByLabel("Contact email")).toHaveValue(emails[0]);
    await owner.getByLabel("Contact email").fill(ownContact);
    await owner.getByRole("checkbox").check();
    await owner.getByRole("button", { name: "Preview card" }).click();
    expect(
      await owner.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await owner.getByRole("button", { name: "Continue editing" }).click();
    await title.fill(example);
    await owner.setViewportSize({ width: 390, height: 844 });
    await owner.getByRole("button", { name: "Preview card" }).click();
    await owner.getByRole("button", { name: "Publish opportunity" }).click();
    await owner.waitForURL("**/opportunity/*");
    await durable(owner, () =>
      expect(
        owner.getByRole("heading", { name: example, level: 1 }),
      ).toBeVisible(),
    );
    const path = new URL(owner.url()).pathname,
      post = path.split("/").pop();
    await owner.getByRole("link", { name: "Edit opportunity" }).click();
    await owner.getByLabel("Additional places needed").fill("1");
    await owner.getByRole("button", { name: "Preview card" }).click();
    await owner.getByRole("button", { name: "Save changes" }).click();
    await expect(
      owner.getByText("1 place open", { exact: true }),
    ).toBeVisible();
    await reader.goto(origin + path);
    await reader.getByRole("button", { name: "Ask a question" }).click();
    await login(reader, emails[1], "Reader", "Annotation", "4");
    await expect(reader.getByLabel("Your question")).toBeVisible();
    await reader
      .getByLabel("Your question")
      .fill("Which dataset should I annotate first?");
    const interrupt = (route) =>
      route.request().method() === "POST"
        ? route.abort("internetdisconnected")
        : route.continue();
    await reader.route("**/opportunity/**", interrupt);
    await reader.getByRole("button", { name: "Send question" }).click();
    await expect(reader.locator("p[role=alert]")).toBeVisible();
    await expect(reader.getByLabel("Your question")).toHaveValue(
      "Which dataset should I annotate first?",
    );
    await reader.unroute("**/opportunity/**", interrupt);
    await reader.getByRole("button", { name: "Send question" }).click();
    await durable(reader, () =>
      expect(
        reader.getByText("Which dataset should I annotate first?", {
          exact: true,
        }),
      ).toBeVisible(),
    );
    await owner.goto(origin + "/activity?tab=questions");
    await owner
      .getByLabel("Reply", { exact: true })
      .fill("Start with the first review batch.");
    await owner.getByRole("button", { name: "Send reply" }).click();
    await durable(owner, () =>
      expect(
        owner.getByText("Start with the first review batch."),
      ).toBeVisible(),
    );
    await reader.reload();
    await expect(
      reader.getByText("Start with the first review batch."),
    ).toBeVisible();
    await reader.goto(origin + "/?q=annotation&domain=Data+Science&fit=1");
    await expect(
      reader.getByText("Fits your 4 hours/week").first(),
    ).toBeVisible();
    await expect(
      reader.getByText("Skill in common: annotation").first(),
    ).toBeVisible();
    await apply(reader, path);
    await reader.getByRole("button", { name: "Withdraw application" }).click();
    await durable(reader, () =>
      expect(reader.getByText("Withdrawn", { exact: true })).toBeVisible(),
    );
    await apply(reader, path);
    await third.goto(origin + "/activity?tab=questions");
    await login(third, emails[2], "Third student");
    await expect(
      third.getByRole("heading", { name: "No private questions yet" }),
    ).toBeVisible();
    await apply(third, path);
    await owner.goto(origin + "/activity");
    await owner.getByRole("button", { name: "Close post" }).click();
    await expect(
      owner.getByRole("button", { name: "Reopen post" }),
    ).toBeVisible();
    await reader.goto(origin + path);
    await expect(reader.locator(".places")).toHaveText("Closed");
    await owner.getByRole("button", { name: "Reopen post" }).click();
    await expect(
      owner.getByRole("button", { name: "Close post" }),
    ).toBeVisible();
    await sql.query(
      "update rm.posts set deadline=(now() at time zone 'Asia/Dhaka')::date-1 where id=$1",
      [post],
    );
    await third.goto(origin + path);
    await expect(third.locator(".places")).toHaveText("Expired");
    await owner.reload();
    await expect(
      owner.getByRole("button", { name: "Expired" }).first(),
    ).toBeDisabled();
    await sql.query("update rm.posts set deadline=null where id=$1", [post]);
    await owner.reload();
    const readerRequest = owner
      .locator(".request")
      .filter({ hasText: "Reader" })
      .filter({ hasText: "Pending" });
    await readerRequest
      .getByRole("button", { name: "Accept", exact: true })
      .click();
    await expect(
      owner.getByRole("link", {
        name: "accepted-reader@example.test",
        exact: true,
      }),
    ).toHaveAttribute("href", "mailto:accepted-reader@example.test");
    await third.goto(origin + "/activity?tab=applications");
    await expect(third.getByText("Team full", { exact: true })).toBeVisible();
    await expect(third.locator('a[href^="mailto:"]')).toHaveCount(0);
    await owner
      .locator(".request")
      .filter({ hasText: "Third student" })
      .getByRole("button", { name: "Decline" })
      .click();
    await expect(owner.getByText("Declined", { exact: true })).toBeVisible();
    await third.reload();
    await expect(third.getByText("Declined", { exact: true })).toBeVisible();
    await owner.getByRole("button", { name: "Close post" }).click();
    await expect(
      owner.getByRole("button", { name: "Reopen post" }),
    ).toBeVisible();
    await reader.goto(origin + "/activity?tab=applications");
    const emailLink = reader.getByRole("link", {
      name: ownContact,
      exact: true,
    });
    await durable(reader, () =>
      expect(emailLink).toHaveAttribute("href", "mailto:" + ownContact),
    );
    let action = "";
    await reader.evaluate(() =>
      document.addEventListener(
        "click",
        (e) => {
          if (e.target.closest('a[href^="mailto:"]')) {
            e.preventDefault();
            document.documentElement.dataset.mailAction =
              e.target.closest("a").href;
          }
        },
        { once: true, capture: true },
      ),
    );
    await reader.screenshot({ path: "test-results/evidence/accepted.png" });
    await emailLink.click();
    action = await reader.locator("html").getAttribute("data-mail-action");
    expect(action).toBe("mailto:" + ownContact);
    await reader.goto(origin + "/profile");
    await reader.getByRole("button", { name: "Sign out" }).click();
    await expect(
      reader.getByRole("heading", { name: "Opportunity board" }),
    ).toBeVisible();
    await reader.goto(origin + "/activity?tab=applications");
    await expect(
      reader.getByLabel("Student email", { exact: true }),
    ).toBeVisible();
    // Wait out the real Auth resend interval before requesting a returning-user code.
    await new Promise((resolve) => setTimeout(resolve, 60000));
    await login(reader, emails[1], null);
    await expect(
      reader.getByRole("link", { name: ownContact, exact: true }),
    ).toBeVisible();
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
    // Remove only identities created for this run, from this loopback database.
    const ids = (
      await sql.query("select id from auth.users where email=any($1)", [emails])
    ).rows.map((r) => r.id);
    await sql.query("begin");
    try {
      for (const stmt of [
        "delete from rm.messages where sender=any($1)",
        "delete from rm.threads where student=any($1)",
        "delete from rm.application_contacts where application_id in(select id from rm.applications where applicant=any($1))",
        "delete from rm.applications where applicant=any($1)",
        "delete from rm.post_contacts where post_id in(select id from rm.posts where owner=any($1))",
        "delete from rm.posts where owner=any($1)",
        "delete from rm.profiles where id=any($1)",
        "delete from rm.rate_windows where student=any($1)",
        "delete from auth.users where id=any($1)",
      ])
        await sql.query(stmt, [ids]);
      await sql.query("commit");
    } finally {
      await sql.end();
    }
  }
});
