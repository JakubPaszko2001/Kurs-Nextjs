// src/app/api/confirm/route.ts
// Weryfikacja płatności po powrocie z Stripe Checkout.
//
// Ta trasa jest tylko do odczytu: NIE nadaje dostępu i nie ustawia
// statusu "paid". Sprawdza jedynie przez API Stripe, że sesja jest opłacona,
// i zwraca status zamówienia, który zapisał zweryfikowany webhook Stripe.
import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { getCourseOrderStatus } from "../../lib/courseOrders";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type ConsentInfo = {
  terms_accepted_at: string | null;
  terms_text: string | null;
  immediate_access_at: string | null;
  immediate_access_text: string | null;
};

export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("session_id");
  if (!sessionId) {
    return NextResponse.json({ error: "Brak session_id" }, { status: 400 });
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    console.error("[confirm] Missing STRIPE_SECRET_KEY");
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  }

  const stripe = new Stripe(stripeKey);

  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status !== "paid") {
      return NextResponse.json(
        {
          ok: false,
          paid: false,
          pending: false,
          status: session.payment_status,
        },
        { status: 200 }
      );
    }

    const email = (
      session.metadata?.user_email ||
      session.customer_details?.email ||
      ""
    )
      .trim()
      .toLowerCase();

    if (!email) {
      return NextResponse.json(
        { ok: false, paid: false, error: "Brak e-maila na sesji" },
        { status: 200 }
      );
    }

    const orderId =
      typeof session.metadata?.order_id === "string"
        ? session.metadata.order_id
        : session.client_reference_id;

    // Status pochodzi z wiersza zapisanego przez webhook.
    const orderStatus = await getCourseOrderStatus({
      sessionId: session.id,
      orderId,
    });

    // Zgodność wstecz: starsze płatności nie mają wiersza course_orders,
    // ale webhook mógł już oznaczyć konto jako paid.
    let userStatus: string | null = null;
    try {
      const { data } = await supabaseAdmin
        .from("users")
        .select("status")
        .eq("email", email)
        .maybeSingle();
      userStatus = data?.status ?? null;
    } catch (e) {
      console.warn("[confirm] users read failed:", e);
    }

    const paid =
      orderStatus.status === "paid" ||
      (!orderStatus.status && userStatus === "paid");

    if (!paid) {
      // Płatność potwierdzona w Stripe, ale webhook jeszcze nie zapisał
      // zamówienia – strona sukcesu ponowi zapytanie.
      return NextResponse.json(
        {
          ok: false,
          paid: false,
          pending: true,
          status: session.payment_status,
          email,
          orderStatus: orderStatus.status,
        },
        { status: 200 }
      );
    }

    // Potwierdzenie zapisanych zgód (tylko odczyt).
    const { data: consentRow } = await supabaseAdmin
      .from("order_consents")
      .select(
        "terms_accepted_at, terms_text, immediate_access_at, immediate_access_text"
      )
      .eq("stripe_session_id", session.id)
      .maybeSingle();

    return NextResponse.json({
      ok: true,
      paid: true,
      pending: false,
      email,
      consent: (consentRow as ConsentInfo | null) ?? null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Stripe error";
    console.error("[confirm] error:", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
