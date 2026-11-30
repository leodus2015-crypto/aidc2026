window.AidcI18nBootstrap.bootstrap('room-planning-power', {
  basePath: '../i18n/',
  bundleRev: 'orbit-gate-1',
  sharedPage: 'ai-dc-power',
  async onReady() {
    const app = document.getElementById('power-app');
    const renderer = await window.AidcRpRendererHost.mount(app);
    if (!renderer) {
      app.querySelector('#loading').hidden = true;
      app.querySelector('#webgl-fallback').hidden = false;
    }
  },
  onLocaleChange() {
    window.AidcRpRendererHost.refreshLocale();
  },
});

window.addEventListener('aidc-theme-change', () => window.AidcRpRendererHost.refreshTheme());
