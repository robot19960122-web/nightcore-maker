"use client";

import { useEffect } from "react";

const entranceKey = Symbol.for("shipsite.landing-page-view");
const normalizedPath = (path: string) => path.replace(/\/+$/, "") || "/";

export function SiteEntrance({ path }: { path: string }) {
  useEffect(() => {
    const landing = document as Document & {
      [entranceKey]?: boolean;
      prerendering?: boolean;
    };
    if (document.body.dataset.siteEvents !== "enabled" || window.top !== window || landing[entranceKey]) return;
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const route = normalizedPath(path);
    if (nav?.type !== "navigate" || normalizedPath(new URL(nav.name).pathname) !== route) return;
    if (document.referrer && new URL(document.referrer).host === location.host) return;
    if (document.body.dataset.landingPath !== path) return;

    // Reserve the document, not a session. Remounts and history restores do not count again.
    landing[entranceKey] = true;
    const send = () => {
      const privacy = navigator as Navigator & { globalPrivacyControl?: boolean };
      if (privacy.doNotTrack === "1" || (window as Window & { doNotTrack?: string }).doNotTrack === "1" || privacy.globalPrivacyControl === true) return;
      if (normalizedPath(location.pathname) !== route) return;
      // The same-origin Worker selects the environment's DB. Never send query
      // data, referrer, cookies, credentials or details from the audio tool.
      void fetch("/api/_site/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "page_view", path, props: { entrance: true } }),
        keepalive: true,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
      }).then(response => response.body?.cancel()).catch(() => {});
    };
    if (landing.prerendering) document.addEventListener("prerenderingchange", send, { once: true });
    else send();
  }, [path]);

  return null;
}
