// src/app/lib/attribution.ts
// Wspólny (klient + serwer) moduł atrybucji marketingowej.
//
// Zasady:
//  - Przechowujemy wyłącznie parametry UTM / identyfikatory kliknięć i adres
//    wejścia (nie zapisujemy treści zapytań ani innych danych osobowych).
//  - Atrybucja działa tylko po zgodzie marketingowej (cookie `cookie_consent`).
//  - First touch ustawiamy raz (pierwsze rozpoznane źródło), last touch
//    aktualizujemy tylko gdy wejście ma oznaczenia. Powrót bez oznaczeń nic
//    nie kasuje. Wszystkie cookies wygasają po 30 dniach.
//  - Klasyfikacja nie zgaduje: sam fbclid/gclid bez UTM = "nieustalone".

export const ATTRIBUTION_FIRST_COOKIE = "attr_first";
export const ATTRIBUTION_LAST_COOKIE = "attr_last";
export const ATTRIBUTION_ORIGIN_COOKIE = "attr_origin";
export const CONSENT_COOKIE = "cookie_consent";

export const ATTRIBUTION_TTL_DAYS = 30;
export const CONSENT_TTL_DAYS = 365;

export type SourceClass =
  | "facebook_paid"
  | "google_paid"
  | "organic"
  | "other"
  | "direct"
  | "unknown";

export const SOURCE_LABELS: Record<SourceClass, string> = {
  facebook_paid: "Facebook płatny",
  google_paid: "Google płatny",
  organic: "Organiczne (UTM)",
  other: "Inne",
  direct: "Bezpośrednie",
  unknown: "Nieustalone",
};

export type AttributionSnapshot = {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  gclid: string | null;
  gbraid: string | null;
  wbraid: string | null;
  fbclid: string | null;
  landing_path: string | null;
  referrer: string | null;
  captured_at: string;
};

const MAX_VALUE_LEN = 250;
const MAX_PATH_LEN = 300;
const MAX_REFERRER_LEN = 500;

function clean(value: unknown, max = MAX_VALUE_LEN): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v) return null;
  return v.slice(0, max);
}

function norm(value: string | null | undefined): string {
  return (value || "").trim().toLowerCase();
}

/** Buduje migawkę atrybucji z aktualnego adresu URL. */
export function extractSnapshot(
  search: string,
  pathname: string,
  referrer: string,
  now: Date = new Date()
): AttributionSnapshot {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search
  );
  const ref = clean(referrer, MAX_REFERRER_LEN);
  return {
    utm_source: clean(params.get("utm_source")),
    utm_medium: clean(params.get("utm_medium")),
    utm_campaign: clean(params.get("utm_campaign")),
    utm_content: clean(params.get("utm_content")),
    utm_term: clean(params.get("utm_term")),
    gclid: clean(params.get("gclid")),
    gbraid: clean(params.get("gbraid")),
    wbraid: clean(params.get("wbraid")),
    fbclid: clean(params.get("fbclid")),
    landing_path: clean(pathname, MAX_PATH_LEN),
    referrer: ref,
    captured_at: now.toISOString(),
  };
}

export function hasUtm(snapshot: AttributionSnapshot | null | undefined): boolean {
  if (!snapshot) return false;
  return Boolean(
    snapshot.utm_source ||
      snapshot.utm_medium ||
      snapshot.utm_campaign ||
      snapshot.utm_content ||
      snapshot.utm_term
  );
}

export function hasClickId(
  snapshot: AttributionSnapshot | null | undefined
): boolean {
  if (!snapshot) return false;
  return Boolean(
    snapshot.gclid ||
      snapshot.gbraid ||
      snapshot.wbraid ||
      snapshot.fbclid
  );
}

export function hasIdentifiers(
  snapshot: AttributionSnapshot | null | undefined
): boolean {
  return hasUtm(snapshot) || hasClickId(snapshot);
}

// --- Kodowanie cookie (base64url, bezpieczne dla cookie i Node/browser) -----

