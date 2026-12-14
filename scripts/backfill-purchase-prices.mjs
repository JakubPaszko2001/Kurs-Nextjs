// scripts/backfill-purchase-prices.mjs
// Uzupełnia w tabeli `users` dane zakupu (price, price_original, price_list,
// coupon_code) na podstawie historii płatności Stripe.
//
// Użycie:
//   node scripts/backfill-purchase-prices.mjs            -> podgląd (dry-run)
//   node scripts/backfill-purchase-prices.mjs --apply    -> zapis do bazy
import fs from "node:fs";
import path from "node:path";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

const root = path.resolve(import.meta.dirname, "..");
const apply = process.argv.includes("--apply");

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}

loadEnv(path.join(root, ".env.local"));

const STRIPE_KEY = process.env.STRIPE_SECRET_KEY;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!STRIPE_KEY || !SUPABASE_URL || !SUPABASE_KEY) {
  console.error(
    "Brak zmiennych: STRIPE_SECRET_KEY / NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY"
  );
  process.exit(1);
}

const stripe = new Stripe(STRIPE_KEY);
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
}

// 1) Aktualna cena katalogowa z panelu (fallback dla starych sesji bez metadata)
let courseOriginal = 20000;
{
  const { data, error } = await supabase
    .from("site_content")
    .select("key, value")
    .eq("key", "pricing_course_original")
    .maybeSingle();
  if (error) {
    console.warn("[backfill] site_content read warning:", error.message);
  } else if (data?.value) {
    courseOriginal = num(data.value, courseOriginal);
  }
}

// 2) Wszystkie opłacone sesje Stripe (bez zamówień książki)
const byEmail = new Map();
for await (const session of stripe.checkout.sessions.list({ limit: 100 })) {
  if (session.payment_status !== "paid") continue;
  if (session.metadata?.kind === "physical_book") continue;

  const email = (
    session.metadata?.user_email ||
    session.customer_details?.email ||
    ""
  )
    .trim()
    .toLowerCase();
  if (!email) continue;

  const amount =
    typeof session.amount_total === "number" && session.amount_total > 0
      ? session.amount_total
      : null;
  if (amount === null) continue;

  const prev = byEmail.get(email);
  if (!prev || session.created > prev.created) {
    byEmail.set(email, {
      created: session.created,
      sessionId: session.id,
      amount,
      metaOriginal: num(session.metadata?.catalog_original, 0),
      metaList: num(session.metadata?.price_before_coupon, 0),
      coupon:
        String(session.metadata?.coupon_code || "").trim().toUpperCase() ||
        null,
    });
  }
}

console.log(`Znaleziono ${byEmail.size} e-maili z opłaconymi sesjami Stripe.`);

// 3) Konta z bazy
const { data: users, error: usersErr } = await supabase
  .from("users")
  .select("id, email, status, price, price_original, price_list, coupon_code");
if (usersErr) {
  console.error("[backfill] users read error:", usersErr.message);
  process.exit(1);
}

const byUserEmail = new Map();
for (const u of users ?? []) {
  if (u.email) byUserEmail.set(String(u.email).trim().toLowerCase(), u);
}
console.log(
  `Kont w tabeli users: ${byUserEmail.size}. E-maile sesji: ${[...byEmail.keys()].join(", ")}`
);

const rows = [];
let missingUser = 0;

for (const [email, s] of byEmail) {
  const user = byUserEmail.get(email);
  if (!user) {
    missingUser++;
    console.log(`  brak konta w users dla: ${email}`);
    continue;
  }

  const next = {
    price: s.amount,
    price_original: s.metaOriginal > 0 ? s.metaOriginal : courseOriginal,
    price_list: s.metaList > 0 ? s.metaList : s.amount,
    coupon_code: s.coupon,
  };

  const patch = {};
  if (user.price !== next.price) patch.price = next.price;
  if (user.price_original !== next.price_original) {
    patch.price_original = next.price_original;
  }
  if (user.price_list !== next.price_list) patch.price_list = next.price_list;
  if ((user.coupon_code || null) !== next.coupon_code) {
    patch.coupon_code = next.coupon_code;
  }

  if (Object.keys(patch).length > 0) {
    rows.push({
      id: user.id,
      email,
      status: user.status,
      sessionId: s.sessionId,
      patch,
    });
  }
}

console.log(`Do aktualizacji: ${rows.length} kont (bez konta w users: ${missingUser}).`);
for (const r of rows) {
  console.log(
    `#${r.id} ${r.email} [${r.status}] <- sesja ${r.sessionId}: ${JSON.stringify(r.patch)}`
  );
}

if (!apply) {
  console.log("\nDRY-RUN – nic nie zapisano. Uruchom z --apply, aby zapisać.");
  process.exit(0);
}

let ok = 0;
let failed = 0;
for (const r of rows) {
  const { error } = await supabase
    .from("users")
    .update(r.patch)
    .eq("id", r.id);
  if (error) {
    failed++;
    console.error(`[backfill] BŁĄD #${r.id} ${r.email}:`, error.message);
  } else {
    ok++;
  }
}
console.log(`\nZapisano: ${ok}, błędy: ${failed}.`);
process.exit(failed > 0 ? 1 : 0);
