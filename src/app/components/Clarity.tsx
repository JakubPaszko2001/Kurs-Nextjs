// src/app/components/Clarity.tsx
// Microsoft Clarity – analiza zachowania użytkowników (mapy cieplne, nagrania sesji).
// Project ID pobierany ze zmiennej środowiskowej NEXT_PUBLIC_CLARITY_ID.
// Jeśli ID nie jest ustawione, nic się nie ładuje (bezpieczne w dev/preview).
"use client";

import Script from "next/script";

export default function Clarity() {
  const clarityId = process.env.NEXT_PUBLIC_CLARITY_ID;
  if (!clarityId) return null;

  return (
    <Script id="ms-clarity" strategy="afterInteractive">
      {`(function(c,l,a,r,i,t,y){
        c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
        t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
        y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
      })(window, document, "clarity", "script", "${clarityId}");`}
    </Script>
  );
}
