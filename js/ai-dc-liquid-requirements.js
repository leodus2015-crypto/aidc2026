(function () {
  'use strict';
  const ready = window.AidcI18nBootstrap.bootstrap('ai-dc-liquid-requirements', {
    bundleRev: 'liquid-sections',
  });
  if (window.AidcEmbedMode?.isEmbed()) {
    window.AidcLocaleBridge?.initIframeListener(async (locale) => {
      await ready;
      if (window.AidcI18n.getLocale() !== locale) window.AidcI18n.setLocale(locale);
    }, { selfSource: 'ai-dc-liquid-requirements' });
  }
})();
