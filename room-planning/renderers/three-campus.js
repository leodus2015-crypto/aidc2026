import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildCampus, hallMarkers } from './campus-model.js?rev=marker-model';
import { bindOrbitControlsGate } from './orbit-gate.js?rev=orbit-gate-1';

export function mount(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xaab8ad);
  scene.fog = new THREE.Fog(scene.background, 340, 1450);
  scene.add(new THREE.HemisphereLight(0xe7f1ff, 0x899477, 1.6));
  const sun = new THREE.DirectionalLight(0xffeed8, 2.5);
  sun.position.set(-95, 215, 115);
  sun.target.position.set(48, 0, -22);
  scene.add(sun.target);
  sun.castShadow = true;
  const shadowSize = matchMedia('(max-width: 768px)').matches ? 1024 : 2048;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -265, right: 265, top: 215, bottom: -215, near: 20, far: 620 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.16;
  sun.shadow.bias = -0.00015;
  scene.add(sun);
  buildCampus(scene, Math.min(renderer.capabilities.getMaxAnisotropy(), 8));

  const camera = new THREE.PerspectiveCamera(42, 1, 1, 1800);
  const controls = new OrbitControls(camera, renderer.domElement);
  const stage = document.createElement('div');
  stage.className = 'rp-campus-stage';
  stage.append(renderer.domElement);
  const markers = hallMarkers.map((point) => ({
    ...point, label: el.querySelector(`[data-campus-${point.marker}]`),
  }));
  const projected = new THREE.Vector3();
  controls.enablePan = false;
  controls.minPolarAngle = 0.1;
  controls.maxPolarAngle = Math.PI * 0.44;
  controls.minDistance = 48;
  controls.maxDistance = 1150;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  el.append(stage);

  const orbitGate = bindOrbitControlsGate(controls, el, {
    stage,
    activeClass: 'is-campus-active',
    ignoreSelector: '.rp-campus-tools, .rp-campus-marker',
    onChange(on) {
      stage.classList.toggle('is-campus-active', on);
    },
  });

  function draw() {
    renderer.render(scene, camera);
    markers.forEach(({ x, z, h, label }) => {
      projected.set(x, h, z).project(camera);
      label.hidden = Math.abs(projected.x) > 0.93 || Math.abs(projected.y) > 0.9 || projected.z > 1;
      label.style.left = `${(projected.x + 1) * 50}%`;
      label.style.top = `${(1 - projected.y) * 50}%`;
    });
    markers[1].label.style.marginTop = '';
    const [first, second] = markers.map(({ label }) => label.getBoundingClientRect());
    const overlap = first.right > second.left && second.right > first.left
      && first.bottom > second.top && second.bottom > first.top;
    markers[1].label.style.marginTop = overlap ? `-${second.bottom - first.top + 5}px` : '';
  }

  function positionCamera(target, position, fitAspect) {
    const scale = Math.max(1, fitAspect / camera.aspect);
    controls.target.set(...target);
    camera.position.set(...position).multiplyScalar(scale).add(controls.target);
    controls.update();
    draw();
  }

  function reset() {
    positionCamera([57, 3, 61], [0, 62, 145], 1.18);
  }

  function resize(resetCamera = false) {
    camera.aspect = stage.clientWidth / Math.max(stage.clientHeight, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight);
    if (resetCamera) reset();
    else draw();
  }

  const resetButton = el.querySelector('[data-campus-reset]');
  resetButton.hidden = false;
  resetButton.addEventListener('click', reset);
  controls.addEventListener('change', draw);
  const observer = new ResizeObserver(() => resize());
  observer.observe(stage);
  resize(true);

  return {
    resize: () => resize(),
    unmount() {
      observer.disconnect();
      orbitGate.dispose();
      resetButton.removeEventListener('click', reset);
      resetButton.hidden = true;
      markers.forEach(({ label }) => { label.hidden = true; });
      controls.dispose();
      const geometries = new Set();
      const materials = new Set();
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) materials.add(object.material);
        if (object.isInstancedMesh) object.dispose();
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => {
        material.map?.dispose();
        material.dispose();
      });
      sun.shadow.dispose();
      renderer.dispose();
      stage.remove();
      el.querySelector('.rp-placeholder').hidden = false;
    },
  };
}
