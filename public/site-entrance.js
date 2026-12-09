(() => {
  const settings = document.currentScript?.dataset;
  const path = settings?.landingPath;
  const key = Symbol.for('shipsite.landing-page-view');
  if (settings?.siteEvents !== 'enabled' || !path || window.top !== window || document[key]) return;
  // Reserve this document, not a session: re-execution and BFCache restores
  // must not count again, and a new external landing needs no stored ID.
  document[key] = true;

  const send = () => {
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;
    if (performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return;
    const initialPath = location.pathname.replace(/\/+$/, '') || '/';
    if (initialPath !== (path.replace(/\/+$/, '') || '/')) return;
    if (document.referrer && new URL(document.referrer).host === location.host) return;

    // The same-origin Worker selects its own environment's DB. No query,
    // referrer, cookies or credentials are needed to count a landing.
    void fetch('/api/_site/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'page_view', path, props: { entrance: true } }),
      keepalive: true,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
    }).then((response) => response.body?.cancel()).catch(() => {});
  };

  if (document.prerendering) document.addEventListener('prerenderingchange', send, { once: true });
  else send();
})();
