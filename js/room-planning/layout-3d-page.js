import { floors } from './wuhu-floor-layout.js?rev=stack-two-cards';
import { drawFloor } from './wuhu-floor-diagrams.js?rev=stack-two-cards';

function init() {
  const root = document.querySelector('[data-rp-layout-root]');
  const floorCards = floors.map((floor) => {
    const card = document.getElementById(`floor-${floor.id}`);
    return { floor, card, diagram: card.querySelector('[data-floor-plan]') };
  });

  function draw() {
    floorCards.forEach(({ floor, diagram }) => drawFloor(diagram, floor));
  }

  function scrollToHash() {
    const { hash, search } = window.location;
    if (hash === '#model' || hash === '#model-building' || hash === '#model-pod') {
      const el = document.querySelector(hash) || document.getElementById('model');
      if (el) requestAnimationFrame(() => el.scrollIntoView());
      return;
    }
    const floorCode = new URLSearchParams(search).get('floor');
    if (floorCode === 'pod') {
      const pod = document.getElementById('model-pod');
      if (pod) requestAnimationFrame(() => pod.scrollIntoView());
      return;
    }
    const target = floorCards.find(({ floor, card }) => hash === `#${card.id}`
      || ((!hash || hash === '#viewport') && floor.code === floorCode));
    if (target) requestAnimationFrame(() => target.card.scrollIntoView());
  }

  function mountModel(el) {
    if (!el) return Promise.resolve();
    return window.AidcRpRendererHost.mount(el).then((api) => {
      if (api) return;
      const loading = el.querySelector('[data-model-loading]');
      const error = el.querySelector('[data-model-error]');
      if (loading) loading.hidden = true;
      if (error) error.hidden = false;
    });
  }

  // Mount building first; then PoD so first paint stays responsive.
  const building = root.querySelector('[data-stack-mode="building"]');
  const pod = root.querySelector('[data-stack-mode="pod"]');
  mountModel(building).then(() => mountModel(pod));

  window.addEventListener('aidc-theme-change', () => window.AidcRpRendererHost.refreshTheme());
  draw();
  scrollToHash();
  return () => {
    draw();
    window.AidcRpRendererHost.refreshLocale();
  };
}

let refresh;
window.AidcI18nBootstrap.bootstrap('room-planning-layout-3d', {
  basePath: '../i18n/',
  bundleRev: 'building-reveal-11',
  onReady() { refresh = init(); },
  onLocaleChange() { refresh?.(); },
});
