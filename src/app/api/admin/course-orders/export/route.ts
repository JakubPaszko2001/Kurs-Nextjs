// src/app/api/admin/course-orders/export/route.ts
// Eksport zamówień kursu (z atrybucją źródła) do CSV (UTF-8 z BOM).
import { NextResponse } from "next/server";
import { isAdmin } from "../../../../lib/adminAuth";
import { supabaseAdmin } from "../../../../lib/supabaseAdmin";
import { SOURCE_LABELS, type SourceClass } from "../../../../lib/attribution";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let s = typeof value === "string" ? value : String(value);
  // Ochrona przed interpretacją jako formuła w Excelu.
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  if (/[",\r\n;]/.test(s)) {
    s = '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

const HEADERS = [
  "order_id",
  "created_at",
  "status",
  "email",
  "amount_total_grosze",
  "currency",
  "paid_at",
  "stripe_session_id",
  "stripe_payment_intent",
  "source_class",
  "source_label",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "gclid",
  "gbraid",
  "wbraid",
  "fbclid",
  "first_utm_source",
  "first_utm_medium",
  "first_utm_campaign",
  "first_utm_content",
  "first_utm_term",
  "first_touch_at",
  "last_utm_source",
  "last_utm_medium",
  "last_utm_campaign",
  "last_utm_content",
  "last_utm_term",
  "last_touch_at",
  "coupon_code",
  "price_original",
  "price_before_coupon",
  "marketing_consent",
];

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const pageSize = 1000;
    const rows: Record<string, any>[] = [];
    for (let from = 0; from < 20000; from += pageSize) {
      const { data, error } = await supabaseAdmin
        .from("course_orders")
        .select("*")
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1);
      if (error) {
        console.error("[admin/course-orders/export] read error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      const chunk = data ?? [];
      rows.push(...chunk);
      if (chunk.length < pageSize) break;
    }

    const lines: string[] = [HEADERS.join(",")];
    for (const o of rows) {
      const lastSource = o.last_utm_source ?? o.first_utm_source ?? null;
      const lastMedium = o.last_utm_medium ?? o.first_utm_medium ?? null;
      const lastCampaign = o.last_utm_campaign ?? o.first_utm_campaign ?? null;
      const lastContent = o.last_utm_content ?? o.first_utm_content ?? null;
      const lastTerm = o.last_utm_term ?? o.first_utm_term ?? null;
      const lastGclid = o.last_gclid ?? o.first_gclid ?? null;
      const lastGbraid = o.last_gbraid ?? o.first_gbraid ?? null;
      const lastWbraid = o.last_wbraid ?? o.first_wbraid ?? null;
      const lastFbclid = o.last_fbclid ?? o.first_fbclid ?? null;

      lines.push(
        [
          o.id,
          o.created_at,
          o.status,
          o.email,
          o.amount_total,
          o.currency,
          o.paid_at,
          o.stripe_session_id,
          o.stripe_payment_intent,
          o.source_class,
          SOURCE_LABELS[o.source_class as SourceClass] ?? o.source_class,
          lastSource,
          lastMedium,
          lastCampaign,
          lastContent,
          lastTerm,
          lastGclid,
          lastGbraid,
          lastWbraid,
          lastFbclid,
          o.first_utm_source,
          o.first_utm_medium,
          o.first_utm_campaign,
          o.first_utm_content,
          o.first_utm_term,
          o.first_touch_at,
          o.last_utm_source,
          o.last_utm_medium,
          o.last_utm_campaign,
          o.last_utm_content,
          o.last_utm_term,
          o.last_touch_at,
          o.coupon_code,
          o.price_original,
          o.price_before_coupon,
          o.marketing_consent,
        ]
          .map(csvCell)
          .join(",")
      );
    }

    const csv = "\uFEFF" + lines.join("\r\n");
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="course-orders-${date}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[admin/course-orders/export] error:", e);
    return NextResponse.json({ error: "Błąd eksportu." }, { status: 500 });
  }
}
