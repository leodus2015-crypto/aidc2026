import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { podHydraulicSkid, podFanWallUnit } from './wuhu-pod-layout.js?rev=stack-two-cards';
import { COLOR, createPowerEquipment } from '../../js/ai-dc-power-equipment.js?rev=shared-models';

// Bake the pieces of each shared device into one geometry per material for instancing.
export function bakeEquipment(group) {
  group.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(group);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const normalize = new THREE.Matrix4().makeScale(1 / size.x, 1 / size.y, 1 / size.z)
    .multiply(new THREE.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z));
  const surfaces = new Map();
  group.traverse((part) => {
    if (!part.isMesh) return;
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    geometry.deleteAttribute('uv');
    geometry.applyMatrix4(part.matrixWorld).applyMatrix4(normalize);
    const pieces = surfaces.get(part.material) ?? [];
    pieces.push(geometry);
    surfaces.set(part.material, pieces);
    part.geometry.dispose();
  });
  return [...surfaces].map(([material, pieces]) => {
    const geometry = mergeGeometries(pieces);
    pieces.forEach((piece) => piece.dispose());
    return { geometry, material };
  });
}

export function createWuhuEquipment() {
  const shared = createPowerEquipment({ outlines: false });
  const { materials, slab, cabinetDetails, upsCabinets, transformerCore, batteryCabinets,
    mediumVoltageBays, decorateInRowCooling, rackPowerAndCooling, rackFrontTrays } = shared;
  const library = new Map();
  const basic = (color) => new THREE.MeshBasicMaterial({ color });
  const standard = (color) => new THREE.MeshStandardMaterial({ color, metalness: 0.2, roughness: 0.52 });
  const teal = standard(0x258883);
  const supply = standard(0x188cbd);
  const returnLine = standard(0xd06d49);
  const indicator = basic(0x4adec0);
  const mvGreen = standard(0x267249);
  const powerRed = standard(0xc8202a);

  function block(group, material, size, position, angle = 0) {
    const part = slab(...size, material);
    part.position.set(...position);
    part.rotation.y = angle;
    group.add(part);
    return part;
  }

  function cylinder(group, material, diameter, length, position, axis = 'y') {
    const part = new THREE.Mesh(new THREE.CylinderGeometry(diameter / 2, diameter / 2, length, 12), material);
    part.position.set(...position);
    if (axis === 'x') part.rotation.z = Math.PI / 2;
    if (axis === 'z') part.rotation.x = Math.PI / 2;
    group.add(part);
  }

  function lineup(group, width, height, depth, count, color) {
    block(group, materials.white, [width, height, depth], [0, 0, 0]);
    cabinetDetails(group, count, width, height, depth, color);
    block(group, materials.dark, [width, 0.18, depth], [0, -height / 2, 0]);
  }

  function roofCooler(group) {
    block(group, materials.white, [3.1, 2, 4.2], [0, 0, 0]);
    block(group, materials.dark, [3.14, 0.18, 4.24], [0, 1, 0]);
    for (const z of [-1, 1]) {
      cylinder(group, materials.frame, 1.68, 0.12, [0, 1.12, z]);
      cylinder(group, materials.black, 1.48, 0.12, [0, 1.19, z]);
      cylinder(group, materials.frame, 0.3, 0.14, [0, 1.25, z]);
      for (const angle of [0, Math.PI / 3, 2 * Math.PI / 3]) {
        block(group, materials.frame, [1.39, 0.04, 0.16], [0, 1.26, z], angle);
      }
    }
    for (const x of [-1.56, 1.56]) {
      for (let y = -0.7; y < 0.8; y += 0.24) {
        block(group, materials.dark, [0.06, 0.085, 3.86], [x, y, 0]);
      }
    }
  }

  function podCoolingTower(group) {
    block(group, materials.frame, [4.15, 0.18, 6.8], [0, 0.09, 0]);
    block(group, materials.white, [4, 3.6, 6.64], [0, 1.98, 0]);
    block(group, materials.dark, [4.08, 0.16, 6.72], [0, 3.78, 0]);
    const cells = [-2.2, 0, 2.2];
    for (const z of cells) {
      // Three cells with two banks of intake louvers on each side.
      for (const x of [-2, 2]) {
        for (const y of [1.11, 2.72]) {
          block(group, materials.frame, [0.065, 1.49, 2.04], [x, y, z]);
          block(group, materials.black, [0.068, 1.32, 1.89], [x * 1.011, y, z]);
          for (let i = -4; i <= 4; i++) {
            block(group, materials.dark, [0.11, 0.058, 1.89], [x * 1.023, y + i * 0.137, z]);
          }
        }
      }
      cylinder(group, materials.frame, 1.99, 0.63, [0, 4.12, z]);
      cylinder(group, materials.dark, 2.02, 0.11, [0, 4.47, z]);
      cylinder(group, materials.black, 1.78, 0.035, [0, 4.53, z]);
      for (const angle of [0, Math.PI / 3, 2 * Math.PI / 3]) {
        block(group, materials.frame, [1.58, 0.036, 0.15], [0, 4.57, z], angle);
      }
      cylinder(group, materials.white, 0.32, 0.08, [0, 4.61, z]);
    }
    // Maintenance rail, ladder and the two water connections at the front.
    for (const x of [-1.89, 1.89]) {
      for (const z of [-3.21, -1.6, 0, 1.6, 3.21]) {
        cylinder(group, materials.frame, 0.065, 1.3, [x, 4.46, z]);
      }
      for (const y of [4.51, 5.12]) cylinder(group, materials.frame, 0.06, 6.42, [x, y, 0], 'z');
    }
    for (const z of [-3.21, 3.21]) {
      for (const y of [4.51, 5.12]) cylinder(group, materials.frame, 0.06, 3.78, [0, y, z], 'x');
    }
    for (const x of [1.10, 1.57]) {
      cylinder(group, materials.frame, 0.07, 3.65, [x, 2.02, 3.29]);
    }
    for (let i = 0; i < 12; i++) {
      cylinder(group, materials.frame, 0.055, 0.47, [1.335, 0.35 + i * 0.29, 3.29], 'x');
    }
    cylinder(group, materials.frame, 0.34, 0.16, [-0.46, 0.34, 3.32], 'z');
    cylinder(group, materials.frame, 0.34, 0.16, [0.46, 0.50, 3.32], 'z');
  }

  function podBatteryRoom(group) {
    block(group, materials.dark, [6.48, 0.12, 5.43], [0, 0.06, 0]);
    block(group, materials.white, [6.09, 2.61, 0.12], [0, 1.40, -2.47]);
    for (const x of [-3, 3]) {
      block(group, materials.white, [0.13, 2.61, 4.92], [x, 1.4, 0]);
      block(group, materials.dark, [0.042, 1.79, 0.86], [x * 1.026, 1.01, 1.24]);
      block(group, materials.frame, [0.05, 0.05, 0.20], [x * 1.035, 1.01, 1.45]);
      block(group, materials.dark, [0.055, 0.47, 1.20], [x * 1.031, 2.29, -1.48]);
      for (const y of [2.14, 2.24, 2.34, 2.44]) {
        block(group, materials.frame, [0.06, 0.034, 1.09], [x * 1.041, y, -1.48]);
      }
    }
    // Leave the viewer-facing wall open so the two cabinet rows remain visible.
    for (const x of [-2.95, 0, 2.95]) {
      block(group, materials.frame, [0.18, 2.64, 0.18], [x, 1.4, 2.43]);
    }
    block(group, materials.frame, [6.04, 0.19, 0.15], [0, 2.63, 2.43]);
    for (const z of [-1.36, 1.36]) {
      const pitch = Math.sign(z) * 0.14;
      block(group, materials.dark, [6.5, 0.12, 2.75], [0, 2.94, z]).rotation.x = pitch;
      for (let i = -8; i <= 8; i++) {
        block(group, materials.frame, [0.026, 0.035, 2.72], [i * 0.36, 3.003, z]).rotation.x = pitch;
      }
    }
    block(group, materials.frame, [6.5, 0.07, 0.16], [0, 3.165, 0]);
    for (const z of [-1.76, 0.34]) {
      for (const rail of [-0.14, 0.14]) {
        block(group, materials.frame, [5.53, 0.09, 0.04], [0, 2.32, z + rail]);
      }
      for (let i = -8; i <= 8; i++) {
        block(group, materials.frame, [0.032, 0.04, 0.28], [i * 0.32, 2.32, z]);
      }
    }
  }

  function podBattery(group) {
    block(group, materials.dark, [0.89, 0.10, 0.92], [0, 0.05, 0]);
    block(group, materials.black, [0.87, 1.87, 0.89], [0, 1.035, 0]);
    for (const x of [-0.39, 0.39]) {
      block(group, materials.frame, [0.037, 1.76, 0.028], [x, 1.04, 0.45]);
    }
    for (let i = 0; i < 8; i++) {
      const y = 0.29 + i * 0.17;
      block(group, materials.dark, [0.70, 0.137, 0.026], [0, y, 0.45]);
      block(group, materials.frame, [0.14, 0.022, 0.014], [-0.21, y, 0.47]);
    }
    block(group, indicator, [0.102, 0.047, 0.012], [0.25, 1.76, 0.47]);
  }

  const hexBlue = standard(0x1f6ea8);
  const condenser = standard(0x3f8f4c);
  const secondary = standard(0xd4a12a);

  function flange(group, material, diameter, position, axis = 'y') {
    cylinder(group, material, diameter, 0.06, position, axis);
    cylinder(group, materials.frame, diameter * 1.28, 0.03, position, axis);
  }

  function plateExchanger(group, x, z, width, height, depth) {
    block(group, hexBlue, [0.14, height, depth], [x - width / 2, height / 2, z]);
    block(group, hexBlue, [0.14, height, depth], [x + width / 2, height / 2, z]);
    for (let i = -5; i <= 5; i++) {
      block(group, materials.dark, [width - 0.2, height - 0.18, 0.04], [x, height / 2, z + i * depth / 12]);
    }
    for (const y of [0.22, height - 0.22]) {
      cylinder(group, materials.orange, 0.05, width + 0.18, [x, y, z - depth * 0.32], 'x');
      cylinder(group, materials.orange, 0.05, width + 0.18, [x, y, z + depth * 0.32], 'x');
    }
  }

  // Framed hydraulic module: large primary loops, plate HEX, pumps and tank (figs 8-6 / 8-22).
  function pumpSkid(group) {
    const width = 5.4;
    const depth = 3.6;
    const height = 3.2;
    block(group, materials.dark, [width, 0.14, depth], [0, 0.07, 0]);
    for (const x of [-width / 2 + 0.08, width / 2 - 0.08]) {
      for (const z of [-depth / 2 + 0.08, depth / 2 - 0.08]) {
        block(group, materials.frame, [0.12, height, 0.12], [x, height / 2, z]);
      }
      for (const y of [height * 0.48, height - 0.08]) {
        block(group, materials.frame, [0.1, 0.1, depth - 0.1], [x, y, 0]);
      }
    }
    for (const z of [-depth / 2 + 0.08, depth / 2 - 0.08]) {
      for (const y of [height * 0.48, height - 0.08]) {
        block(group, materials.frame, [width - 0.1, 0.1, 0.1], [0, y, z]);
      }
    }
    for (const x of [-1.55, 0, 1.55]) {
      block(group, materials.frame, [0.1, 0.1, depth - 0.2], [x, height - 0.08, 0]);
    }

    plateExchanger(group, -1.55, -0.15, 1.15, 2.35, 1.55);
    plateExchanger(group, 0.05, -0.15, 1.15, 2.35, 1.55);

    for (const [x, pipe] of [[-1.55, supply], [0.05, returnLine], [1.55, condenser]]) {
      block(group, materials.dark, [0.92, 0.18, 0.92], [x, 0.22, 1.15]);
      cylinder(group, materials.black, 0.58, 0.72, [x, 0.72, 1.15]);
      cylinder(group, pipe, 0.42, 0.55, [x, 1.18, 1.15], 'z');
      flange(group, pipe, 0.48, [x, 1.18, 0.78], 'z');
    }

    // Large insulated primary headers and U-loops filling the upper half of the frame.
    for (const [y, pipe, diameter] of [
      [2.35, supply, 0.42], [2.72, returnLine, 0.38], [2.05, condenser, 0.32], [2.55, secondary, 0.28],
    ]) {
      cylinder(group, pipe, diameter, width - 0.7, [0, y, -1.15], 'x');
      cylinder(group, pipe, diameter, width - 0.7, [0, y, 0.35], 'x');
    }
    for (const x of [-2.05, -0.55, 0.95, 2.05]) {
      cylinder(group, supply, 0.36, 1.55, [x, 1.55, -1.15]);
      cylinder(group, returnLine, 0.32, 1.35, [x + 0.22, 1.65, 0.35]);
      flange(group, materials.frame, 0.4, [x, 2.35, -1.15]);
      cylinder(group, secondary, 0.18, 0.55, [x, 2.95, -1.15]);
    }
    for (const x of [-1.9, 0.2, 1.9]) {
      cylinder(group, supply, 0.34, 1.5, [x, 2.35, -0.4], 'z');
      cylinder(group, returnLine, 0.3, 1.2, [x + 0.28, 2.72, 0], 'z');
    }

    // Modular stainless tank bay on the service end.
    block(group, materials.frame, [1.35, 2.05, 1.55], [2.0, 1.15, -0.85]);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        block(group, materials.white, [0.38, 0.46, 0.46],
          [1.52 + col * 0.4, 0.45 + row * 0.5, -1.25 + (row % 2) * 0.08]);
      }
    }
    block(group, materials.black, [0.72, 1.85, 0.55], [2.15, 1.05, 1.25]);
    block(group, materials.screen, [0.28, 0.16, 0.02], [2.15, 1.55, 1.54]);
    block(group, indicator, [0.12, 0.05, 0.015], [2.35, 1.72, 1.54]);
  }

  function podPumpSkid(group) {
    const { width, depth, height, portOffset, portZ } = podHydraulicSkid;
    const frameTop = height - 0.52;
    const frame = materials.frame;
    block(group, frame, [width, 0.14, depth], [0, 0.07, 0]);
    for (const z of [-depth / 2 + 0.065, depth / 2 - 0.065]) {
      block(group, frame, [width, 0.13, 0.13], [0, frameTop - 0.065, z]);
      for (const x of [-3.93, -1.62, 1.62, 3.93]) {
        block(group, frame, [0.13, frameTop, 0.13], [x, frameTop / 2, z]);
      }
    }
    for (const x of [-3.93, -1.62, 0, 1.62, 3.93]) {
      block(group, frame, [0.13, 0.13, depth - 0.26], [x, frameTop - 0.065, 0]);
    }

    // The heat exchanger and pump bays present their service faces to the aisle.
    plateExchanger(group, -2.68, 0.15, 1.94, 2.67, 2.55);
    for (const y of [0.52, 1.28, 2.08]) {
      cylinder(group, powerRed, 0.058, 2.04, [-2.68, y, 1.48], 'x');
    }
    block(group, materials.white, [0.80, 1.83, 0.60], [3.35, 1.06, 1.49]);
    block(group, materials.screen, [0.40, 0.28, 0.025], [3.35, 1.44, 1.80]);
    for (const x of [3.14, 3.35, 3.56]) {
      cylinder(group, indicator, 0.056, 0.04, [x, 1.12, 1.80], 'z');
    }
    block(group, frame, [1.92, 2.35, 1.66], [2.87, 1.33, -0.90]);
    for (const x of [2.49, 3.25]) {
      for (const y of [0.62, 1.39, 2.16]) {
        block(group, materials.white, [0.71, 0.70, 0.07], [x, y, -0.05]);
      }
    }

    // Four rounded primary branches terminate at the overhead header takeoffs.
    function elbowRun(material, points, diameter) {
      const vertices = points.map((p) => new THREE.Vector3(...p));
      const path = new THREE.CurvePath();
      let start = vertices[0];
      for (let i = 1; i < vertices.length - 1; i++) {
        const v = vertices[i];
        const before = v.clone().lerp(vertices[i - 1], 0.32 / v.distanceTo(vertices[i - 1]));
        const after = v.clone().lerp(vertices[i + 1], 0.32 / v.distanceTo(vertices[i + 1]));
        path.add(new THREE.LineCurve3(start, before));
        path.add(new THREE.QuadraticBezierCurve3(before, v, after));
        start = after;
      }
      path.add(new THREE.LineCurve3(start, vertices.at(-1)));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 48, diameter / 2, 14, false), material));
    }
    for (const [side, z] of [[-1, -portZ], [1, portZ]]) {
      const pipes = side < 0 ? [returnLine, secondary] : [hexBlue, condenser];
      for (const [i, sign] of [-1, 1].entries()) {
        const x = sign * portOffset;
        const motorZ = side * 0.45;
        const y = 0.70;
        const pipe = pipes[i];
        block(group, materials.dark, [1.20, 0.18, 0.80], [x, 0.25, motorZ]);
        cylinder(group, materials.dark, 0.62, 0.56, [x, y, motorZ]);
        cylinder(group, teal, 0.47, 0.70, [x, 1.32, motorZ]);
        elbowRun(pipe, [[x, y, motorZ], [x, y, z], [x, height - 0.03, z]], 0.48);
        for (const level of [1.10, 2.82, height - 0.03]) flange(group, pipe, 0.54, [x, level, z]);
        cylinder(group, frame, 0.11, 0.27, [x + 0.30, 1.48, z], 'x');
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.021, 6, 14), hexBlue);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(x + 0.44, 1.48, z);
        group.add(wheel);
      }
    }
  }

  // Huawei TMU liquid-cooling CDU: black cabinet, HMI, status LEDs and top pipe stubs.
  function huaweiTmu(group) {
    const width = 0.9;
    const depth = 1.2;
    const height = 2.0;
    const front = depth / 2;
    block(group, materials.dark, [width + 0.04, 0.08, depth + 0.04], [0, 0.04, 0]);
    block(group, materials.black, [width, height - 0.08, depth], [0, height / 2, 0]);
    block(group, materials.dark, [width - 0.04, height - 0.22, 0.03], [0, height / 2, front - 0.01]);
    block(group, materials.black, [0.34, 0.2, 0.03], [-0.16, height - 0.32, front + 0.01]);
    block(group, materials.screen, [0.26, 0.14, 0.015], [-0.16, height - 0.31, front + 0.03]);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 6; col++) {
        const lamp = col % 2 ? materials.orange : indicator;
        block(group, lamp, [0.035, 0.028, 0.012],
          [0.08 + col * 0.055, height - 0.42 - row * 0.07, front + 0.02]);
      }
    }
    for (const y of [0.55, 0.95, 1.35]) {
      block(group, materials.frame, [0.05, 0.09, 0.03], [0.28, y, front + 0.02]);
    }
    for (const x of [-width / 2 + 0.04, width / 2 - 0.04]) {
      block(group, materials.dark, [0.035, height - 0.35, 0.55], [x, height / 2, -0.05]);
      for (let i = 0; i < 8; i++) {
        block(group, materials.frame, [0.045, 0.04, 0.5], [x * 1.02, 0.35 + i * 0.18, -0.05]);
      }
    }
    for (const [x, pipe] of [[-0.22, supply], [0.22, returnLine]]) {
      cylinder(group, pipe, 0.12, 0.28, [x, height - 0.02, -0.18]);
      flange(group, pipe, 0.14, [x, height + 0.12, -0.18]);
      cylinder(group, materials.black, 0.045, 0.35, [x * 0.45, height + 0.08, 0.22]);
    }
    cylinder(group, secondary, 0.08, 0.22, [0, height - 0.02, 0.28]);
    flange(group, secondary, 0.1, [0, height + 0.1, 0.28]);
  }

  function podMediumVoltage(group) {
    const pitch = 0.88;
    const front = 0.575;
    block(group, materials.frame, [8.8, 0.09, 1.15], [0, 0.045, 0]);
    // Reserve feeder, four feeders, PT, bus tie, generator incomer, utility incomer, DC panel.
    for (let i = 0; i < 10; i++) {
      const x = (i - 4.5) * pitch;
      const dc = i === 9;
      const breakerY = i === 5 ? 0.83 : 1.05;
      block(group, materials.white, [0.86, 2.19, 1.13], [x, 1.185, 0]);
      block(group, dc ? materials.dark : mvGreen, [0.85, 0.045, 0.029], [x, 2.19, front]);
      if (dc) {
        block(group, materials.frame, [0.64, 1.91, 0.036], [x, 1.14, front]);
        block(group, materials.black, [0.38, 0.26, 0.022], [x, 1.79, front + 0.024]);
        block(group, materials.screen, [0.28, 0.17, 0.008], [x, 1.8, front + 0.038]);
        for (const offset of [-0.15, 0, 0.15]) {
          block(group, materials.dark, [0.1, 0.26, 0.021], [x + offset, 1.43, front + 0.024]);
          block(group, materials.orange, [0.072, 0.035, 0.014], [x + offset, 1.17, front + 0.026]);
        }
        continue;
      }
      for (const y of [0.62, 1.62]) block(group, materials.frame, [0.84, 0.024, 0.036], [x, y, front]);
      if (i !== 6) {
        block(group, materials.dark, [0.42, 0.23, 0.035], [x - 0.075, 1.99, front]);
        block(group, materials.screen, [0.17, 0.106, 0.013], [x + 0.015, 2.01, front + 0.023]);
      }
      for (const offset of [-0.22, -0.09, 0.04, 0.17]) {
        block(group, materials.handle, [0.065, 0.058, 0.023], [x + offset, 1.76, front]);
      }
      block(group, materials.green, [0.047, 0.047, 0.022], [x + 0.26, 1.82, front]);
      block(group, materials.orange, [0.086, 0.14, 0.02], [x + 0.265, 1.49, front]);
      block(group, materials.dark, [0.41, 0.42, 0.027], [x - 0.045, breakerY, front]);
      block(group, materials.black, [0.23, 0.094, 0.014], [x - 0.045, breakerY, front + 0.018]);
      block(group, materials.dark, [0.32, 0.097, 0.021], [x - 0.05, 0.43, front]);
      block(group, materials.frame, [0.037, 0.20, 0.024], [x + 0.34, 0.36, front]);
    }
  }

  function powerGrille(group, x, y, front, width, height) {
    block(group, materials.black, [width, height, 0.023], [x, y, front]);
    for (let i = -4; i <= 4; i++) {
      block(group, materials.shell, [width - 0.034, 0.013, 0.011], [x, y + i * height * 0.1, front + 0.012]);
    }
  }

  function podPowerInput(group) {
    block(group, materials.dark, [4.04, 0.11, 1.31], [0, 0.055, 0]);
    block(group, materials.black, [4.04, 2.32, 1.30], [0, 1.27, 0]);
    // Enclosed 3,150 kVA transformer, incoming switchgear and bus-tie cabinet.
    for (const [x, width] of [[-1.12, 1.72], [0.23, 0.92], [1.36, 1.22]]) {
      block(group, materials.dark, [width, 2.18, 0.034], [x, 1.27, 0.655]);
      powerGrille(group, x, 1.66, 0.681, width - 0.13, 0.40);
      powerGrille(group, x, 0.42, 0.681, width - 0.13, 0.23);
      block(group, materials.frame, [0.034, 0.19, 0.021], [x + width / 2 - 0.09, 1.11, 0.69]);
      block(group, materials.orange, [0.09, 0.09, 0.014], [x - 0.12, 1.11, 0.681]).rotation.z = Math.PI / 4;
    }
    block(group, powerRed, [4.02, 0.075, 0.029], [0, 1.98, 0.684]);
  }

  function podUps(group) {
    block(group, materials.dark, [4.32, 0.11, 1.23], [0, 0.055, 0]);
    block(group, materials.black, [4.32, 2.02, 1.21], [0, 1.12, 0]);
    // Five parallel 600 kVA UPS cabinets and one bypass/emergency cabinet.
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 0.72;
      block(group, materials.dark, [0.69, 1.88, 0.034], [x, 1.11, 0.613]);
      powerGrille(group, x, 1.24, 0.641, 0.57, 0.34);
      powerGrille(group, x, 0.40, 0.641, 0.57, 0.21);
      block(group, materials.black, [0.18, 0.081, 0.017], [x - 0.08, 1.78, 0.64]);
      block(group, indicator, [0.101, 0.025, 0.01], [x - 0.08, 1.78, 0.651]);
      block(group, materials.frame, [0.025, 0.19, 0.02], [x + 0.27, 0.89, 0.641]);
      if (i === 5) {
        for (const dx of [-0.11, 0, 0.11]) {
          block(group, materials.frame, [0.068, 0.068, 0.026], [x + dx, 0.84, 0.65]);
        }
      }
    }
    block(group, powerRed, [4.30, 0.074, 0.024], [0, 1.57, 0.645]);
  }

  function computeRack(group) {
    block(group, materials.black, [2.55, 4.7, 2.5], [0, 0, 0]);
    rackPowerAndCooling(group, 1.295, 1);
    rackFrontTrays(group, 1.295, 1);
    for (const x of [-1.26, 1.26]) block(group, materials.frame, [0.065, 4.56, 0.1], [x, 0, 1.29]);
  }

  function podFanWall(group) {
    const { width, depth, height } = podFanWallUnit;
    const front = depth / 2;
    block(group, materials.frame, [width, height, depth - 0.12], [0, height / 2, -0.02]);
    block(group, materials.dark, [width - 0.10, height - 0.16, 0.04], [0, height / 2, front - 0.08]);
    // Rear coil/filter louvers and the two-by-two EC fan face used in the EHU view.
    for (let i = 0; i < 17; i++) {
      block(group, materials.shell, [width - 0.12, 0.07, 0.04], [0, 0.18 + i * 0.13, -front + 0.02]);
    }
    for (const x of [-width / 4, width / 4]) {
      for (const y of [height / 4, height * 0.75]) {
        cylinder(group, materials.black, 1.02, 0.04, [x, y, front - 0.057], 'z');
        for (let blade = 0; blade < 7; blade++) {
          const angle = blade * Math.PI * 2 / 7;
          const vane = block(group, materials.frame, [0.32, 0.14, 0.04],
            [x + 0.29 * Math.cos(angle), y + 0.29 * Math.sin(angle), front - 0.031]);
          vane.rotation.z = angle - 0.36;
        }
        cylinder(group, materials.shell, 0.22, 0.055, [x, y, front - 0.03], 'z');
        for (const radius of [0.30, 0.49]) {
          const guard = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.018, 6, 32), materials.shell);
          guard.position.set(x, y, front - 0.018);
          group.add(guard);
        }
      }
    }
  }

  const builders = {
    podFanWall,
    outdoor: roofCooler,
    battery: (group) => batteryCabinets(group),
    podCoolingTower,
    podBatteryRoom,
    podBattery,
    podPumpSkid,
    podMediumVoltage,
    podPowerInput,
    podUps,
    air: (group) => {
      block(group, materials.white, [1.15, 4.7, 2.5], [0, 0, 0]);
      decorateInRowCooling(group, 1);
    },
    cdu: huaweiTmu,
    hydraulic: pumpSkid,
    medium: (group) => mediumVoltageBays(group),
    ups: (group) => {
      block(group, materials.white, [3.1, 4.6, 2.3], [0, 0, 0]);
      upsCabinets(group, 3.1, 4.6, 2.3, COLOR.cyan);
    },
    transformer: (group) => transformerCore(group),
    distribution: (group) => lineup(group, 5.8, 4.2, 2.2, 5, COLOR.green),
    network: (group) => lineup(group, 2.55, 4.7, 2.5, 1, COLOR.cyan),
    compute: computeRack,
  };

  function get(kind) {
    if (!library.has(kind)) {
      const group = new THREE.Group();
      builders[kind](group);
      library.set(kind, bakeEquipment(group));
    }
    return library.get(kind);
  }

  return {
    get,
    dispose() {
      const surfaces = new Set([...Object.values(materials), teal, supply, returnLine, indicator, mvGreen,
        powerRed, hexBlue, condenser, secondary]);
      for (const parts of library.values()) {
        parts.forEach(({ geometry, material }) => {
          geometry.dispose();
          surfaces.add(material);
        });
      }
      surfaces.forEach((surface) => surface.dispose());
    },
  };
}
