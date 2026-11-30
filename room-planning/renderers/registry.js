/**
 * Renderer 注册表：id → 动态 import（相对本 registry 文件解析）。
 * 后续精细 3D：新增模块并在此登记即可。
 */
export const renderers = {
  'three-campus': () => import('./three-campus.js?rev=orbit-gate-1'),
  'three-wuhu-stack': () => import('./three-wuhu-stack.js?rev=3d-audit'),
  'three-power-path': () => import('../../js/ai-dc-power.js?v=105&rev=orbit-gate-1'),
};

export default renderers;
