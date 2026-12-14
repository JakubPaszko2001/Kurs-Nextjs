"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  getConsentClient,
  setConsentClient,
} from "../lib/attribution";

type ConsentState = "loading" | "none" | "accepted" | "rejected";

export default function ConsentBanner() {
  const [state, setState] = useState<ConsentState>("loading");

  useEffect(() => {
    setState(getConsentClient() ?? "none");
  }, []);

  if (state !== "none") return null;

  const decide = (accepted: boolean) => {
    setConsentClient(accepted);
    setState(accepted ? "accepted" : "rejected");
    window.dispatchEvent(new Event("dsh-consent-change"));
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Ustawienia plików cookies"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-slate-800 bg-slate-950/95 backdrop-blur px-4 py-4 shadow-2xl"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Używamy niezbędnych plików cookies do działania serwisu i logowania.
          Za Twoją zgodą zapisujemy również źródło wejścia (UTM, identyfikatory
          kliknięć) oraz korzystamy z narzędzi analitycznych (Google Tag Manager,
          Microsoft Clarity). Szczegóły w{" "}
          <Link
            href="/polityka-prywatnosci"
            className="text-rose-400 hover:text-rose-300 font-semibold"
          >
            Polityce prywatności
          </Link>
          .
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => decide(false)}
            className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-900 text-slate-300 text-xs font-bold hover:bg-slate-800"
          >
            Tylko niezbędne
          </button>
          <button
            type="button"
            onClick={() => decide(true)}
            className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold"
          >
            Akceptuję
          </button>
        </div>
      </div>
    </div>
  );
}
