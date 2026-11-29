(function (global) {
  'use strict';

  const drawings = document.querySelector('.rp-liquid-drawings');
  const model = document.querySelector('.rp-liquid-model');
  const source = 'room-planning-clearances';
  let drawingObserver;

  function connect(frame, linkSelector, section) {
    const content = frame.contentDocument;
    const link = content?.querySelector(linkSelector);
    if (!link) return;
    link.href = new URL(section, global.location.href).href;
    link.target = '_parent';

    const target = frame.contentWindow;
    const origin = global.location.origin;
    target.postMessage({ type: 'aidc-locale-change', locale: global.AidcI18n.getLocale(), source }, origin);
    target.postMessage({ type: 'aidc-theme-change', theme: global.AidcTheme.getTheme(), source }, origin);

    if (frame === drawings) {
      const drawing = content.querySelector('.requirements');
      const resize = () => { frame.style.height = `${Math.ceil(drawing.getBoundingClientRect().height)}px`; };
      drawingObserver?.disconnect();
      drawingObserver = new ResizeObserver(resize);
      drawingObserver.observe(drawing);
      resize();
    }
  }

  global.AidcI18nBootstrap.bootstrap(source, {
    basePath: '../i18n/',
    bundleRev: 'liquid-sections',
    onReady() {
      const connectDrawing = () => connect(drawings, '.demo-3d-button', '#liquid-3d');
      const connectModel = () => connect(model, '.back-button', '#compare');
      drawings.addEventListener('load', connectDrawing);
      model.addEventListener('load', connectModel);
      connectDrawing();
      connectModel();
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
