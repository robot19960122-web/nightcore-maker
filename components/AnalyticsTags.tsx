"use client";

import { useEffect } from "react";
import siteConfig from "../lib/site-config.json";

type Tags = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

type Clarity = ((...args: unknown[]) => void) & { q?: IArguments[] };
type AnalyticsWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: Clarity;
};

let installed = false;

export default function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production" || installed) return;
    const tags: Tags | undefined = (siteConfig as { analyticsTags?: Tags }).analyticsTags;
    if (!tags) return;
    installed = true;

    const analyticsWindow: AnalyticsWindow = window;
    const { ga4, clarity, gtm, cloudflare, plausible } = tags;

    function appendScript(src: string, attributes: Record<string, string> = {}) {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      for (const [name, value] of Object.entries(attributes)) {
        script.setAttribute(name, value);
      }
      document.head.appendChild(script);
    }

    if (ga4) {
      const dataLayer = (analyticsWindow.dataLayer ||= []);
      const gtag: NonNullable<AnalyticsWindow["gtag"]> = function () {
        dataLayer.push(arguments);
      };
      analyticsWindow.gtag = gtag;
      gtag("js", new Date());
      gtag("config", ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`);
    }

    if (clarity) {
      const clarityTag: Clarity = function () {
        (clarityTag.q ||= []).push(arguments);
      };
      analyticsWindow.clarity ||= clarityTag;
      appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(clarity)}`);
    }

    if (gtm) {
      (analyticsWindow.dataLayer ||= []).push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtm)}`);
    }

    if (cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: cloudflare }),
      });
    }

    if (plausible?.src && plausible.domain) {
      appendScript(plausible.src, { "data-domain": plausible.domain });
    }
  }, []);

  return null;
}
