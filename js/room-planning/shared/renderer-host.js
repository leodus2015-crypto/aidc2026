/**
 * 3D / 高级可视化宿主：按 data-renderer 动态加载 room-planning/renderers/*
 */
(function (global) {
  'use strict';

  const instances = new WeakMap();

  function optionsFromEl(el) {
    const raw = el.getAttribute('data-renderer-options');
    if (!raw) return {};
    try {
      return JSON.parse(raw);
    } catch (_) {
      return {};
    }
  }

  function registryHref() {
    const rel = global.AidcRpPath?.fromSiteRoot?.('room-planning/renderers/registry.js')
      || 'room-planning/renderers/registry.js';
    const url = new URL(rel, global.location.href);
    url.searchParams.set('rev', 'building-reveal-11');
    return url.href;
  }

  async function loadModule(id) {
    const registry = await import(registryHref());
    const table = registry.default || registry.renderers || {};
    const loader = table[id];
    if (typeof loader !== 'function') {
      throw new Error(`Unknown renderer: ${id}`);
    }
    return loader();
  }

  async function mount(el) {
    if (!el) return null;
    const id = el.getAttribute('data-renderer');
    if (!id) return null;
    if (instances.has(el)) return instances.get(el);

    const placeholder = el.querySelector('.rp-placeholder');
    try {
      const mod = await loadModule(id);
      const api = await mod.mount(el, optionsFromEl(el));
      instances.set(el, api || { unmount() {} });
      if (placeholder) placeholder.hidden = true;
      return instances.get(el);
    } catch (err) {
      console.warn('[AidcRpRendererHost]', err);
      if (placeholder) {
        placeholder.hidden = false;
        const detail = placeholder.querySelector('[data-rp-fallback-detail]');
        if (detail) detail.textContent = String(err.message || err);
      }
      return null;
    }
  }

  function unmount(el) {
    const api = instances.get(el);
    if (api?.unmount) api.unmount();
    instances.delete(el);
  }

  async function ensureVisibleRenderers(root) {
    const scope = root || document;
    const nodes = [...scope.querySelectorAll('.rp-renderer[data-renderer]:not([hidden])')];
    for (const el of nodes) {
      // eslint-disable-next-line no-await-in-loop
      await mount(el);
    }
  }

  function refreshLocale() {
    document.querySelectorAll('.rp-renderer').forEach((el) => {
      instances.get(el)?.setLocale?.(global.AidcI18n?.getLocale?.());
    });
  }

  function refreshTheme() {
    const theme = global.AidcTheme?.getTheme?.() || document.documentElement.dataset.theme;
    document.querySelectorAll('.rp-renderer').forEach((el) => {
      instances.get(el)?.setTheme?.(theme);
    });
  }

  global.AidcRpRendererHost = {
    mount,
    unmount,
    ensureVisibleRenderers,
    refreshLocale,
    refreshTheme,
  };
})(typeof window !== 'undefined' ? window : globalThis);
