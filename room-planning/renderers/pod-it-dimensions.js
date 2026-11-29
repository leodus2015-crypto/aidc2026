import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { podItLevels } from './wuhu-pod-layout.js?rev=stack-two-cards';

const {
  raisedFloor, rackTop, bridgeTop, fireReturnTop, beamClearance, itStoreyHeight, fiberTrayLevel, powerTrayLevels,
} = podItLevels;
const bands = [
  ['raisedFloor', 0, raisedFloor],
  ['cabinet', raisedFloor, rackTop],
  ['trays', rackTop, bridgeTop],
  ['fireReturn', bridgeTop, fireReturnTop],
];
const heights = [
  ['beam', 0, beamClearance],
  ['storey', 0, itStoreyHeight],
];

export function createPodItDimensions(plate, metre, slab) {
  const group = new THREE.Group();
  plate.add(group);
  const { x, z, width, depth } = slab;
  const nearZ = z + depth + 0.16;
  const leftRail = x - 0.52;
  const rightEdge = x + width;
  const innerRail = rightEdge + 0.52;
  const outerRail = rightEdge + 1.55;
  const rightLabelX = outerRail + 0.24;
  const segments = [];
  const labels = new Map();
  const alignment = [];

  function line(x1, y1, x2, y2) {
    segments.push(x1 * metre, y1 * metre, nearZ * metre, x2 * metre, y2 * metre, nearZ * metre);
  }

  function tag(key, anchorX, anchorY, align) {
    const element = document.createElement('span');
    element.className = 'rp-it-dimension';
    element.setAttribute('aria-hidden', 'true');
    const object = new CSS2DObject(element);
    object.center.set(align, 0.5);
    object.position.set(anchorX * metre, anchorY * metre, nearZ * metre);
    group.add(object);
    labels.set(key, element);
    alignment.push({ object, align });
  }

  line(leftRail, 0, leftRail, fireReturnTop);
  [0, ...bands.map(([, , top]) => top)].forEach((y) => line(leftRail - 0.17, y, x - 0.06, y));
  for (const [key, bottom, top] of bands) {
    tag(key, leftRail - 0.24, (bottom + top) / 2, 1);
  }

  line(innerRail, 0, innerRail, beamClearance);
  line(outerRail, 0, outerRail, itStoreyHeight);
  line(rightEdge + 0.06, 0, outerRail + 0.19, 0);
  line(rightEdge + 0.06, beamClearance, innerRail + 0.19, beamClearance);
  line(rightEdge + 0.06, itStoreyHeight, outerRail + 0.19, itStoreyHeight);
  const beamTagY = beamClearance * 0.38;
  const storeyTagY = itStoreyHeight * 0.63;
  line(innerRail, beamTagY, outerRail + 0.18, beamTagY);
  line(outerRail, storeyTagY, outerRail + 0.18, storeyTagY);
  tag('beam', rightLabelX, beamTagY, 0);
  tag('storey', rightLabelX, storeyTagY, 0);

  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(segments, 3));
  const material = new THREE.LineBasicMaterial({ color: 0x3c6190, toneMapped: false });
  group.add(new THREE.LineSegments(geometry, material));
  return {
    group,
    labels,
    floorLabelPosition: new THREE.Vector3(rightLabelX * metre, -0.25 * metre, nearZ * metre),
    alignLabels(fromRear) {
      alignment.forEach(({ object, align }) => { object.center.x = fromRear ? 1 - align : align; });
    },
    setDark(dark) { material.color.setHex(dark ? 0x9ec7f0 : 0x3c6190); },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

export function updatePodItDimensions(labels, summary, note, t, formatHeight) {
  const items = [...bands, ...heights];
  summary.replaceChildren(...items.map(([key, bottom, top]) => {
    const name = t(`model.itDimensions.${key}`);
    const size = formatHeight(top - bottom);
    if (labels?.has(key)) labels.get(key).textContent = `${name} ${size}`;
    const item = document.createElement('div');
    const term = document.createElement('dt');
    term.textContent = name;
    const value = document.createElement('dd');
    value.textContent = size;
    item.append(term, value);
    return item;
  }));
  note.textContent = t('model.itDimensions.trayLevels', {
    zero: formatHeight(0),
    fiber: formatHeight(fiberTrayLevel),
    lower: formatHeight(powerTrayLevels[0]),
    upper: formatHeight(powerTrayLevels[1]),
    buffer: formatHeight(beamClearance - fireReturnTop),
  });
}