function b64urlEncode(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64urlDecode(input: string): string {
  const padded =
    input.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSnapshot(snapshot: AttributionSnapshot): string {
  return b64urlEncode(JSON.stringify(snapshot));
}

/** Parsuje cookie atrybucji i odrzuca wpisy starsze niż 30 dni. */
export function parseSnapshotCookie(
  raw: string | null | undefined,
  now: Date = new Date()
): AttributionSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(b64urlDecode(raw)) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return null;

    const capturedAt =
      typeof parsed.captured_at === "string" ? parsed.captured_at : "";
    const capturedMs = Date.parse(capturedAt);
    if (!Number.isFinite(capturedMs)) return null;

    const ageMs = now.getTime() - capturedMs;
    if (ageMs > ATTRIBUTION_TTL_DAYS * 24 * 60 * 60 * 1000) return null;
    if (ageMs < -24 * 60 * 60 * 1000) return null;

    return {
      utm_source: clean(parsed.utm_source),
      utm_medium: clean(parsed.utm_medium),
      utm_campaign: clean(parsed.utm_campaign),
      utm_content: clean(parsed.utm_content),
      utm_term: clean(parsed.utm_term),
      gclid: clean(parsed.gclid),
      gbraid: clean(parsed.gbraid),
      wbraid: clean(parsed.wbraid),
      fbclid: clean(parsed.fbclid),
      landing_path: clean(parsed.landing_path, MAX_PATH_LEN),
      referrer: clean(parsed.referrer, MAX_REFERRER_LEN),
      captured_at: new Date(capturedMs).toISOString(),
    };
  } catch {
    return null;
  }
}

// --- Klasyfikacja źródeł ---------------------------------------------------

const ORGANIC_MEDIUMS = new Set([
  "organic",
  "organic_social",
  "social_organic",
  "social",
  "reels",
  "reel",
  "stories",
  "story",
  "post",
  "posts",
  "bio",
  "profile",
  "video",
]);

export function classifySnapshot(snapshot: AttributionSnapshot): SourceClass {
  const source = norm(snapshot.utm_source);
  const medium = norm(snapshot.utm_medium);

  // Facebook płatny: facebook/meta + paid_social
  if (
    (source === "facebook" || source === "meta") &&
    medium === "paid_social"
  ) {
    return "facebook_paid";
  }

  // Google płatny: google + cpc
  if (source === "google" && medium === "cpc") {
    return "google_paid";
  }

  // Organiczne posty/rolki – wyłącznie na podstawie jawnego UTM medium.
  if (medium && ORGANIC_MEDIUMS.has(medium)) {
    return "organic";
  }

  // Niepełne lub niespójne dane - nie zgadujemy typu kampanii.
  if (hasUtm(snapshot)) {
    if (
      source === "facebook" ||
      source === "meta" ||
      source === "google" ||
      !source ||
      !medium
    ) {
      return "unknown";
    }
    return "other";
  }

  // Same identyfikatory kliknięć (np. fbclid) nie dowodzą reklamy płatnej.
  return "unknown";
}

export function classifyAttribution(params: {
  first: AttributionSnapshot | null;
  last: AttributionSnapshot | null;
  origin: AttributionSnapshot | null;
  consent: boolean;
}): { key: SourceClass; label: string } {
  const { first, last, origin, consent } = params;

  if (!consent) {
    return { key: "unknown", label: SOURCE_LABELS.unknown };
  }

  // Klasyfikujemy na podstawie ostatniego źródła z UTM, a gdy go brak -
  // pierwszego źródła z UTM (np. ostatnie wejście miało tylko fbclid).
  const withUtm =
    [last, first].find((s): s is AttributionSnapshot => hasUtm(s)) || null;
  if (withUtm) {
    const key = classifySnapshot(withUtm);
    return { key, label: SOURCE_LABELS[key] };
  }

  // Są tylko identyfikatory kliknięć - nie zgadujemy typu kampanii.
  if (hasClickId(last) || hasClickId(first)) {
    return { key: "unknown", label: SOURCE_LABELS.unknown };
  }

  // Brak jakichkolwiek UTM/kliknięć - wracamy do pierwszego wejścia.
  if (origin) {
    const key: SourceClass = origin.referrer ? "other" : "direct";
    return { key, label: SOURCE_LABELS[key] };
  }

  return { key: "unknown", label: SOURCE_LABELS.unknown };
}

export function isSourceClass(value: unknown): value is SourceClass {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(SOURCE_LABELS, value)
  );
}

// --- Przeglądarka ----------------------------------------------------------

function readCookieClient(name: string): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return part.slice(idx + 1).trim();
    }
  }
  return null;
}

