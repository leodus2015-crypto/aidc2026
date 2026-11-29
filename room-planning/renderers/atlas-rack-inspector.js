import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { superPodCabinetSize as size, superPodRowSpec } from '../../js/room-planning/wuhu-floor-layout.js?rev=superpod-row';

const sources = {
  ascendspec: 'https://www.hiascend.com/zh/hardware/cluster',
  cloud: 'https://support.huaweicloud.com/resmgmt-modelarts/resmgmt-a5_0002.html',
  computePower: 'https://e.huawei.com/marketingcloud/pep/asset/20000001/Material/836385cbbaa44886ba93ff13fdc71279/M3T1A669N1238906534372790344/D2F1_02_Justin%20Ju.pdf',
  interconnectReport: 'https://www.oreacoo.com/article/508/',
};
const variants = {
  compute: { fields: ['computeDevices', 'computeBandwidth', 'computeInput', 'computeCooling'], sources: ['cloud', 'computePower'] },
  interconnect: { fields: ['interconnectDevices', 'opticalPorts', 'interconnectSupply', 'interconnectCooling'], sources: ['interconnectReport'] },
};

function buildDimensions(scene) {
  const { width, height, depth } = size;
  const front = depth / 2;
  const left = -width / 2;
  const top = height + 0.17;
  const x = left - 0.22;
  const z = front + 0.12;
  const right = width / 2 + 0.20;
  const points = [
    [left, top, front], [-left, top, front],
    [left, height, front], [left, top + 0.035, front],
    [-left, height, front], [-left, top + 0.035, front],
    [x, 0, z], [x, height, z],
    [x - 0.045, 0, z], [left, 0, front],
    [x - 0.045, height, z], [left, height, front],
    [right, 0.03, -front], [right, 0.03, front],
    [-left, 0.03, -front], [right + 0.04, 0.03, -front],
    [-left, 0.03, front], [right + 0.04, 0.03, front],
  ];
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  const material = new THREE.LineBasicMaterial({ color: 0x35649d });
  scene.add(new THREE.LineSegments(geometry, material));
  const labels = [
    ['width', [0, top + 0.08, front]],
    ['height', [x - 0.06, height / 2, z]],
    ['depth', [right + 0.08, 0.03, 0]],
  ].map(([key, point]) => {
    const element = document.createElement('span');
    element.className = 'rp-rack-dimension';
    element.setAttribute('aria-hidden', 'true');
    const label = new CSS2DObject(element);
    label.position.set(...point);
    scene.add(label);
    return { key, element };
  });
  return { geometry, material, labels };
}

