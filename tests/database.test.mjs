import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import EmbeddedPostgres from "embedded-postgres";
let db, admin, post, first, second, winner, loser;
const author = randomUUID(),
  alice = randomUUID(),
  bob = randomUUID(),
  observer = randomUUID(),
  unverified = randomUUID(),
  ineligible = randomUUID();
const info = {
  name: "Test student",
  department: "CSE",
  skills: ["annotation"],
  roles: [],
  interests: ["NLP"],
  hours: 4,
};
const draft = {
  kind: "Thesis",
  stage: "Topic decided",
  title: "Detecting misleading Bangla product reviews",
  description: "Private member description",
  domain: "Data Science",
  subdomain: "NLP",
  roles: ["dataset annotation"],
  skills: ["annotation"],
  hours: 3,
  existing: 1,
  capacity: 1,
  supervisor: "Confirmed",
  supervisor_name: "Private supervisor",
  contact: "owner@example.test",
  consent: true,
};
const application = {
  intro: "A private note",
  role: "annotation",
  hours: 4,
  contact: "reader@example.test",
  consent: true,
};
async function session(id, fn) {
  const c = db.getPgClient("postgres", "127.0.0.1");
  await c.connect();
  try {
    await c.query("begin");
    await c.query(id ? "set local role authenticated" : "set local role anon");
    await c.query("select set_config('request.jwt.claims',$1,true)", [
      JSON.stringify(
        id ? { sub: id, role: "authenticated" } : { role: "anon" },
      ),
    ]);
    const value = await fn(c);
    await c.query("commit");
    return value;
  } finally {
    await c.query("rollback");
    await c.end();
  }
}
const rpc = (id, fn, args = []) =>
  session(
    id,
    async (c) =>
      (
        await c.query(
          "select public." +
            fn +
            "(" +
            args.map((_, i) => "$" + (i + 1)).join(",") +
            ") as result",
          args,
        )
      ).rows[0].result,
  );
