import { standardFloors } from './standard-floor-layout.js?rev=roof-layout';
import { drawStack } from './wuhu-floor-diagrams.js?rev=marker-model';

const standardStack = document.querySelector('[data-floor-stack="2d"]');
const wuhuStack = document.querySelector('[data-floor-stack="3d"]');

function refreshLocale() {
  drawStack(standardStack, standardFloors);
  drawStack(wuhuStack);
  window.AidcRpRendererHost?.refreshLocale();
}

window.AidcI18nBootstrap.bootstrap('room-planning-overview', {
  basePath: '../i18n/',
  bundleRev: 'compare-logic-copy',
  onReady() {
    refreshLocale();
    window.AidcRpRendererHost?.ensureVisibleRenderers(document);
  },
  onLocaleChange: refreshLocale,
});
