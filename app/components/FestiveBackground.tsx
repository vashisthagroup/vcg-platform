"use client";

import Script from "next/script";
import { useEffect } from "react";

declare global {
  interface Window {
    VCGFestive?: { mount: () => void; unmount: () => void };
  }
}

/** Seasonal background (Christmas, New Year, Diwali…). Themes and dates live in public/festive.js. */
export default function FestiveBackground() {
  useEffect(() => () => window.VCGFestive?.unmount(), []);

  // onReady runs after first load and again each time this component remounts.
  return <Script src="/festive.js" strategy="afterInteractive" onReady={() => window.VCGFestive?.mount()} />;
}
