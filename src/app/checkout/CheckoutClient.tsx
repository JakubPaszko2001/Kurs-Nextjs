"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabaseClient";
import { IMMEDIATE_ACCESS_CONSENT_TEXT } from "../lib/consents";





type Props = { userEmail?: string };

/* --- Ikony SVG --- */
const ArrowLeftIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);

const CheckIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const ShieldCheck = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

const LockIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const UserIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const TagIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z" />
    <path d="M7 7h.01" />
  </svg>
);

const CloudIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M17.5 19a4.5 4.5 0 0 0 0-9 6 6 0 0 0-11.6 1.5A4 4 0 0 0 6 19h11.5Z" />
    <path d="m9 13 3 3 3-3" />
    <path d="M12 16V9" />
  </svg>
);

// Ceny przychodzą z serwera (props) – źródło: panel admina (baza).

const formatPLN = (v: number) =>
  (v / 100).toLocaleString("pl-PL", { style: "currency", currency: "PLN" });

export default function CheckoutClient({ userEmail, pricing: initialPricing, content = {} }: Props & { pricing: { coursePrice: number; courseOriginal: number; coursePromoActive: boolean; coursePromoLabel: string }; content?: Record<string, string> }) {
  const [coupon, setCoupon] = useState("");
  const [processing, setProcessing] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const pricing = initialPricing;
  const c = (key: string, fallback: string) => (content[key] && content[key].trim() ? content[key] : fallback);

  // Walidacja kuponu po stronie serwera (jedno źródło prawdy z /api/checkout)
  type CouponState = { valid: boolean; code?: string; percent?: number; discount: number; finalPrice: number };
  const [couponState, setCouponState] = useState<CouponState>({ valid: false, discount: 0, finalPrice: 0 });

  const ONLINE_PRICE = pricing.coursePrice;
  const ONLINE_ORIGINAL = pricing.coursePromoActive ? pricing.courseOriginal : pricing.coursePrice;

  // Zgody wymagane przed płatnością (druga MUSI być niezaznaczona domyślnie)
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedImmediate, setAcceptedImmediate] = useState(false);

  // Modal auth
  const [showAuth, setShowAuth] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authPass2, setAuthPass2] = useState("");
  const [authMsg, setAuthMsg] = useState("");
  const [authIsError, setAuthIsError] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  const baseDiscountPerItem = ONLINE_ORIGINAL - ONLINE_PRICE;

  // Weryfikuj kupon przy każdej zmianie kodu lub ceny.
  useEffect(() => {
    const code = coupon.trim();
    if (!code) {
      setCouponState({ valid: false, discount: 0, finalPrice: ONLINE_PRICE });
      return;
    }
    let cancel = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/coupons/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, price: ONLINE_PRICE }),
        });
        const d = await res.json().catch(() => ({}));
        if (cancel) return;
        if (d?.valid) {
          setCouponState({
            valid: true,
            code: d.code,
            percent: d.percent,
            discount: d.discount ?? 0,
            finalPrice: d.finalPrice ?? ONLINE_PRICE,
          });
        } else {
          setCouponState({ valid: false, discount: 0, finalPrice: ONLINE_PRICE });
        }
      } catch {
        if (!cancel) setCouponState({ valid: false, discount: 0, finalPrice: ONLINE_PRICE });
      }
    }, 350);
    return () => {
      cancel = true;
      clearTimeout(t);
    };
  }, [coupon, ONLINE_PRICE]);

  const discount = couponState.discount;
  const total = couponState.valid ? couponState.finalPrice : ONLINE_PRICE;
  const baseDiscountPct = ((baseDiscountPerItem / ONLINE_ORIGINAL) * 100).toFixed(1);

  // Tworzenie sesji Stripe + przekierowanie
  async function createCheckoutSession(emailToUse: string) {
    setFormErr(null);

    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version: "online",
        email: emailToUse ?? "",
        qty: 1,
        coupon: coupon.trim(),
        acceptedTerms,
        acceptedImmediate,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data?.error ?? "Nie udało się rozpocząć płatności.");
    }

    const data = await res.json().catch(() => ({}));
    if (!data?.url) throw new Error("Brak URL do płatności z serwera.");

    window.location.href = data.url; // Stripe Checkout
  }

  // Kliknięcie „Przejdź do płatności”
  const handlePay = async () => {
    if (!userEmail) {
      setShowAuth(true);
      return;
    }
    try {
      setProcessing(true);
      await createCheckoutSession(userEmail);
    } catch (e: any) {
      setFormErr(e?.message ?? "Błąd płatności.");
    } finally {
      setProcessing(false);
    }
  };

  // Obsługa logowania/rejestracji w modalu
  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading) return;
    setAuthMsg("");
    setAuthIsError(false);

    try {
      setAuthLoading(true);

      if (mode === "register") {
        if (authPass.length < 6) {
          setAuthIsError(true);
          setAuthMsg("Hasło musi mieć co najmniej 6 znaków.");
          setAuthLoading(false);
          return;
        }
        if (authPass !== authPass2) {
          setAuthIsError(true);
          setAuthMsg("Hasła nie są takie same.");
          setAuthLoading(false);
          return;
        }

        // Rejestracja przez API (hasło hashowane po stronie serwera)
        const regRes = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: authEmail.trim(), password: authPass }),
        });
        if (!regRes.ok) {
          const d = await regRes.json().catch(() => ({}));
          setAuthIsError(true);
          setAuthMsg("Błąd rejestracji: " + (d?.error ?? regRes.statusText));
          setAuthLoading(false);
          return;
        }
        setMode("login");
        setAuthIsError(false);
        setAuthMsg("Rejestracja zakończona! Zaloguj się teraz.");
        setAuthPass("");
        setAuthPass2("");
        setAuthLoading(false);
        return;
      }

      // LOGIN → /api/login (ustawia cookie sesji)
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail.trim(), password: authPass }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setAuthIsError(true);
        setAuthMsg("Błąd logowania: " + (data?.error ?? res.statusText));
        setAuthLoading(false);
        return;
      }

      // zalogowano — zamknij modal i od razu odpal Stripe z tym e-mailem
      setShowAuth(false);
      setAuthLoading(false);
      setProcessing(true);
      await createCheckoutSession(authEmail.trim());
    } catch (err: any) {
      setAuthIsError(true);
      setAuthMsg(err?.message ?? "Wystąpił nieoczekiwany błąd.");
      setAuthLoading(false);
      setProcessing(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-slate-950 text-slate-100 font-sans overflow-hidden">
      {/* Tło - Ambient Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-tr from-rose-600/15 via-purple-600/10 to-indigo-600/10 blur-[170px] pointer-events-none rounded-full" />

      {/* Górny pasek powrotu / nawigacji */}
      <header className="border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Wróć do strony głównej</span>
          </Link>

          {userEmail ? (
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-full">
              <UserIcon className="w-3.5 h-3.5 text-rose-400" />
              <span>{userEmail}</span>
            </div>
          ) : (
            <div className="text-xs font-medium text-slate-500">
              Kupujesz jako gość
            </div>
          )}
        </div>
      </header>

      {/* Główny układ */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 md:py-12 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
          {/* Lewa strona: Podgląd i informacje o produkcie */}
          <div className="lg:col-span-3 space-y-6">
            {/* Główny kontener podglądu */}
            <div className="relative overflow-hidden rounded-3xl border border-rose-500/20 bg-slate-900/60 p-8 text-center backdrop-blur-xl shadow-xl flex flex-col items-center justify-center min-h-[280px]">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-rose-500/10 blur-3xl pointer-events-none rounded-full" />

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold uppercase tracking-wider mb-4">
                <CloudIcon className="w-4 h-4" />
                Dostęp online
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight max-w-md">
                Plan odzyskania bliskości – pełen dostęp online
              </h1>

              <p className="mt-2 text-slate-400 text-sm max-w-sm">
                Natychmiastowy dostęp po opłaceniu. Dostęp na urządzenia mobilne i
                komputery. Jedna licencja – dostęp prywatny.
              </p>
            </div>

            {/* Opis zawartości */}
            <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-6 sm:p-8 backdrop-blur-sm space-y-4">
              <h2 className="text-lg font-extrabold text-white">Co zawiera pakiet?</h2>
              <ul className="space-y-3 text-sm text-slate-300">
                {[
                  "Pełen dostęp do przewodnika oraz materiałów bonusowych",
                  "Plan krok po kroku z konkretnymi scenariuszami działań",
                  "Natychmiastowy dostęp na urządzenia mobilne i komputery",
                  "Darmowe aktualizacje w przyszłości bez dodatkowych opłat",
                ].map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <div className="p-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 shrink-0 mt-0.5">
                      <CheckIcon className="w-3.5 h-3.5" />
                    </div>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Prawa strona: Panel zamówienia */}
          <div className="lg:col-span-2">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-rose-500/30 via-pink-500/20 to-purple-600/30 rounded-[32px] blur-xl opacity-50" />

              <div className="relative rounded-3xl border border-rose-500/30 bg-slate-900/90 backdrop-blur-2xl p-6 sm:p-8 shadow-2xl space-y-6">
                <div>
                  <h2 className="text-xl font-extrabold text-white">Podsumowanie zamówienia</h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Wersja online • Jednorazowa opłata • 1 licencja
                  </p>
                </div>

                {/* Sekcja Ceny */}
                <div className="bg-slate-950/60 border border-slate-800 p-4 rounded-2xl flex items-center justify-between">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black text-white">{formatPLN(ONLINE_PRICE)}</span>
                      <span className="text-sm line-through text-slate-500">{formatPLN(ONLINE_ORIGINAL)}</span>
                    </div>
                    <span className="text-xs text-emerald-400 font-semibold block mt-0.5">
                      Oszczędzasz {formatPLN(baseDiscountPerItem)}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 text-xs font-black rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
                    −{baseDiscountPct}%
                  </span>
                </div>

                {/* Licencja */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Licencja
                  </label>
                  <div className="rounded-2xl bg-slate-950 border border-slate-800 px-4 py-3 text-sm text-slate-300">
                    <span className="font-bold text-white">1 licencja</span> – prywatny dostęp do materiału
                  </div>
                </div>

                {/* Kupon */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Kupon rabatowy
                  </label>
                  <div className="relative">
                    <input
                      value={coupon}
                      onChange={(e) => setCoupon(e.target.value)}
                      placeholder="Kod rabatowy (np. KODRABATOWY)"
                      className="w-full rounded-2xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 px-4 py-3 text-sm focus:outline-none focus:border-rose-500/60 transition-all pr-10"
                    />
                    <TagIcon className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                  {coupon.trim() && (
                    <p className="mt-1.5 text-xs font-medium">
                      {couponState.valid ? (
                        <span className="text-emerald-400">
                          Kupon aktywny: {couponState.code} (-{couponState.percent}%)
                        </span>
                      ) : (
                        <span className="text-rose-400">Kupon nieprawidłowy lub wygasł.</span>
                      )}
                    </p>
                  )}
                </div>

                {/* Podsumowanie kwot */}
                <div className="border-t border-slate-800/80 pt-4 space-y-2.5 text-xs sm:text-sm text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Cena katalogowa</span>
                    <span className="text-slate-400">{formatPLN(ONLINE_ORIGINAL)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Przecena</span>
                    <span className="text-rose-400">− {formatPLN(baseDiscountPerItem)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Cena po przecenie</span>
                    <span className="text-white font-medium">{formatPLN(ONLINE_PRICE)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Rabat kuponowy</span>
                    <span className={discount ? "text-rose-400 font-bold" : "text-slate-500"}>
                      − {formatPLN(discount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base sm:text-lg font-black text-white pt-3 border-t border-slate-800">
                    <span>Do zapłaty</span>
                    <span className="text-rose-400">{formatPLN(total)}</span>
                  </div>
                </div>

                {formErr && (
                  <div className="p-3 rounded-xl border bg-rose-500/10 border-rose-500/30 text-rose-300 text-xs font-semibold text-center">
                    {formErr}
                  </div>
                )}

                {/* Zgody wymagane przed płatnością */}
                <div className="space-y-3 text-xs text-slate-300">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 shrink-0 accent-rose-500"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                    />
                    <span className="leading-relaxed">
                      Akceptuję{" "}
                      <Link href="/regulamin" target="_blank" className="text-rose-400 hover:text-rose-300 underline underline-offset-2 font-semibold">
                        Regulamin
                      </Link>{" "}
                      oraz{" "}
                      <Link href="/polityka-prywatnosci" target="_blank" className="text-rose-400 hover:text-rose-300 underline underline-offset-2 font-semibold">
                        Politykę prywatności
                      </Link>{" "}
                      i przyjmuję je do wiadomości.
                    </span>
                  </label>

                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 shrink-0 accent-rose-500"
                      checked={acceptedImmediate}
                      onChange={(e) => setAcceptedImmediate(e.target.checked)}
                    />
                    <span className="leading-relaxed">
                      {IMMEDIATE_ACCESS_CONSENT_TEXT}
                    </span>
                  </label>
                </div>

                {/* Przycisk Płatności */}
                <button
                  disabled={processing || !acceptedTerms || !acceptedImmediate}
                  onClick={handlePay}
                  className="w-full rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 hover:from-rose-400 hover:to-pink-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold py-4 text-base shadow-xl shadow-rose-500/25 transition-all duration-300 hover:scale-[1.01] active:scale-[0.99]"
                >
                  {processing ? "Przetwarzanie..." : "Przejdź do bezpiecznej płatności"}
                </button>

                {/* Gwarancja i bezpieczeństwo */}
                <div className="pt-2 border-t border-slate-800/80 space-y-3 text-xs font-medium">
                  <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>{c("warranty_title", "14 dni na sprawdzenie całego planu")}</span>
                    </div>
                    <p className="text-slate-400 leading-relaxed">
                      {(() => {
                        const email = c("warranty_email", "cozrobic@viholding.pl");
                        const raw = c(
                          "warranty_text",
                          "Przeczytaj cały poradnik. Jeśli w ciągu 14 dni uznasz, że nie dostałeś konkretnego planu działania, napisz na {email}. Zwrócimy pełną kwotę zapłaconą za dostęp online do poradnika i zamkniemy dostęp, zgodnie z zasadami gwarancji."
                        );
                        const parts = raw.split("{email}");
                        return parts.map((part, i) => (
                          <span key={i}>
                            {part}
                            {i < parts.length - 1 && (
                              <a
                                href={`mailto:${email}`}
                                className="text-emerald-300 hover:text-emerald-200 underline underline-offset-2 font-semibold"
                              >
                                {email}
                              </a>
                            )}
                          </span>
                        ));
                      })()}
                    </p>
                    <a
                      href="/regulamin"
                      className="inline-block text-[11px] text-emerald-300/80 hover:text-emerald-200 underline underline-offset-2"
                    >
                      {c("warranty_link_text", "Zasady gwarancji (regulamin §8a)")}
                    </a>
                  </div>

                  <div className="flex items-center gap-2 text-slate-400">
                    <LockIcon className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Szyfrowane połączenie SSL (Stripe Checkout)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* MODAL AUTH */}
      {showAuth && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
          onClick={() => {
            if (!authLoading) setShowAuth(false);
          }}
        >
          <div
            className="relative w-full max-w-md rounded-3xl border border-rose-500/30 bg-slate-900/90 backdrop-blur-2xl p-6 sm:p-8 shadow-2xl shadow-rose-950/50"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h2 className="text-xl font-black text-white">
                {mode === "login" ? "Zaloguj się" : "Załóż konto"}
              </h2>
              <button
                className="w-8 h-8 rounded-full bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                onClick={() => {
                  if (!authLoading) setShowAuth(false);
                }}
                aria-label="Zamknij"
              >
                ✕
              </button>
            </div>

            <p className="mt-4 text-xs text-slate-400">
              Aby kupić dostęp online, załóż konto lub zaloguj się. Po opłaceniu
              od razu otrzymasz dostęp do materiału.
            </p>

            {/* Przełącznik tabów */}
            <div className="grid grid-cols-2 p-1 bg-slate-950 border border-slate-800 rounded-2xl my-5">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setAuthMsg("");
                }}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  mode === "login"
                    ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Logowanie
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setAuthMsg("");
                }}
                className={`py-2 text-xs font-bold rounded-xl transition-all ${
                  mode === "register"
                    ? "bg-rose-500 text-white shadow-md shadow-rose-500/20"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Rejestracja
              </button>
            </div>

            <form className="space-y-4" onSubmit={submitAuth}>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 ml-1">
                  Adres e-mail
                </label>
                <input
                  type="email"
                  placeholder="twoj.email@domena.pl"
                  className="w-full rounded-2xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 px-4 py-3 text-sm focus:outline-none focus:border-rose-500/60 transition-all"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 ml-1">
                  Hasło
                </label>
                <input
                  type="password"
                  placeholder="••••••••"
                  className="w-full rounded-2xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 px-4 py-3 text-sm focus:outline-none focus:border-rose-500/60 transition-all"
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                  required
                />
              </div>

              {mode === "register" && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 ml-1">
                    Powtórz hasło
                  </label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    className="w-full rounded-2xl bg-slate-950 border border-slate-800 text-white placeholder-slate-500 px-4 py-3 text-sm focus:outline-none focus:border-rose-500/60 transition-all"
                    value={authPass2}
                    onChange={(e) => setAuthPass2(e.target.value)}
                    required
                  />
                </div>
              )}

              {authMsg && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold text-center ${
                    authIsError
                      ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  }`}
                >
                  {authMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 hover:from-rose-400 hover:to-pink-500 disabled:opacity-60 text-white font-extrabold py-3.5 text-base shadow-lg shadow-rose-500/25 transition-all mt-2"
              >
                {authLoading
                  ? "Przetwarzanie..."
                  : mode === "login"
                  ? "Zaloguj i zapłać"
                  : "Zarejestruj się i zaloguj"}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-400 font-medium">
              {mode === "login" ? (
                <>
                  Nie masz jeszcze konta?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setAuthMsg("");
                    }}
                    className="text-rose-400 hover:text-rose-300 font-bold underline underline-offset-2 ml-0.5"
                  >
                    Zarejestruj się
                  </button>
                </>
              ) : (
                <>
                  Masz już konto?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setAuthMsg("");
                    }}
                    className="text-rose-400 hover:text-rose-300 font-bold underline underline-offset-2 ml-0.5"
                  >
                    Zaloguj się
                  </button>
                </>
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
