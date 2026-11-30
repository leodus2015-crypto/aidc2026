(function (global) {
  'use strict';

  function syncLocale() {
    const locale = global.AidcI18n?.getLocale?.();
    if (locale) global.AidcLocaleBridge?.broadcastToIframes?.(locale, 'room-planning-layout-2d');
  }

  function init() {
    const root = document.querySelector('[data-rp-layout-root]');
    if (!root) return;

    root.querySelectorAll('iframe').forEach((frame) => {
      frame.addEventListener('load', syncLocale);
    });
    global.AidcOrbitIframeGate?.bindAll?.(root);
    syncLocale();
  }

  global.AidcRoomPlanningLayout2dPage = { init, refreshI18n: syncLocale };
  global.__aidcPageRefreshI18n = syncLocale;
})(typeof window !== 'undefined' ? window : globalThis);
