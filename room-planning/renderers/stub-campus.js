/** 园区总览 · 占位渲染器（后续可换成精细 Three 场景） */
export function mount(el) {
  const box = el.querySelector('[data-rp-stub-stage]') || el;
  box.dataset.rpMounted = 'stub-campus';
  return {
    setLocale() {},
    setTheme() {},
    unmount() {
      delete box.dataset.rpMounted;
    },
  };
}