function writeCookieClient(name: string, value: string, days: number) {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${name}=${value}; Max-Age=${days * 24 * 60 * 60}; Path=/; SameSite=Lax${secure}`;
}

function clearCookieClient(name: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
}

export function hasMarketingConsentClient(): boolean {
  return readCookieClient(CONSENT_COOKIE) === "accepted";
}

export function setConsentClient(accepted: boolean) {
  writeCookieClient(
    CONSENT_COOKIE,
    accepted ? "accepted" : "rejected",
    CONSENT_TTL_DAYS
  );
  if (!accepted) {
    clearCookieClient(ATTRIBUTION_FIRST_COOKIE);
    clearCookieClient(ATTRIBUTION_LAST_COOKIE);
    clearCookieClient(ATTRIBUTION_ORIGIN_COOKIE);
  }
}

export function getConsentClient(): "accepted" | "rejected" | null {
  const v = readCookieClient(CONSENT_COOKIE);
  return v === "accepted" || v === "rejected" ? v : null;
}

/** Migawka atrybucji z bieżącej strony (przeglądarka). */
export function snapshotFromLocation(): AttributionSnapshot | null {
  if (typeof window === "undefined") return null;
  let referrer = "";
  try {
    if (
      document.referrer &&
      !document.referrer.startsWith(window.location.origin)
    ) {
      referrer = document.referrer;
    }
  } catch {
    referrer = "";
  }
  return extractSnapshot(
    window.location.search,
    window.location.pathname,
    referrer,
    new Date()
  );
}

/**
 * Zapisuje migawkę w cookies atrybucji (wymaga zgody marketingowej).
 * First touch ustawiany raz, last touch tylko dla wejść z oznaczeniami.
 */
export function storeAttributionSnapshot(
  snapshot: AttributionSnapshot
): void {
  if (!hasMarketingConsentClient()) return;
  const now = new Date();

  // Pierwsze wejście na stronę (nawet bez UTM) - potrzebne do rozróżnienia
  // "bezpośrednie" / "inne" / "nieustalone" przy braku UTM.
  if (!parseSnapshotCookie(readCookieClient(ATTRIBUTION_ORIGIN_COOKIE), now)) {
    writeCookieClient(
      ATTRIBUTION_ORIGIN_COOKIE,
      encodeSnapshot(snapshot),
      ATTRIBUTION_TTL_DAYS
    );
  }

  if (!hasIdentifiers(snapshot)) return;

  // First touch: ustawiamy tylko raz.
  if (!parseSnapshotCookie(readCookieClient(ATTRIBUTION_FIRST_COOKIE), now)) {
    writeCookieClient(
      ATTRIBUTION_FIRST_COOKIE,
      encodeSnapshot(snapshot),
      ATTRIBUTION_TTL_DAYS
    );
  }

  // Last touch: tylko gdy wejście ma oznaczenia.
  writeCookieClient(
    ATTRIBUTION_LAST_COOKIE,
    encodeSnapshot(snapshot),
    ATTRIBUTION_TTL_DAYS
  );
}

/**
 * Przechwytuje źródło z aktualnego URL (tylko gdy jest zgoda marketingowa).
 * Wywoływane przy każdej zmianie trasy oraz po zaakceptowaniu banera.
 */
export function captureAttributionFromLocation(): void {
  if (typeof window === "undefined") return;
  if (!hasMarketingConsentClient()) return;
  const snapshot = snapshotFromLocation();
  if (snapshot) storeAttributionSnapshot(snapshot);
}

/** Krótkie metadane do Stripe (limit 500 znaków na wartość, 50 kluczy). */
export function buildStripeAttributionMetadata(params: {
  orderId: string;
  sourceClass: SourceClass;
  last: AttributionSnapshot | null;
  first: AttributionSnapshot | null;
}): Record<string, string> {
  const { orderId, sourceClass, last, first } = params;
  const sourceSnapshot = last || first;
  const out: Record<string, string> = {
    order_id: orderId,
    source_class: sourceClass,
  };

  const add = (key: string, value: string | null | undefined) => {
    const v = clean(value, 200);
    if (v) out[key] = v;
  };

  if (sourceSnapshot) {
    add("utm_source", sourceSnapshot.utm_source);
    add("utm_medium", sourceSnapshot.utm_medium);
    add("utm_campaign", sourceSnapshot.utm_campaign);
    add("utm_content", sourceSnapshot.utm_content);
    add("utm_term", sourceSnapshot.utm_term);
    add("last_touch_at", sourceSnapshot.captured_at);
  }
  if (first) {
    add("first_utm_source", first.utm_source);
    add("first_utm_medium", first.utm_medium);
    add("first_utm_campaign", first.utm_campaign);
    add("first_utm_content", first.utm_content);
    add("first_utm_term", first.utm_term);
    add("first_touch_at", first.captured_at);
  }
  return out;
}