export function createAtlasRackInspector(dialog, loadParts) {
  const view = dialog.querySelector('[data-rack-view]');
  const status = dialog.querySelector('[data-rack-status]');
  const power = dialog.querySelector('[data-rack-power]');
  const specifications = dialog.querySelector('[data-rack-specs]');
  const sourceList = dialog.querySelector('[data-rack-sources]');
  const reset = dialog.querySelector('[data-rack-reset]');
  const t = (key, params) => window.AidcI18n.t(`rack.${key}`, params);
  let preview;
  let selected;
  let previousFocus;
  let request = 0;
  let state = '';

  function setLocale() {
    if (!selected) return;
    const { kind, row, column } = selected;
    const title = t(`${kind}Title`);
    const variant = variants[kind];
    const dimensionValues = Object.fromEntries(Object.entries(size).map(([key, metres]) =>
      [key, Math.round(metres * 1000).toLocaleString(window.AidcI18n.getLocale())]));
    dialog.querySelector('[data-rack-title]').textContent = title;
    dialog.querySelector('[data-rack-location]').textContent = t('location', { row, column });
    dialog.querySelector('[data-rack-note]').textContent = t(`${kind}Note`);
    view.setAttribute('aria-label', t('viewLabel', { title }));
    power.textContent = t(`${kind}Power`);
    const fields = ['dimensions', 'heightUnits', ...variant.fields, 'internalPower'];
    const fieldParams = { ...dimensionValues, npus: superPodRowSpec.npuPerCompute };
    specifications.replaceChildren(...fields.map((key) => {
      const item = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = t(`fields.${key}.label`);
      description.textContent = t(`fields.${key}.value`, fieldParams);
      item.append(term, description);
      return item;
    }));
    sourceList.replaceChildren(...['ascendspec', ...variant.sources].map((id) => {
      const link = document.createElement('a');
      link.href = sources[id];
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = t(`sources.${id}`);
      return link;
    }));
    preview?.dimensions.labels.forEach(({ key, element }) => {
      element.textContent = t(`axes.${key}`, { mm: dimensionValues[key] });
    });
    status.hidden = !state;
    status.textContent = state ? t(state) : '';
  }

  function makePreview() {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    const overlay = new CSS2DRenderer();
    overlay.domElement.className = 'rp-rack-overlay';
    view.append(renderer.domElement, overlay.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 35);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minZoom = 0.72;
    controls.maxZoom = 3.6;
    controls.maxPolarAngle = Math.PI * 0.52;
    const keyLight = new THREE.DirectionalLight(0xfff2e4, 3.6);
    const fill = new THREE.DirectionalLight(0xb5d7ff, 2.5);
    keyLight.position.set(3, 5, 5);
    fill.position.set(-3, 3, -4);
    const model = new THREE.Group();
    scene.add(new THREE.HemisphereLight(0xeaf5ff, 0x8898ac, 2.8), keyLight, fill, model);
    const dimensions = buildDimensions(scene);
    function draw() {
      if (!dialog.open) return;
      renderer.render(scene, camera);
      overlay.render(scene, camera);
    }
    function resize() {
      const { clientWidth, clientHeight } = view;
      if (!clientWidth || !clientHeight) return;
      const ratio = clientWidth / clientHeight;
      const halfHeight = Math.max(1.52, 1.15 / ratio);
      camera.left = -halfHeight * ratio;
      camera.right = halfHeight * ratio;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(clientWidth, clientHeight, false);
      overlay.setSize(clientWidth, clientHeight);
      draw();
    }
    function resetView() {
      controls.target.set(0, 1.18, 0);
      camera.position.set(4.5, 3.3, 7);
      camera.zoom = 1;
      controls.update();
      resize();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(view);
    controls.addEventListener('change', draw);
    return { model, dimensions, resetView, dispose() {
      observer.disconnect();
      controls.dispose();
      dimensions.geometry.dispose();
      dimensions.material.dispose();
      renderer.dispose();
      view.replaceChildren();
    } };
  }

  function resetView() {
    preview?.resetView();
  }
  reset.addEventListener('click', resetView);
  function onClose() {
    if (dialog.open) return;
    request += 1;
    selected = null;
    preview?.model.clear();
    previousFocus?.focus({ preventScroll: true });
    previousFocus = null;
  }
  dialog.addEventListener('close', onClose);

  return {
    async open(cabinet, trigger) {
      const id = ++request;
      if (!dialog.open) previousFocus = trigger;
      selected = cabinet;
      state = 'loading';
      preview?.model.clear();
      setLocale();
      if (!dialog.open) dialog.showModal();
      try {
        preview ??= makePreview();
        setLocale();
        resetView();
        const parts = await loadParts(cabinet.kind);
        if (!dialog.open || id !== request) return;
        const scale = new THREE.Matrix4().makeScale(size.width, size.height, size.depth);
        for (const { geometry, material, local } of parts) {
          const mesh = new THREE.Mesh(geometry, material);
          mesh.matrixAutoUpdate = false;
          mesh.matrix.multiplyMatrices(scale, local);
          preview.model.add(mesh);
        }
        state = '';
        setLocale();
        resetView();
      } catch {
        if (!dialog.open || id !== request) return;
        state = 'error';
        setLocale();
      }
    },
    setLocale,
    dispose() {
      request += 1;
      dialog.removeEventListener('close', onClose);
      if (dialog.open) dialog.close();
      reset.removeEventListener('click', resetView);
      preview?.dispose();
    },
  };
}
