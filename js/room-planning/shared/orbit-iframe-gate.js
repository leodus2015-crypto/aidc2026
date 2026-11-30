/**
 * Parent-page gate for iframe 3D viewers: page scroll until the card is clicked.
 */
(function (global) {
  'use strict';

  if (!document.getElementById('aidc-orbit-iframe-gate-style')) {
    const style = document.createElement('style');
    style.id = 'aidc-orbit-iframe-gate-style';
    style.textContent = [
      '[data-orbit-iframe-gate]{position:relative}',
      '[data-orbit-iframe-gate]:not(.is-orbit-active){cursor:pointer}',
      '[data-orbit-iframe-gate]:not(.is-orbit-active)::after{content:"";position:absolute;inset:0;z-index:1}',
      '[data-orbit-iframe-gate].is-orbit-active{outline:2px solid #1d4ed8;outline-offset:2px}',
    ].join('');
    document.head.appendChild(style);
  }

  const gates = [];

  function bind(gateEl) {
    if (!gateEl || gateEl.dataset.orbitGateReady) return null;
    gateEl.dataset.orbitGateReady = 'true';
    const iframe = gateEl.querySelector('iframe');

    function setActive(on) {
      gateEl.classList.toggle('is-orbit-active', !!on);
      if (iframe) iframe.style.pointerEvents = on ? 'auto' : 'none';
    }

    function onActivate() {
      setActive(true);
    }

    function onOutside(event) {
      if (gateEl.contains(event.target)) return;
      setActive(false);
    }

    setActive(false);
    gateEl.addEventListener('pointerdown', onActivate);
    document.addEventListener('pointerdown', onOutside, true);
    const api = {
      el: gateEl,
      dispose() {
        gateEl.removeEventListener('pointerdown', onActivate);
        document.removeEventListener('pointerdown', onOutside, true);
        setActive(false);
        if (iframe) iframe.style.pointerEvents = '';
        delete gateEl.dataset.orbitGateReady;
      },
    };
    gates.push(api);
    return api;
  }

  function bindAll(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-orbit-iframe-gate]').forEach(bind);
  }

  global.AidcOrbitIframeGate = { bind, bindAll };
})(typeof window !== 'undefined' ? window : globalThis);
