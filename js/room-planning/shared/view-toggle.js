/**
 * 平面图 | 立体模型 页内切换；同步 ?view=plan|model
 */
(function (global) {
  'use strict';

  function currentView() {
    const raw = new URLSearchParams(global.location.search).get('view');
    return raw === 'model' ? 'model' : 'plan';
  }

  function setViewParam(view) {
    const url = new URL(global.location.href);
    if (view === 'plan') url.searchParams.delete('view');
    else url.searchParams.set('view', view);
    global.history.replaceState({}, '', url);
  }

  function applyView(root, view) {
    const plan = root.querySelector('[data-rp-view="plan"]');
    const model = root.querySelector('[data-rp-view="model"]');
    if (plan) plan.hidden = view !== 'plan';
    if (model) model.hidden = view !== 'model';
    root.querySelectorAll('[data-rp-view-btn]').forEach((btn) => {
      const active = btn.getAttribute('data-rp-view-btn') === view;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    global.dispatchEvent(new CustomEvent('aidc-rp-view-change', { detail: { view } }));
  }

  function mount(root) {
    if (!root || root.dataset.rpViewReady) return currentView();
    root.dataset.rpViewReady = 'true';
    const view = currentView();
    applyView(root, view);
    root.querySelectorAll('[data-rp-view-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-rp-view-btn') === 'model' ? 'model' : 'plan';
        setViewParam(next);
        applyView(root, next);
      });
    });
    return view;
  }

  global.AidcRpViewToggle = { mount, currentView, applyView };
})(typeof window !== 'undefined' ? window : globalThis);