before(async () => {
  const port = await new Promise((resolve) => {
    const s = createServer();
    s.listen(0, "127.0.0.1", () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
  const dir = await mkdtemp(join(tmpdir(), "researchmate-test-"));
  db = new EmbeddedPostgres({
    databaseDir: dir,
    port,
    user: "postgres",
    password: randomUUID(),
    persistent: false,
    autoRehydrateSymlinks: true,
    postgresFlags: [
      "-h",
      "127.0.0.1",
      "-k",
      tmpdir(),
      "-c",
      "log_min_error_statement=panic",
    ],
    onLog: () => {},
    onError: () => {},
  });
  await db.initialise();
  await db.start();
  admin = db.getPgClient("postgres", "127.0.0.1");
  await admin.connect();
  await admin.query(`create role anon;create role authenticated;create role supabase_auth_admin;create schema auth;
 create table auth.users(id uuid primary key,email text,email_change text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$select (current_setting('request.jwt.claims',true)::jsonb->>'sub')::uuid$$;`);
  for (const id of [author, alice, bob, observer, unverified, ineligible])
    await admin.query("insert into auth.users values($1,$2,null,$3)", [
      id,
      id + "@" + (id === ineligible ? "example.test" : "student.aiub.edu"),
      id === unverified ? null : new Date(),
    ]);
  for (const f of (await readdir("supabase/migrations")).sort())
    await admin.query(await readFile("supabase/migrations/" + f, "utf8"));
  for (const id of [author, alice, bob, observer])
    await rpc(id, "save_profile", [info]);
  post = await rpc(author, "save_post", [draft]);
  first = await rpc(alice, "apply_to_post", [post, application]);
  second = await rpc(bob, "apply_to_post", [
    post,
    { ...application, contact: "other@example.test" },
  ]);
});
after(async () => {
  await admin?.end();
  await db?.stop();
});
test("guest projection, domain hook, current email and verification boundaries", async () => {
  const guest = await rpc(null, "post_detail", [post]);
  assert.deepEqual(
    Object.keys(guest).sort(),
    [
      "id",
      "title",
      "kind",
      "stage",
      "domain",
      "subdomain",
      "roles",
      "skills",
      "hours",
      "places",
      "state",
      "created_at",
    ].sort(),
  );
  assert.equal((await rpc(observer, "post_detail", [post])).contact, null);
  assert.equal(
    (await rpc(author, "post_detail", [post])).contact,
    draft.contact,
  );
  for (const id of [null, unverified, ineligible])
    await assert.rejects(rpc(id, "save_profile", [info]));
  await assert.rejects(
    session(alice, (c) => c.query("select * from rm.application_contacts")),
  );
  for (const email of [
    "a@other.test",
    "a@sub.student.aiub.edu",
    "a@student.aiub.edu.other.test",
  ])
    assert.equal(
      (
        await admin.query("select public.student_signup($1) as v", [
          { user: { email } },
        ])
      ).rows[0].v.error.http_code,
      403,
    );
  await assert.rejects(
    admin.query(
      "update auth.users set email_change='outside@other.test' where id=$1",
      [alice],
    ),
  );
  await admin.query(
    "delete from rm.allowed_domains where domain='student.aiub.edu'",
  );
  try {
    await assert.rejects(rpc(author, "my_activity"));
  } finally {
    await admin.query(
      "insert into rm.allowed_domains values('student.aiub.edu')",
    );
  }
});
test("application validation, participant-only threads and reports", async () => {
  await assert.rejects(
    rpc(author, "apply_to_post", [post, application]),
    /own this post/,
  );
  await assert.rejects(
    rpc(alice, "apply_to_post", [post, application]),
    /active application/,
  );
  await assert.rejects(
    rpc(observer, "apply_to_post", [post, { ...application, consent: false }]),
  );
  await assert.rejects(
    rpc(author, "save_post", [{ ...draft, capacity: 0 }, post]),
  );
  await assert.rejects(
    rpc(author, "save_post", [{ ...draft, subdomain: "Robotics" }, post]),
  );
  await assert.rejects(
    rpc(observer, "apply_to_post", [
      post,
      { ...application, contact: "wrong@example.test,second@example.test" },
    ]),
  );
  await assert.rejects(rpc(observer, "set_closed", [post, true]));
  await assert.rejects(rpc(observer, "save_post", [draft, post]));
  await assert.rejects(
    rpc(observer, "decide_application", [first, "Accepted"]),
  );
  const t = await rpc(alice, "send_message", [
    post,
    "Private dataset question",
  ]);
  await rpc(author, "send_message", [post, "Private author reply", t]);
  await assert.rejects(
    rpc(observer, "send_message", [post, "Unrelated reply", t]),
  );
  assert.equal((await rpc(observer, "my_activity")).threads.length, 0);
  assert.equal((await rpc(alice, "my_activity")).threads[0].messages.length, 2);
  assert.equal((await rpc(alice, "my_activity")).applications[0].contact, null);
  assert.equal((await rpc(observer, "my_activity")).applications.length, 0);
  await rpc(observer, "report_post", [post, "Please review"]);
  await assert.rejects(
    session(observer, (c) => c.query("select * from rm.reports")),
  );
});
test("simultaneous last-place decisions, pending loser and idempotent repeat", async () => {
  const settled = await Promise.allSettled(
    [first, second].map((id) =>
      rpc(author, "decide_application", [id, "Accepted"]),
    ),
  );
  assert.equal(settled.filter((r) => r.status === "fulfilled").length, 1);
  assert.match(
    settled.find((r) => r.status === "rejected").reason.message,
    /Team full/,
  );
  winner = settled[0].status === "fulfilled" ? first : second;
  loser = winner === first ? second : first;
  await Promise.all(
    [1, 2].map(() => rpc(author, "decide_application", [winner, "Accepted"])),
  );
  const list = (await rpc(author, "my_activity")).applications;
  assert.equal(list.filter((a) => a.status === "Accepted").length, 1);
  assert.equal(list.filter((a) => a.contact).length, 1);
  assert.equal(list.find((a) => a.id === loser).status, "Pending");
  assert.equal(
    (await rpc(winner === first ? alice : bob, "my_activity")).applications[0]
      .contact,
    draft.contact,
  );
  assert.equal(
    (await rpc(loser === first ? alice : bob, "my_activity")).applications[0]
      .contact,
    null,
  );
  assert.equal((await rpc(null, "post_detail", [post])).places, 0);
});
test("closed/expired restrictions, accepted access, capacity edits and withdrawal", async () => {
  await rpc(author, "save_post", [{ ...draft, capacity: 2 }, post]);
  await rpc(author, "set_closed", [post, true]);
  await assert.rejects(
    rpc(author, "decide_application", [loser, "Accepted"]),
    /Closed/,
  );
  await assert.rejects(
    rpc(observer, "apply_to_post", [post, application]),
    /Closed/,
  );
  assert.equal(
    (await rpc(winner === first ? alice : bob, "my_activity")).applications[0]
      .contact,
    draft.contact,
  );
  await rpc(author, "set_closed", [post, false]);
  await admin.query(
    "update rm.posts set deadline=(now() at time zone 'Asia/Dhaka')::date-1 where id=$1",
    [post],
  );
  await assert.rejects(
    rpc(author, "decide_application", [loser, "Accepted"]),
    /Expired/,
  );
  await assert.rejects(
    rpc(observer, "apply_to_post", [post, application]),
    /Expired/,
  );
  await rpc(author, "save_post", [{ ...draft, capacity: 2 }, post]);
  await rpc(author, "decide_application", [loser, "Accepted"]);
  await assert.rejects(
    rpc(author, "save_post", [draft, post]),
    /fewer than accepted/,
  );
  const other = await rpc(author, "save_post", [draft]);
  const id = await rpc(observer, "apply_to_post", [other, application]);
  await rpc(observer, "decide_application", [id, "Withdrawn"]);
  const id2 = await rpc(observer, "apply_to_post", [other, application]);
  await rpc(author, "decide_application", [id2, "Declined"]);
  assert.ok(
    (await rpc(observer, "my_activity")).applications.every(
      (a) => !a.contact && !a.own_contact,
    ),
  );
  await admin.query("update rm.posts set hidden=true where id=$1", [other]);
  assert.equal(await rpc(null, "post_detail", [other]), null);
});
test("posting limit is transactionally enforced", async () => {
  for (let i = 0; i < 6; i++) await rpc(observer, "save_post", [draft]);
  await assert.rejects(rpc(observer, "save_post", [draft]), /Hourly limit/);
});
