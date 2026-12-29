import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

// Lightweight .env.local loader (no extra dependency needed)
function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
const fullName =
  process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "Tournament Administrator";

const missing = [];
if (!url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
if (!secretKey) missing.push("SUPABASE_SECRET_KEY");
if (!email) missing.push("BOOTSTRAP_ADMIN_EMAIL");
if (!password) missing.push("BOOTSTRAP_ADMIN_PASSWORD");

if (missing.length > 0) {
  console.error(
    "Missing required env var(s) in .env.local:\n" +
      missing.map((k) => `  - ${k}`).join("\n")
  );
  process.exit(1);
}

if (email === "admin@example.com") {
  console.error(
    "Warning: BOOTSTRAP_ADMIN_EMAIL is still set to the placeholder admin@example.com. Please update it in .env.local."
  );
  process.exit(1);
}

if (password.length < 8) {
  console.error("BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters long.");
  process.exit(1);
}

const supabase = createClient(url, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function run() {
  console.log(`Bootstrapping super_admin account for ${email}...`);

  const { data: listData, error: listErr } = await supabase.auth.admin.listUsers();
  if (listErr) throw listErr;

  let user = listData.users.find(
    (u) => u.email?.toLowerCase() === email
  );

  if (!user) {
    const { data: created, error: createErr } =
      await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
    if (createErr) throw createErr;
    user = created.user;
    console.log("Created new Supabase Auth user:", user.id);
  } else {
    console.log("Existing Supabase Auth user found:", user.id);
  }

  const { error: upsertErr } = await supabase.from("admin_users").upsert(
    {
      user_id: user.id,
      email,
      full_name: fullName,
      role: "super_admin",
    },
    { onConflict: "user_id" }
  );

  if (upsertErr) throw upsertErr;
  console.log("super_admin record ensured in public.admin_users. Done!");
}

run().catch((err) => {
  console.error("Seed failed:", err.message || err);
  process.exit(1);
});
