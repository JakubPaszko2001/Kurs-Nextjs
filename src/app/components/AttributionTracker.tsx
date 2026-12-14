"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  captureAttributionFromLocation,
  hasIdentifiers,
  hasMarketingConsentClient,
  snapshotFromLocation,
  storeAttributionSnapshot,
  type AttributionSnapshot,
} from "../lib/attribution";

// Wejście z UTM zanim użytkownik zaakceptuje baner: trzymamy je TYLKO w pamięci
// (bez zapisu w cookies) i utrwalamy po wyrażeniu zgody.
let pendingSnapshot: AttributionSnapshot | null = null;

export default function AttributionTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    if (!hasMarketingConsentClient()) {
      const snapshot = snapshotFromLocation();
      if (snapshot && hasIdentifiers(snapshot) && !pendingSnapshot) {
        pendingSnapshot = snapshot;
      }
      return;
    }
    captureAttributionFromLocation();
  }, [pathname, search]);

  useEffect(() => {
    const onConsent = () => {
      if (pendingSnapshot) {
        storeAttributionSnapshot(pendingSnapshot);
        pendingSnapshot = null;
      }
      captureAttributionFromLocation();
    };
    window.addEventListener("dsh-consent-change", onConsent);
    return () => window.removeEventListener("dsh-consent-change", onConsent);
  }, []);

  return null;
}
