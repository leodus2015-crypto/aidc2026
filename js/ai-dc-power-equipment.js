import * as THREE from 'three';

export const COLOR = { blue: 0x2563eb, cyan: 0x00a6b4, green: 0x16a34a, orange: 0xffb020 };

// Geometry only. Each scene owns its materials and handles labels, picking and power state.
export function createPowerEquipment({ outlines = true } = {}) {
  const materials = {
    white: new THREE.MeshStandardMaterial({ color: 0xe8eef4, roughness: 0.52, metalness: 0.38 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x26384b, roughness: 0.42, metalness: 0.5 }),
    black: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.55 }),
    blue: new THREE.MeshStandardMaterial({ color: COLOR.blue, emissive: 0x071f57, emissiveIntensity: 0.62 }),
    cyan: new THREE.MeshStandardMaterial({ color: COLOR.cyan, emissive: 0x023f46, emissiveIntensity: 0.6 }),
    green: new THREE.MeshStandardMaterial({ color: COLOR.green, emissive: 0x064220, emissiveIntensity: 0.45 }),
    orange: new THREE.MeshStandardMaterial({ color: COLOR.orange, emissive: 0x663600, emissiveIntensity: 0.56 }),
    floor: new THREE.MeshStandardMaterial({ color: 0xdce5ed, roughness: 0.92 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbdd6ed, transparent: true, opacity: 0.1, roughness: 0.2, side: THREE.DoubleSide }),
    blade: new THREE.MeshStandardMaterial({ color: 0x1c2a38, roughness: 0.4, metalness: 0.62 }),
    bladeCpu: new THREE.MeshStandardMaterial({ color: 0x24384c, roughness: 0.42, metalness: 0.55 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x9aafbe, roughness: 0.35, metalness: 0.72 }),
    liquid: new THREE.MeshStandardMaterial({ color: 0x1d8cff, roughness: 0.28, metalness: 0.45, emissive: 0x063a7a, emissiveIntensity: 0.45 }),
    port: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    shell: new THREE.MeshStandardMaterial({ color: 0x3b4752, roughness: 0.3, metalness: 0.64 }),
    handle: new THREE.MeshStandardMaterial({ color: 0x1a2229, roughness: 0.28, metalness: 0.72 }),
    status: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.85, roughness: 0.28 }),
    screen: new THREE.MeshStandardMaterial({ color: 0x0a3a62, emissive: 0x1569a8, emissiveIntensity: 0.82, roughness: 0.22 }),
    widget: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.7, roughness: 0.24 }),
    led: new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.05, roughness: 0.2 }),
  };
  const edgeMat = outlines ? new THREE.LineBasicMaterial({ color: 0x8aa1b8, transparent: true, opacity: 0.32 }) : null;

  function box(w, h, d, mat = materials.white) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    if (outlines && mat !== materials.floor && mat !== materials.glass) {
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 24), edgeMat);
      edges.renderOrder = 2;
      m.add(edges);
    }
    return m;
  }

  function slab(w, h, d, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  function cabinetDetails(g, count, w, h, d, screenColor = 0x38bdf8) {
    for (let i = 0; i < count; i += 1) {
      const cw = w / count;
      const x = -w / 2 + cw * (i + 0.5);
      const door = box(cw - 0.06, h - 0.18, 0.055, new THREE.MeshStandardMaterial({ color: 0xdbe4eb, roughness: 0.45, metalness: 0.5 }));
      door.position.set(x, 0, d / 2 + 0.05);
      g.add(door);
      const screen = box(cw * 0.42, 0.42, 0.035, new THREE.MeshBasicMaterial({ color: 0x071827 }));
      screen.position.set(x, h * 0.2, d / 2 + 0.09);
      g.add(screen);
      const glow = box(cw * 0.28, 0.08, 0.012, new THREE.MeshBasicMaterial({ color: screenColor }));
      glow.position.set(x, h * 0.2, d / 2 + 0.115);
      g.add(glow);
      const handle = box(0.045, 0.45, 0.035, materials.dark);
      handle.position.set(x + cw * 0.33, -h * 0.1, d / 2 + 0.1);
      g.add(handle);
    }
  }

  function addLiquidPipe(parent, x, y, z, height) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, height, 10), materials.liquid);
    pipe.position.set(x, y, z);
    parent.add(pipe);
    return pipe;
  }

  function decorateInRowCooling(cooling, facing) {
    const hx = 0.575;
    const hz = 1.25;
    for (const side of [-1, 1]) {
      for (let y = -1.85; y < 1.85; y += 0.22) {
        const grille = slab(0.92, 0.09, 0.05, materials.dark);
        grille.position.set(0, y, side * (hz + 0.04));
        cooling.add(grille);
      }
    }
    for (const sx of [-1, 1]) {
      const sideX = sx * (hx + 0.04);
      addLiquidPipe(cooling, sideX, -0.05, -0.45, 3.7);
      addLiquidPipe(cooling, sideX, -0.05, 0.45, 3.7);
      const manifold = slab(0.1, 0.55, 1.85, materials.liquid);
      manifold.position.set(sideX, -1.95, 0);
      cooling.add(manifold);
    }
    const header = slab(0.95, 0.28, 2.15, materials.dark);
    header.position.set(0, 2.05, facing * 0.04);
    cooling.add(header);
  }

  function upsCabinets(g, w = 3.1, h = 4.6, d = 2.3, color = 0x38bdf8) {
    cabinetDetails(g, 2, w, h, d, color);
    const screen = box(0.64, 0.5, 0.04, new THREE.MeshBasicMaterial({ color }));
    screen.position.set(0, 0.62, d / 2 + 0.06);
    g.add(screen);
  }

  function batteryCabinets(g, w = 2.8) {
    for (let i = 0; i < 2; i += 1) {
      const cab = box(w / 2 - 0.08, 2.65, 2.15, materials.black);
      cab.position.x = -w / 4 + i * w / 2;
      g.add(cab);
      for (let j = -1; j <= 1; j += 1) {
        const cell = box(w * 0.32, 0.3, 0.05, materials.orange);
        cell.position.set(cab.position.x, j * 0.58, 1.1);
        g.add(cell);
      }
    }
  }

  function mediumVoltageBays(g, { onCabinet, onIndicator } = {}) {
    const width = 5.4;
    const bayWidth = width / 4;
    const frontZ = 1.56;
    ['eq.atsUtility', 'eq.atsGenerator', 'eq.atsControl', 'eq.atsFeeder'].forEach((key, index) => {
      const px = -width / 2 + bayWidth * (index + 0.5);
      const cabinet = box(bayWidth - 0.045, 4.8, 3, materials.white);
      cabinet.position.x = px;
      g.add(cabinet);
      onCabinet?.(cabinet, key);
      const door = box(bayWidth - 0.16, 4.55, 0.055, materials.dark);
      door.position.set(px, 0, frontZ);
      g.add(door);
      // 中压柜分区：上部保护测控，中部手车断路器，下部电缆室。
      for (const y of [-0.8, 0.9]) {
        const divider = box(bayWidth - 0.12, 0.055, 0.065, materials.white);
        divider.position.set(px, y, frontZ + 0.04);
        g.add(divider);
      }
      const relay = box(0.65, 0.5, 0.07, materials.black);
      relay.position.set(px, 1.53, frontZ + 0.06);
      g.add(relay);
      const display = box(0.43, 0.22, 0.025, materials.cyan);
      display.position.set(px, 1.53, frontZ + 0.11);
      g.add(display);
      const breaker = box(0.68, 1.12, 0.09, materials.white);
      breaker.position.set(px, 0.04, frontZ + 0.08);
      g.add(breaker);
      const handle = box(0.36, 0.075, 0.12, materials.black);
      handle.position.set(px, -0.18, frontZ + 0.17);
      g.add(handle);
      const indicator = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), new THREE.MeshBasicMaterial({ color: 0x64748b }));
      indicator.position.set(px, 0.38, frontZ + 0.17);
      g.add(indicator);
      onIndicator?.(indicator.material, index === 0 ? 'utility' : index === 1 ? 'generator' : 'output');
      const warningShape = new THREE.Shape();
      warningShape.moveTo(-0.17, -0.13);
      warningShape.lineTo(0.17, -0.13);
      warningShape.lineTo(0, 0.17);
      warningShape.closePath();
      const warning = new THREE.Mesh(new THREE.ShapeGeometry(warningShape), new THREE.MeshBasicMaterial({ color: 0xffb020, side: THREE.DoubleSide }));
      warning.position.set(px, -1.48, frontZ + 0.05);
      g.add(warning);
      const vent = box(bayWidth - 0.18, 0.13, 1.2, materials.dark);
      vent.position.set(px, 2.45, -0.35);
      g.add(vent);
    });
    const bus = box(width - 0.2, 0.16, 0.16, materials.blue);
    bus.position.set(0, 2.22, -1.3);
    g.add(bus);
  }

  function transformerCore(group) {
    const tank = box(2.9, 2.35, 2.45, new THREE.MeshStandardMaterial({ color: 0x6f8292, roughness: 0.48, metalness: 0.55 }));
    tank.position.y = -0.35;
    group.add(tank);
    for (let i = -1.75; i <= 1.75; i += 0.32) {
      const fin = box(0.075, 2.35, 2.8, materials.dark);
      fin.position.set(i, -0.35, 0);
      group.add(fin);
    }
    for (const x of [-0.95, 0, 0.95]) {
      const bushing = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.2, 12), new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.7 }));
      bushing.position.set(x, 1.45, 0);
      group.add(bushing);
      for (const y of [-0.3, 0, 0.3]) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.08, 12), new THREE.MeshStandardMaterial({ color: 0x9a4f22 }));
        disc.position.set(x, 1.45 + y, 0);
        group.add(disc);
      }
    }
  }

  function rackPowerAndCooling(rack, faceZ, out) {
    const psu = box(2.32, 0.44, 0.12, materials.black);
    psu.position.set(0, 2.02, faceZ);
    rack.add(psu);
    for (let i = -1; i <= 1; i += 1) {
      const vent = slab(0.58, 0.14, 0.04, materials.dark);
      vent.position.set(i * 0.72, 2.02, faceZ + out * 0.08);
      rack.add(vent);
    }
    const cdu = box(2.3, 0.58, 0.16, materials.dark);
    cdu.position.set(0, -2.0, faceZ + out * 0.02);
    rack.add(cdu);
    const cduWindow = slab(1.2, 0.24, 0.04, materials.liquid);
    cduWindow.position.set(-0.32, -2.0, faceZ + out * 0.12);
    rack.add(cduWindow);
    const coupling = slab(0.2, 0.2, 0.16, materials.liquid);
    coupling.position.set(0.86, -2.0, faceZ + out * 0.14);
    rack.add(coupling);
  }

  function rackFrontTrays(rack, aisleZ, facing) {
    for (let i = 0; i < 4; i += 1) {
      const y = 1.18 + i * 0.18;
      const cpu = box(2.28, 0.14, 0.1, materials.bladeCpu);
      cpu.position.set(0, y, aisleZ);
      rack.add(cpu);
      const handle = slab(0.42, 0.035, 0.035, materials.frame);
      handle.position.set(0.72, y, aisleZ + facing * 0.07);
      rack.add(handle);
    }

    for (let i = 0; i < 8; i += 1) {
      const y = -1.38 + i * 0.3;
      const npu = box(2.28, 0.24, 0.11, materials.blade);
      npu.position.set(0, y, aisleZ);
      rack.add(npu);
      const handle = slab(0.62, 0.045, 0.04, materials.frame);
      handle.position.set(0.68, y, aisleZ + facing * 0.08);
      rack.add(handle);
      const led = slab(0.09, 0.035, 0.02, i % 2 === 0 ? materials.cyan : materials.green);
      led.position.set(-0.98, y, aisleZ + facing * 0.08);
      rack.add(led);
    }
  }

  return {
    materials, box, slab, cabinetDetails, upsCabinets, batteryCabinets, mediumVoltageBays,
    transformerCore, addLiquidPipe, decorateInRowCooling, rackPowerAndCooling, rackFrontTrays,
  };
}
