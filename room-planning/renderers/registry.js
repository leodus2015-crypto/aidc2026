/**
 * Renderer 注册表：id → 动态 import（相对本 registry 文件解析）。
 * 后续精细 3D：新增模块并在此登记即可。
 */
export const renderers = {
  'three-campus': () => import('./three-campus.js?rev=marker-model'),
  'three-wuhu-stack': () => import('./three-wuhu-stack.js?rev=building-reveal-11'),
  'three-power-path': () => import('../../js/ai-dc-power.js?v=103&rev=shared-models'),
};

export default renderers;
