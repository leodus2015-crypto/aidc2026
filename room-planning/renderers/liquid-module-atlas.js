/**
 * Compact liquid micro-module: Atlas 950 compute / interconnect cabinets + SDEC aisle doors
 * (same assets as the 12 MW PoD card).
 *
 * Dual-row cold aisle: each side is 4 compute + 2 interconnect + 4 compute.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createPodAisleDoors } from './pod-aisle-doors.js?rev=pod-door-picking';
import { superPodCabinetSize as rack } from '../../js/room-planning/wuhu-floor-layout.js?rev=stack-two-cards';

const computeUrl = new URL('../../assets/mdes-3d/atlas950-superpod/atlas950-compute.glb', import.meta.url);
const interconnectUrl = new URL('../../assets/mdes-3d/atlas950-superpod/atlas950-interconnect.glb', import.meta.url);

const pitch = 0.62;
const aisleClear = 1.10;
const raisedFloor = 1.0;
const rowKinds = [
  ...Array(4).fill('compute'),
  ...Array(2).fill('interconnect'),
  ...Array(4).fill('compute'),
];

/** PoD facing: compute fascia outward, interconnect toward the service aisle. */
function cabinetAngle(rowIndex, kind) {
  return Number((rowIndex % 2 === 0) === (kind === 'compute')) * Math.PI;
}

function rowGeometry() {
  const count = rowKinds.length;
  const rowLength = (count - 1) * pitch + rack.width;
  const startX = -rowLength / 2 + rack.width / 2;
  const southZ = -(aisleClear / 2 + rack.depth / 2);
  const northZ = aisleClear / 2 + rack.depth / 2;
  return { count, rowLength, startX, southZ, northZ, rowZs: [southZ, northZ] };
}

/** Dual-sided cold aisle: each row is 4C + 2I + 4C. */
export function liquidModuleCabinetPlan() {
  const { startX, southZ, northZ } = rowGeometry();
  return [southZ, northZ].flatMap((z, rowIndex) => rowKinds.map((kind, index) => ({
    kind,
    key: kind,
    x: startX + index * pitch,
    z,
    angle: cabinetAngle(rowIndex, kind),
  })));
}

export function liquidModuleDoorways() {
  const { rowLength } = rowGeometry();
  const halfSpan = rowLength / 2 + 0.14;
  return [
    { x: -halfSpan, z: 0, base: raisedFloor, width: aisleClear, angle: 0, showcase: true },
    { x: halfSpan, z: 0, base: raisedFloor, width: aisleClear, angle: Math.PI, showcase: false },
  ];
}

export function liquidModuleMetrics() {
  const { rowLength, rowZs } = rowGeometry();
  return {
    raisedFloor,
    rack,
    pitch,
    aisleClear,
    moduleHalfWidth: rowLength / 2 + 0.45,
    rackTop: raisedFloor + rack.height,
    rowZs,
    rowLength,
  };
}

async function loadNormalizedCabinet(url) {
  const { scene: model } = await new GLTFLoader().loadAsync(url.href);
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const root = new THREE.Group();
  root.add(model);
  model.position.set(-center.x, -bounds.min.y, -center.z);
  model.scale.set(rack.width / size.x, rack.height / size.y, rack.depth / size.z);
  root.traverse((part) => {
    if (!part.isMesh) return;
    part.castShadow = true;
    part.receiveShadow = true;
  });
  return root;
}

export async function mountLiquidModuleAtlas(parent, { selectable, render, onDoorsChange } = {}) {
  const group = new THREE.Group();
  parent.add(group);
  const plan = liquidModuleCabinetPlan();
  const metrics = liquidModuleMetrics();
  const [computeProto, interconnectProto] = await Promise.all([
    loadNormalizedCabinet(computeUrl),
    loadNormalizedCabinet(interconnectUrl),
  ]);
  const prototypes = { compute: computeProto, interconnect: interconnectProto };
  const cabinets = plan.map((slot) => {
    const cabinet = prototypes[slot.kind].clone(true);
    cabinet.userData.componentKey = slot.key;
    cabinet.position.set(slot.x, metrics.raisedFloor, slot.z);
    cabinet.rotation.y = slot.angle;
    group.add(cabinet);
    selectable?.push(cabinet);
    return { ...slot, object: cabinet };
  });

  const doors = createPodAisleDoors(group, liquidModuleDoorways(), 1, () => render?.(), () => onDoorsChange?.());

  return {
    group,
    cabinets,
    doors,
    metrics,
    cells: plan.map(({ x, z, angle, kind }) => ({ x, z, rotation: angle, kind })),
    dispose() {
      doors.dispose();
      group.removeFromParent();
    },
  };
}
