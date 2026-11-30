/**
 * Click-to-activate orbit zoom: page/iframe scroll wins until the viewer is clicked.
 */
export function bindOrbitControlsGate(controls, rootEl, options = {}) {
  const stage = options.stage || rootEl;
  const activeClass = options.activeClass || 'is-orbit-active';
  const ignoreSelector = options.ignoreSelector || '';
  const getExtraControls = options.getExtraControls;

  function setActive(on) {
    const enabled = !!on;
    controls.enableZoom = enabled;
    const extras = typeof getExtraControls === 'function' ? getExtraControls() : options.extraControls;
    (extras || []).forEach((item) => {
      if (item) item.enableZoom = enabled;
    });
    rootEl.classList.toggle(activeClass, enabled);
    options.onChange?.(enabled);
  }

  function onPointerDownActivate(event) {
    if (ignoreSelector && event.target.closest?.(ignoreSelector)) return;
    setActive(true);
  }

  function onPointerDownOutside(event) {
    if (rootEl.contains(event.target)) return;
    setActive(false);
  }

  setActive(false);
  stage.addEventListener('pointerdown', onPointerDownActivate);
  document.addEventListener('pointerdown', onPointerDownOutside, true);

  return {
    setActive,
    dispose() {
      stage.removeEventListener('pointerdown', onPointerDownActivate);
      document.removeEventListener('pointerdown', onPointerDownOutside, true);
      setActive(false);
    },
  };
}

/** Parent-page gate for iframe 3D: block iframe hit-testing until the card is clicked. */
export function bindIframeOrbitGate(gateEl, options = {}) {
  if (!gateEl) return { setActive() {}, dispose() {} };
  const activeClass = options.activeClass || 'is-orbit-active';
  const iframe = gateEl.querySelector('iframe');

  function setActive(on) {
    gateEl.classList.toggle(activeClass, !!on);
    if (iframe) iframe.style.pointerEvents = on ? 'auto' : 'none';
  }

  function onPointerDownActivate() {
    setActive(true);
  }

  function onPointerDownOutside(event) {
    if (gateEl.contains(event.target)) return;
    setActive(false);
  }

  setActive(false);
  gateEl.addEventListener('pointerdown', onPointerDownActivate);
  document.addEventListener('pointerdown', onPointerDownOutside, true);

  return {
    setActive,
    dispose() {
      gateEl.removeEventListener('pointerdown', onPointerDownActivate);
      document.removeEventListener('pointerdown', onPointerDownOutside, true);
      setActive(false);
      if (iframe) iframe.style.pointerEvents = '';
    },
  };
}
