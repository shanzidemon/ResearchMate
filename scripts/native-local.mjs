// Native development services, with optional Tailscale access to the app and inbox.
import { createServer, request } from "node:http";
import { connect, createServer as createTcpServer } from "node:net";
import { networkInterfaces } from "node:os";
import { spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from "node:fs";
import { resolve } from "node:path";
import { createHmac, randomBytes, createHash } from "node:crypto";
import EmbeddedPostgres from "embedded-postgres";

const dir = resolve(".local");
const bin = resolve(dir, "bin");
if (!existsSync(bin + "/auth"))
  throw Error("Run scripts/install-native.sh first.");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const config = dir + "/native-secrets.json";
if (!existsSync(config))
  writeFileSync(
    config,
    JSON.stringify({
      password: randomBytes(24).toString("hex"),
      jwt: randomBytes(40).toString("hex"),
    }),
    { mode: 0o600, flag: "wx" },
  );
const { password, jwt } = JSON.parse(readFileSync(config));
const db = new EmbeddedPostgres({
  databaseDir: dir + "/postgres",
  port: 54322,
  user: "postgres",
  password,
  authMethod: "scram-sha-256",
  autoRehydrateSymlinks: true,
  postgresFlags: [
    "-h",
    "127.0.0.1",
    "-k",
    dir.length < 75 ? dir : "/tmp",
    "-c",
    "log_min_error_statement=panic",
  ],
  onLog: () => {},
  onError: () => {},
});
const children = [];
const tailnetListeners = [];
let stopping = false;
let gateway;
async function stop(code) {
  if (stopping) return;
  stopping = true;
  gateway?.close();
  for (const server of tailnetListeners) server.close();
  for (const child of children) child.kill("SIGTERM");
  await db.stop().catch(() => {});
  process.exit(code);
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
function service(name, args, env, opts = {}) {
  const child = spawn(name, args, {
    env: { ...process.env, ...env },
    stdio: "ignore",
    ...opts,
  });
  children.push(child);
  child.once("exit", (code) => {
    if (!stopping) {
      console.error("Local service stopped:", name.split("/").pop(), code);
      void stop(code || 1);
    }
  });
  return child;
}

function tailscaleIPv4() {
  // Identify the Mac tunnel by Tailscale's IPv6 prefix; other VPNs can also use 100.x addresses.
  for (const [name, addresses] of Object.entries(networkInterfaces())) {
    if (!name.startsWith("utun") || !addresses?.some(
      ({ address }) => address.startsWith("fd7a:115c:a1e0:"),
    )) continue;
    const ipv4 = addresses.find(({ family }) => family === "IPv4");
    if (ipv4) return ipv4.address;
  }
}

function shareOnTailnet(ip, port, label) {
  const server = createTcpServer((client) => {
    // Forward the full stream so browser requests and WebSockets share the same port.
    const local = connect(port, "127.0.0.1");
    client.on("error", () => local.destroy());
    local.on("error", () => client.destroy());
    client.on("close", () => local.destroy());
    local.on("close", () => client.destroy());
    client.pipe(local);
    local.pipe(client);
  });
  server.on("error", (err) => {
    console.warn(`Tailscale ${label} unavailable on ${ip}:${port}: ${err.message}`);
  });
  server.listen(port, ip, () => {
    tailnetListeners.push(server);
    console.log(`Tailscale ${label}: http://${ip}:${port}/`);
  });
}

try {
  if (!existsSync(dir + "/postgres/PG_VERSION")) await db.initialise();
  await db.start();
  const sql = db.getPgClient("postgres", "127.0.0.1");
  await sql.connect();
  if (
    !(await sql.query("select 1 from pg_roles where rolname='anon'")).rowCount
  ) {
    await sql.query(`begin; create role anon nologin; create role authenticated nologin; create role supabase_auth_admin login password '${password}';
   create role authenticator login noinherit password '${password}'; grant anon,authenticated to authenticator;
   create schema auth authorization supabase_auth_admin; alter role supabase_auth_admin set search_path=auth,public;
commit;`);
  }
  const authEnv = {
    API_EXTERNAL_URL: "http://127.0.0.1:54321/auth/v1",
    GOTRUE_API_HOST: "127.0.0.1",
    GOTRUE_API_PORT: "54325",
    GOTRUE_SITE_URL: "http://localhost:3000",
    GOTRUE_DB_DRIVER: "postgres",
    GOTRUE_DB_DATABASE_URL: `postgres://supabase_auth_admin:${password}@127.0.0.1:54322/postgres?sslmode=disable`,
    GOTRUE_JWT_SECRET: jwt,
    GOTRUE_JWT_AUD: "authenticated",
    GOTRUE_JWT_DEFAULT_GROUP_NAME: "authenticated",
    GOTRUE_EXTERNAL_EMAIL_ENABLED: "true",
    GOTRUE_MAILER_AUTOCONFIRM: "false",
    GOTRUE_MAILER_OTP_EXP: "600",
    GOTRUE_MAILER_OTP_LENGTH: "6",
    GOTRUE_SMTP_HOST: "127.0.0.1",
    GOTRUE_SMTP_PORT: "54326",
    GOTRUE_SMTP_ADMIN_EMAIL: "noreply@researchmate.test",
    GOTRUE_SMTP_SENDER_NAME: "ResearchMate AIUB",
    GOTRUE_RATE_LIMIT_EMAIL_SENT: "120",
    GOTRUE_SMTP_MAX_FREQUENCY: "60s",
    GOTRUE_MAILER_TEMPLATES_CONFIRMATION: "http://127.0.0.1:54321/template",
    GOTRUE_MAILER_TEMPLATES_MAGIC_LINK: "http://127.0.0.1:54321/template",
    GOTRUE_HOOK_BEFORE_USER_CREATED_ENABLED: "true",
    GOTRUE_HOOK_BEFORE_USER_CREATED_URI:
      "pg-functions://postgres/public/student_signup",
    GOTRUE_LOG_LEVEL: "error",
    DB_NAMESPACE: "auth",
  };
  const migrate = spawnSync(bin + "/auth", ["migrate"], {
    env: { ...process.env, ...authEnv },
    cwd: bin,
    encoding: "utf8",
  });
  if (migrate.status !== 0)
    throw Error(
      "Local Auth migration failed. " +
        (migrate.stderr + migrate.stdout)
          .replaceAll(password, "[redacted]")
          .slice(-1200),
    );
  await sql.query(
    "create table if not exists public_local_migrations(version text primary key,digest text not null);revoke all on public_local_migrations from public,anon,authenticated;",
  );
  for (const version of readdirSync("supabase/migrations").sort()) {
    const source = readFileSync("supabase/migrations/" + version, "utf8"),
      digest = createHash("sha256").update(source).digest("hex");
    const old = (
      await sql.query(
        "select digest from public_local_migrations where version=$1",
        [version],
      )
    ).rows[0];
    if (old) {
      if (old.digest !== digest)
        throw Error("Applied migration changed: " + version);
      continue;
    }
    await sql.query(source.replace(/commit;\s*$/i, ""));
    await sql.query("insert into public_local_migrations values($1,$2)", [
      version,
      digest,
    ]);
    await sql.query("commit");
  }
  await sql.end();
  service(
    bin + "/mailpit",
    ["--listen", "127.0.0.1:54324", "--smtp", "127.0.0.1:54326"],
    {},
  );
  service(bin + "/auth", ["serve"], authEnv, { cwd: bin });
  service(bin + "/postgrest", [], {
    DYLD_LIBRARY_PATH: resolve(
      "node_modules/@embedded-postgres/darwin-arm64/native/lib",
    ),
    PGRST_DB_URI: `postgres://authenticator:${password}@127.0.0.1:54322/postgres`,
    PGRST_DB_SCHEMAS: "public",
    PGRST_DB_ANON_ROLE: "anon",
    PGRST_JWT_SECRET: jwt,
    PGRST_SERVER_HOST: "127.0.0.1",
    PGRST_SERVER_PORT: "54327",
  });
  gateway = createServer((req, res) => {
    const url = req.url || "/";
    if (url === "/template") {
      res.end(readFileSync("supabase/templates/code.html"));
      return;
    }
    const auth = url.startsWith("/auth/v1/");
    if (!auth && !url.startsWith("/rest/v1/")) {
      res.writeHead(404).end();
      return;
    }
    const upstream = request(
      {
        hostname: "127.0.0.1",
        port: auth ? 54325 : 54327,
        path: url.slice(8) || "/",
        method: req.method,
        headers: req.headers,
      },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    upstream.on("error", () => res.writeHead(503).end());
    req.pipe(upstream);
  });
  gateway.listen(54321, "127.0.0.1");
  const encode = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const token =
    encode({ alg: "HS256", typ: "JWT" }) +
    "." +
    encode({ role: "anon", iss: "supabase", exp: 4102444800 });
  const key =
    token + "." + createHmac("sha256", jwt).update(token).digest("base64url");
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  };
  writeFileSync(
    dir + "/app.env",
    Object.entries(env)
      .map(([k, v]) => k + "=" + v)
      .join("\n") + "\n",
    { mode: 0o600 },
  );
  console.log(
    "Local services ready. Verification inbox: http://127.0.0.1:54324",
  );
  if (!process.argv.includes("--services")) {
    const ip = tailscaleIPv4();
    const port = Number(process.env.PORT || 3000);
    service(
      process.execPath,
      ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", String(port)],
      { ...env, LOCAL_TAILSCALE_IP: ip ?? "" },
      { stdio: "inherit" },
    );
    if (ip) {
      shareOnTailnet(ip, port, "ResearchMate");
      shareOnTailnet(ip, 54324, "Mailpit");
    }
  }
} catch (err) {
  console.error(
    String(
      err?.message ||
        "Local service failed to start. Check that ports 54321–54327 are available.",
    ).replaceAll(password, "[redacted]"),
  );
  await stop(1);
}
