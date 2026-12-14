// src/app/lib/courseOrders.ts
// Zamówienia kursu (produkt cyfrowy) + migawka atrybucji.
// Tabela: public.course_orders (docs/supabase-course-orders.sql).
//
// Zasady idempotencji:
//  - id zamówienia jest generowane przed utworzeniem sesji Stripe i trafia
//    do client_reference_id oraz metadata,
//  - webhook aktualizuje istniejący wiersz po id / stripe_session_id,
//  - ponowienie zdarzenia nie tworzy drugiego wiersza ani nie zmienia paid_at.
import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { supabaseAdmin } from "./supabaseAdmin";
import { getPricing } from "./pricing";
import {
  classifySnapshot,
  isSourceClass,
  type AttributionSnapshot,
  type SourceClass,
} from "./attribution";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function positiveInt(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function nonNegativeInt(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

function cleanString(value: unknown, max = 250): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  return v ? v.slice(0, max) : null;
}

function attributionColumns(
  prefix: "first" | "last",
  snapshot: AttributionSnapshot | null
) {
  return {
    [`${prefix}_utm_source`]: snapshot?.utm_source ?? null,
    [`${prefix}_utm_medium`]: snapshot?.utm_medium ?? null,
    [`${prefix}_utm_campaign`]: snapshot?.utm_campaign ?? null,
    [`${prefix}_utm_content`]: snapshot?.utm_content ?? null,
    [`${prefix}_utm_term`]: snapshot?.utm_term ?? null,
    [`${prefix}_gclid`]: snapshot?.gclid ?? null,
    [`${prefix}_gbraid`]: snapshot?.gbraid ?? null,
    [`${prefix}_wbraid`]: snapshot?.wbraid ?? null,
    [`${prefix}_fbclid`]: snapshot?.fbclid ?? null,
    [`${prefix}_touch_at`]: snapshot?.captured_at ?? null,
    [`${prefix}_landing_path`]: snapshot?.landing_path ?? null,
    [`${prefix}_referrer`]: snapshot?.referrer ?? null,
  };
}

export type CreatePendingCourseOrderParams = {
  email: string;
  userId?: number | null;
  priceOriginal: number;
  priceBeforeCoupon: number;
  couponCode: string | null;
  couponDiscount: number;
  first: AttributionSnapshot | null;
  last: AttributionSnapshot | null;
  sourceClass: SourceClass;
  marketingConsent: boolean;
};

/** Tworzy wiersz zamówienia w statusie pending i zwraca jego id. */
export async function createPendingCourseOrder(
  params: CreatePendingCourseOrderParams
): Promise<string> {
  const id = randomUUID();
  try {
    const { error } = await supabaseAdmin.from("course_orders").insert({
      id,
      status: "pending",
      email: params.email,
      user_id: params.userId ?? null,
      currency: "pln",
      price_original: params.priceOriginal,
      price_before_coupon: params.priceBeforeCoupon,
      coupon_code: params.couponCode,
      coupon_discount: params.couponDiscount,
      source_class: params.sourceClass,
      marketing_consent: params.marketingConsent,
      ...attributionColumns("first", params.first),
      ...attributionColumns("last", params.last),
    });
    if (error) {
      console.error("[courseOrders] insert pending error:", error.message);
    }
  } catch (e) {
    console.error("[courseOrders] insert pending unexpected:", e);
  }
  return id;
}

/** Po utworzeniu sesji Stripe dopisuje jej id do wiersza zamówienia. */
export async function updateCourseOrderSession(
  orderId: string,
  sessionId: string
): Promise<void> {
  try {
    const { error } = await supabaseAdmin
      .from("course_orders")
      .update({
        stripe_session_id: sessionId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);
    if (error) {
      console.error("[courseOrders] session id update error:", error.message);
    }
  } catch (e) {
    console.error("[courseOrders] session id update unexpected:", e);
  }
}

async function findCourseOrder(
  orderId: string | null,
  sessionId: string
): Promise<Record<string, any> | null> {
  try {
    if (orderId) {
      const { data, error } = await supabaseAdmin
        .from("course_orders")
        .select("*")
        .eq("id", orderId)
        .maybeSingle();
      if (!error && data) return data as Record<string, any>;
      if (error) {
        console.warn("[courseOrders] read by id error:", error.message);
      }
    }
  } catch (e) {
    console.warn("[courseOrders] read by id unexpected:", e);
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("course_orders")
      .select("*")
      .eq("stripe_session_id", sessionId)
      .maybeSingle();
    if (!error && data) return data as Record<string, any>;
    if (error) {
      console.warn("[courseOrders] read by session error:", error.message);
    }
  } catch (e) {
    console.warn("[courseOrders] read by session unexpected:", e);
  }
  return null;
}

function snapshotFromMetadata(
  meta: Record<string, string | undefined>,
  prefix: "first" | "last"
): AttributionSnapshot | null {
  const utm_source =
    cleanString(prefix === "first" ? meta.first_utm_source : meta.utm_source) ??
    null;
  const utm_medium =
    cleanString(prefix === "first" ? meta.first_utm_medium : meta.utm_medium) ??
    null;
  const utm_campaign =
    cleanString(
      prefix === "first" ? meta.first_utm_campaign : meta.utm_campaign
    ) ?? null;
  const utm_content =
    cleanString(
      prefix === "first" ? meta.first_utm_content : meta.utm_content
    ) ?? null;
  const utm_term =
    cleanString(prefix === "first" ? meta.first_utm_term : meta.utm_term) ??
    null;

  if (!utm_source && !utm_medium && !utm_campaign && !utm_content && !utm_term) {
    return null;
  }

  const touchAt =
    cleanString(
      prefix === "first" ? meta.first_touch_at : meta.last_touch_at,
      100
    ) || new Date().toISOString();

  return {
    utm_source,
    utm_medium,
    utm_campaign,
    utm_content,
    utm_term,
    gclid: null,
    gbraid: null,
    wbraid: null,
    fbclid: null,
    landing_path: null,
    referrer: null,
    captured_at: new Date(touchAt).toISOString(),
  };
}

export type FulfillCourseOrderResult = {
  orderId: string | null;
  email: string;
  amount: number | null;
  orderSaved: boolean;
  alreadyPaid: boolean;
};

/**
 * Idempotentne potwierdzenie zakupu kursu na podstawie ZWERYFIKOWANEJ sesji
 * Stripe (wywoływane wyłącznie z webhooka po sprawdzeniu payment_status).
 */
export async function fulfillCourseOrder(
  session: Stripe.Checkout.Session
): Promise<FulfillCourseOrderResult> {
  const meta = (session.metadata || {}) as Record<string, string | undefined>;
  const email = (
    meta.user_email ||
    session.customer_details?.email ||
    ""
  )
    .trim()
    .toLowerCase();

  const paidAmount = positiveInt(session.amount_total);
  const metaOriginal = positiveInt(meta.catalog_original);
  const metaList = positiveInt(meta.price_before_coupon);
  const couponCode = cleanString(meta.coupon_code);
  const couponDiscount = nonNegativeInt(meta.coupon_discount) ?? 0;
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id ?? null;
  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id ?? null;
  const now = new Date().toISOString();

  const metaOrderId =
    typeof meta.order_id === "string" && UUID_RE.test(meta.order_id)
      ? meta.order_id
      : null;
  const existing = await findCourseOrder(metaOrderId, session.id);
  const alreadyPaid = existing?.status === "paid";
  const orderId = existing?.id || metaOrderId || randomUUID();

  let priceOriginal: number | null =
    metaOriginal ?? positiveInt(existing?.price_original) ?? null;
  if (priceOriginal === null && paidAmount !== null) {
    try {
      priceOriginal = (await getPricing()).courseOriginal;
    } catch {
      priceOriginal = null;
    }
  }
  const priceList =
    metaList ?? positiveInt(existing?.price_before_coupon) ?? paidAmount;

  // 1) Zamówienie: update albo awaryjny insert (gdy zapis na wejściu się nie udał).
  let orderSaved = false;
  const update: Record<string, unknown> = {
    status: "paid",
    stripe_session_id: session.id,
    stripe_payment_intent: paymentIntentId,
    stripe_customer_id: customerId,
    currency: session.currency || existing?.currency || "pln",
    amount_total: paidAmount ?? existing?.amount_total ?? null,
    amount_subtotal:
      nonNegativeInt(session.amount_subtotal) ?? existing?.amount_subtotal ?? null,
    updated_at: now,
    ...(existing?.paid_at ? {} : { paid_at: now }),
  };
  if (email) update.email = email;
  if (priceOriginal !== null) update.price_original = priceOriginal;
  if (priceList !== null) update.price_before_coupon = priceList;
  if (couponCode) update.coupon_code = couponCode;
  if (couponDiscount > 0) update.coupon_discount = couponDiscount;

  try {
    if (existing) {
      const { error } = await supabaseAdmin
        .from("course_orders")
        .update(update)
        .eq("id", existing.id);
      if (error) {
        console.error("[courseOrders] fulfill update error:", error.message);
      } else {
        orderSaved = true;
      }
    } else {
      const lastSnap = snapshotFromMetadata(meta, "last");
      const firstSnap = snapshotFromMetadata(meta, "first");
      const sourceClass: SourceClass = isSourceClass(meta.source_class)
        ? meta.source_class
        : lastSnap || firstSnap
        ? classifySnapshot(lastSnap || firstSnap!)
        : "unknown";

      const row = {
        id: orderId,
        created_at: now,
        ...update,
        paid_at: now,
        email,
        price_original: priceOriginal,
        price_before_coupon: priceList,
        coupon_code: couponCode,
        coupon_discount: couponDiscount,
        source_class: sourceClass,
        marketing_consent: Boolean(lastSnap || firstSnap),
        ...attributionColumns("last", lastSnap),
        ...attributionColumns("first", firstSnap),
      };
      const { error } = await supabaseAdmin.from("course_orders").insert(row);
      if (error) {
        console.error("[courseOrders] fulfill insert error:", error.message);
        if ((error as any).code === "23505") {
          const { error: retryError } = await supabaseAdmin
            .from("course_orders")
            .update(update)
            .eq("stripe_session_id", session.id);
          if (!retryError) orderSaved = true;
        }
      } else {
        orderSaved = true;
      }
    }
  } catch (e) {
    console.error("[courseOrders] fulfill unexpected:", e);
  }

  // 2) Konto użytkownika (kompatybilność z panelem i dostępem do kursu).
  if (email) {
    try {
      const userUpdate: Record<string, unknown> = { status: "paid" };
      if (paidAmount !== null) userUpdate.price = paidAmount;
      if (priceOriginal !== null) userUpdate.price_original = priceOriginal;
      if (priceList !== null) userUpdate.price_list = priceList;
      userUpdate.coupon_code = couponCode;

      const { error } = await supabaseAdmin
        .from("users")
        .update(userUpdate)
        .eq("email", email);
      if (error) {
        console.error("[courseOrders] users update error:", error);
      }
    } catch (e) {
      console.error("[courseOrders] users update unexpected:", e);
    }
  }

  return {
    orderId: orderSaved ? orderId : existing?.id || metaOrderId || null,
    email,
    amount: paidAmount,
    orderSaved,
    alreadyPaid,
  };
}

/** Odczyt statusu zamówienia (dla /api/confirm – bez zapisu). */
export async function getCourseOrderStatus(params: {
  sessionId: string;
  orderId?: string | null;
}): Promise<{ status: string | null; orderId: string | null }> {
  const orderId =
    params.orderId && UUID_RE.test(params.orderId) ? params.orderId : null;
  const existing = await findCourseOrder(orderId, params.sessionId);
  return {
    status: existing?.status ?? null,
    orderId: existing?.id ?? null,
  };
}
