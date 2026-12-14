"use client";

import { useEffect, useState } from "react";
import Clarity from "./Clarity";
import {
  GoogleTagManagerNoScript,
  GoogleTagManagerScript,
} from "./GoogleTagManager";
import { CONSENT_COOKIE } from "../lib/attribution";

function isAccepted(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim() === `${CONSENT_COOKIE}=accepted`);
}

export default function ConsentAnalytics() {
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    const update = () => setAccepted(isAccepted());
    update();
    window.addEventListener("dsh-consent-change", update);
    return () => window.removeEventListener("dsh-consent-change", update);
  }, []);

  if (!accepted) return null;

  return (
    <>
      <GoogleTagManagerScript />
      <GoogleTagManagerNoScript />
      <Clarity />
    </>
  );
}
