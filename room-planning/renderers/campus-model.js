import * as THREE from 'three';

// Ground coordinates traced from the Jiangbei aerial's visible road junctions and banks.
const site = { x: 48, z: -22, width: 468, depth: 278 };

const lakeScale = Math.sqrt(0.9);
const lakeShore = [
  [-47, 63], [-50, 61], [-46, 59], [-35, 61], [-21, 65], [-8, 65],
  [-2, 61], [-2, 53], [-1, 46], [-4, 38], [1, 32], [0, 25], [3, 15],
  [8, 12], [7, 5], [1, -3], [-3, -20], [3, -34], [11, -42], [34, -45],
  [57, -43], [76, -44], [89, -35], [94, -20], [96, 0], [95, 14],
  [92, 25], [79, 30], [62, 33], [48, 34], [31, 34], [22, 36], [14, 38],
  [12, 42], [16, 50], [17, 57], [18, 64], [16, 68], [12, 70], [0, 70],
  [-11, 70], [-22, 69], [-37, 67],
].map(([x, z]) => [27 + (x - 27) * lakeScale, 14 + (z - 12) * lakeScale]);

const outerWest = [
  [106, -113], [130, -103], [150, -94], [171, -76], [185, -50], [207, -11],
  [219, 15], [224, 40], [223, 60], [213, 100], [207, 111],
];
const outerEast = [
  [190, -151], [197, -109], [204, -76], [212, -50], [226, -21],
  [237, 6], [246, 27], [253, 44], [262, 64], [269, 111],
];

const waterBodies = [
  lakeShore,
  // The narrow ponds behind the upper-left halls are separate from the main lake.
  [[-119, 70], [-130, 62], [-140, 56], [-131, 55], [-119, 59], [-120, 51],
    [-118, 43], [-115, 38], [-124, 28], [-118, 24], [-114, 20], [-119, 12],
    [-130, 3], [-122, -2], [-104, 4], [-101, 13], [-105, 22], [-101, 30],
    [-103, 42], [-104, 54], [-103, 62], [-102, 68]],
  [[-96, -11], [-110, -20], [-108, -32], [-115, -46], [-116, -56],
    [-129, -66], [-125, -70], [-112, -61], [-105, -50], [-101, -37], [-95, -26]],
  [[-125, -74], [-140, -79], [-151, -91], [-150, -104], [-164, -121],
    [-162, -137], [-147, -124], [-138, -106], [-137, -93], [-130, -83]],
  // A continuous waterway follows the bends between the two perimeter roads.
  [[173, -106], [182, -91], [190, -75], [197, -50], [211, -20], [222, 6],
    [229, 27], [232, 51], [229, 72], [219, 112], [259, 112], [253, 76],
    [244, 51], [237, 27], [228, 6], [219, -20], [204, -50], [199, -75],
    [190, -99], [180, -112]],
];

const sharedHall = { w: 30, d: 17, h: 13.2, facade: 'shared' };
const a01RoofEquipmentPlan = { w: 26, d: 16 };

const halls = [
  { ...sharedHall, x: 38, z: 64, marker: '2d' },
  { ...sharedHall, x: 77, z: 79, marker: '3d' },
  { ...sharedHall, x: 77, z: 46.5 },
  // Three lakeside halls and two stepped back toward the upper end of the plot.
  { ...sharedHall, x: -31, z: 47, planned: true },
  { ...sharedHall, x: -26, z: 24, planned: true },
  { ...sharedHall, x: -24, z: 1, planned: true },
  { ...sharedHall, x: -70, z: 35, planned: true },
  { ...sharedHall, x: -67, z: 11, planned: true },
  { x: -34, z: -56, w: 24, d: 14, h: 9, planned: true },
  { x: -28, z: -75, w: 24, d: 13, h: 9, planned: true },
  { x: 54, z: -66, w: 27, d: 15, h: 9, planned: true },
  { x: 48, z: -86, w: 26, d: 14, h: 8.8, planned: true },
  // Across the right-hand avenue: rear pair, then a foreground two-by-two group, shown as planned volumes.
  { x: 160, z: -15, w: 27, d: 15, h: 8.8, planned: true },
  { x: 159, z: 8, w: 28, d: 15, h: 9.2, planned: true },
  { x: 143, z: 39, w: 27, d: 14, h: 9.4, planned: true },
  { x: 140, z: 67, w: 29, d: 15, h: 9.2, planned: true },
  { x: 192, z: 38.5, w: 27, d: 15, h: 9.4, planned: true },
  { x: 191.5, z: 67, w: 28, d: 15, h: 9.6, planned: true },
];

const auxiliary = [
  { x: 134, z: -14, w: 11, d: 7 },
  { x: 130, z: 8, w: 9, d: 7 },
  { x: 146, z: 23, w: 12, d: 5 },
  { x: 163, z: 76, w: 8, d: 5 },
  { x: 200, z: 30, w: 13, d: 5 },
  { x: 4, z: -65, w: 12, d: 8 },
];

const roads = [
  { points: [[-179, 100], [213, 100]], width: 13 },
  { points: [[106, 112], [106, -155]], width: 14 },
  { points: [[-137, -13], [-55, -13], [4, -48], [278, -48]], width: 9 },
  { points: [[-98, 100], [-96, 52], [-95, 23], [-97, -13], [-98, -62], [-121, -141]], width: 6 },
  { points: [[-176, 51], [-133, 43], [-119, 35], [-134, -5], [-171, -66]], width: 7 },
  { points: [[-182, -64], [-138, -70], [-54, -91], [106, -117], [265, -130]], width: 8 },
  { points: outerWest, width: 9, curved: true },
  { points: outerEast, width: 9, curved: true },
  { points: [[253, 44], [278, 44]], width: 7 },
];

const drives = [
  { points: [[122, -27], [136, -27], [136, 22], [184, 22], [184, -24]], width: 2.5 },
  { points: [[114, 24], [174, 24], [214, 24], [214, 82], [119, 82]], width: 3.2 },
  { points: [[170, 100], [170, 24]], width: 3.2 },
  { points: [[119, 52.5], [214, 52.5]], width: 2.6 },
  { points: [[-4, 33], [16, 39]], width: 2.5, bridge: true },
];

export const hallMarkers = halls.filter(({ marker }) => marker).map(({ x, z, h, marker }) => ({
  x, z, marker, h: h + 4.8,
}));

const palette = {
  graphite: 0x4b5358,
  charcoal: 0x373e42,
  silver: 0xb9c0c1,
  porcelain: 0xd7dadd,
  roof: 0xb3bbbc,
  coping: 0xe1e3df,
  glass: 0x3f6473,
  glassLight: 0x6b8894,
  grille: 0x29363c,
  concrete: 0xb5b7aa,
  asphalt: 0x474f51,
};

function seededRandom() {
  let seed = 93;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvasTexture(size, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function lawnTexture() {
  const random = seededRandom();
  return canvasTexture(512, (ctx, size) => {
    ctx.fillStyle = '#64804d';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 2300; i++) {
      const x = random() * size;
      const y = random() * size;
      const radius = 2 + random() * 13;
      const patch = ctx.createRadialGradient(x, y, 0, x, y, radius);
      patch.addColorStop(0, i % 2 ? '#283e201e' : '#bdb37832');
      patch.addColorStop(1, '#00000000');
      ctx.fillStyle = patch;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    for (let i = 0; i < 11000; i++) {
      ctx.fillStyle = i % 2 ? '#bac68c24' : '#253b263b';
      ctx.fillRect(random() * size, random() * size, 1.4, 0.8);
    }
  });
}

function waterTexture(points, bounds, textureSize) {
  const random = seededRandom();
  return canvasTexture(textureSize, (ctx, size) => {
    const width = bounds.max.x - bounds.min.x;
    const depth = bounds.max.y - bounds.min.y;
    const gradient = ctx.createLinearGradient(0, 0, size, size);
    gradient.addColorStop(0, '#477b79');
    gradient.addColorStop(0.45, '#31666c');
    gradient.addColorStop(1, '#2e555e');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    ctx.beginPath();
    points.forEach(({ x, y }, index) => {
      const u = (x - bounds.min.x) / width * size;
      const v = (bounds.max.y - y) / depth * size;
      if (index === 0) ctx.moveTo(u, v);
      else ctx.lineTo(u, v);
    });
    ctx.closePath();
    [[64, '#7c918351'], [33, '#8ba08790'], [10, '#a7af88aa']].forEach(([widthPx, color]) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = widthPx;
      ctx.stroke();
    });
    for (let i = 0; i < size * 11; i++) {
      const x = random() * size;
      const y = random() * size;
      const length = 1 + random() * 10;
      ctx.strokeStyle = i % 2 ? '#b7d8ca29' : '#25414735';
      ctx.lineWidth = 0.65 + random() * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + length / 2, y - 1.8, x + length, y - 0.9);
      ctx.stroke();
    }
  });
}

function createBatch() {
  const cube = new THREE.BoxGeometry();
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 16);
  const fanRim = new THREE.RingGeometry(0.72, 1, 24).rotateX(-Math.PI / 2);
  const cone = new THREE.ConeGeometry(1, 1, 9);
  const crown = new THREE.IcosahedronGeometry(1, 1);
  const groups = new Map();
  const transform = new THREE.Object3D();
  const presets = {
    glass: { color: palette.glass, roughness: 0.24, metalness: 0.13 },
    glassLight: { color: palette.glassLight, roughness: 0.28, metalness: 0.12 },
    metal: { color: 0x909b9d, roughness: 0.42, metalness: 0.2 },
    curtainGlass: { color: 0x354650, roughness: 0.28, metalness: 0.16 },
  };

  function add(geometry, x, z, width, depth, height, color, base = 0, angle = 0, shadow = true) {
    const key = [geometry.id, color, shadow].join('/');
    if (!groups.has(key)) {
      const material = new THREE.MeshStandardMaterial(presets[color] || { color, roughness: 0.82 });
      groups.set(key, { geometry, material, shadow, matrices: [] });
    }
    transform.position.set(x, base + height / 2, z);
    transform.rotation.y = angle;
    transform.scale.set(width, height, depth);
    transform.updateMatrix();
    groups.get(key).matrices.push(transform.matrix.clone());
  }

  return {
    box: (...args) => add(cube, ...args),
    cylinder: (...args) => add(cylinder, ...args),
    fanRim: (...args) => add(fanRim, ...args),
    cone: (...args) => add(cone, ...args),
    crown: (...args) => add(crown, ...args),
    mount(scene) {
      groups.forEach(({ geometry, material, shadow, matrices }) => {
        const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
        matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        scene.add(mesh);
      });
    },
  };
}

const a02 = {
  endWall: 0x283845,
  longWall: 0x48545f,
  panelJoint: 0x424e58,
  metalTrim: 0x9eabb3,
  parapet: 0x303b42,
  redTrim: 0x953440,
  glassMullion: 0x54636f,
  roofDeck: 0x55585b,
  walkway: 0x7b7e7d,
  fanCase: 0xbec0bc,
  fanThroat: 0x343738,
  fanBlade: 0x767b79,
  batteryWall: 0x92969a,
  batteryRoof: 0xb7b9bc,
  batterySeam: 0x969a9d,
};

const a02FansPerBank = 13;
const a02GlassBaseRatio = 0.76;

function a02RoofLayout(w, d) {
  const centerGap = w * 0.105;
  const bankWidth = (w - 1.5 - centerGap) / 2;
  return {
    bankX: (centerGap + bankWidth) / 2, bankWidth, fanZ: d * 0.38,
    fanDepth: d * 0.083, roomZ: d * 0.133, roomW: bankWidth * 0.83, roomD: d * 0.207,
  };
}

function hallPoint(hall, ox, oz) {
  const yaw = hall.yaw || 0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: hall.x + ox * c - oz * s, z: hall.z + ox * s + oz * c, yaw };
}

function addA02Roof(batch, hall) {
  const { box, cylinder, fanRim } = batch;
  const { w, d, h } = hall;
  const yaw = hall.yaw || 0;
  const top = h + 0.28;
  const place = (ox, oz, width, depth, height, color, base, shadow = true, spin = yaw) => {
    const p = hallPoint(hall, ox, oz);
    box(p.x, p.z, width, depth, height, color, base, spin, shadow);
  };
  const placeRound = (ox, oz, rTop, rBottom, height, color, base, shadow = true) => {
    const p = hallPoint(hall, ox, oz);
    cylinder(p.x, p.z, rTop, rBottom, height, color, base, yaw, shadow);
  };
  const placeRim = (ox, oz, rInner, rOuter, height, color, base, shadow = true) => {
    const p = hallPoint(hall, ox, oz);
    fanRim(p.x, p.z, rInner, rOuter, height, color, base, yaw, shadow);
  };

  place(0, 0, w, d, 0.28, a02.roofDeck, h);
  for (const side of [-1, 1]) {
    place(0, side * (d / 2 - 0.05), w + 0.14, 0.23, 0.43, a02.parapet, h + 0.25);
    place(side * (w / 2 - 0.05), 0, 0.23, d - 0.20, 0.43, a02.parapet, h + 0.25);
  }
  const centerGap = w * 0.105;
  const layout = a02RoofLayout(w, d);
  const { bankWidth, fanDepth, roomW, roomD } = layout;
  const fanPitch = bankWidth / a02FansPerBank;
  const fanRadius = fanPitch * 0.45;
  const fanTop = top + 0.79;

  place(0, 0, w - 0.7, d * 0.69, 0.06, a02.walkway, top, false);
  place(0, 0, centerGap * 0.78, d - 1.0, 0.08, a02.roofDeck, top + 0.06, false);
  place(0, 0, w - 1.2, d * 0.093, 0.08, a02.roofDeck, top + 0.06, false);

  for (const edge of [-1, 1]) {
    const fanZ = edge * layout.fanZ;
    const roomZ = edge * layout.roomZ;
    for (const section of [-1, 1]) {
      const bankX = section * layout.bankX;
      place(bankX, fanZ, bankWidth, d * 0.093, 0.17, a02.parapet, top);

      for (let unit = 0; unit < a02FansPerBank; unit++) {
        const fanX = bankX - bankWidth / 2 + (unit + 0.5) * fanPitch;
        place(fanX, fanZ, fanPitch * 0.94, fanDepth, 0.61, a02.fanCase, top + 0.17);
        place(fanX, fanZ - edge * d * 0.042, fanPitch * 0.78, 0.045, 0.20,
          a02.fanThroat, top + 0.27, false);
        placeRound(fanX, fanZ, fanRadius * 0.88, fanRadius * 0.88, 0.04, a02.fanThroat, fanTop, false);
        placeRim(fanX, fanZ, fanRadius, fanRadius, 1, a02.fanCase, fanTop - 0.45, false);
        for (let blade = 0; blade < 3; blade++) {
          place(fanX, fanZ, fanRadius * 1.24, fanRadius * 0.24, 0.025, a02.fanBlade,
            fanTop + 0.043, false, yaw + blade * Math.PI / 3);
        }
      }

      place(bankX, roomZ, roomW, roomD, 1.12, a02.batteryWall, top + 0.07);
      place(bankX, roomZ, roomW + 0.20, roomD + 0.18, 0.13, a02.batteryRoof, top + 1.19);
      for (let rib = 1; rib < 21; rib++) {
        const ribX = bankX + roomW * (rib / 21 - 0.5);
        place(ribX, roomZ, 0.027, roomD + 0.10, 0.035, a02.batterySeam, top + 1.32, false);
      }
      for (const doorOffset of [-0.5, 0.5]) {
        place(bankX - section * roomW / 2, roomZ + doorOffset, 0.065, 0.58, 0.85,
          a02.parapet, top + 0.10, false);
      }

      // Parallel services run between the fan banks and the edge of the deck.
      for (const [i, color] of [0xab985a, 0xad7751, 0x8f5344].entries()) {
        const pipeZ = edge * (d * 0.447 + 0.085 * i);
        place(bankX, pipeZ, bankWidth * 0.90, 0.045, 0.052, color, top + 0.10, false);
        place(bankX - section * bankWidth * 0.43, pipeZ - edge * 0.20,
          0.05, 0.43, 0.052, color, top + 0.10, false);
      }
    }
  }
}

function addSharedFacade(batch, hall) {
  const { w, d, h } = hall;
  const { box } = batch;
  const yaw = hall.yaw || 0;
  const place = (ox, oz, width, depth, height, color, base, shadow = true) => {
    const p = hallPoint(hall, ox, oz);
    box(p.x, p.z, width, depth, height, color, base, yaw, shadow);
  };

  place(0, 0, w + 6, d + 5, 0.18, palette.concrete, 0, false);
  place(0, 0, w, d, h - 0.18, a02.endWall, 0.18);

  const plinth = 0.42;
  const glassBase = h * a02GlassBaseRatio;
  const glassTop = h - 0.51;
  for (const side of [-1, 1]) {
    const longFace = side * (d / 2 + 0.08);
    const shortFace = side * (w / 2 + 0.09);
    place(0, longFace, w - 0.3, 0.17, glassBase - plinth, a02.longWall, plinth);
    place(0, longFace, w - 0.3, 0.17, glassTop - glassBase, 'curtainGlass', glassBase);
    place(0, side * (d / 2 + 0.18), w - 0.1, 0.19, 0.23, a02.redTrim, glassTop);

    for (const column of [-0.46, -0.27, 0.02, 0.30, 0.46]) {
      place(shortFace, d * column, 0.24, 0.25, h - 0.48, a02.metalTrim, plinth);
    }
    for (let bay = 0; bay <= 6; bay++) {
      const ox = w * (bay / 6 - 0.5) * 0.955;
      place(ox, side * (d / 2 + 0.20), 0.23, 0.19, glassTop - plinth,
        a02.metalTrim, plinth);
    }
    for (let joint = 1; joint < 36; joint++) {
      const ox = (w - 0.34) * (joint / 36 - 0.5);
      place(ox, side * (d / 2 + 0.177), 0.034, 0.028, glassTop - glassBase,
        a02.glassMullion, glassBase, false);
    }
    place(0, side * (d / 2 + 0.18), w - 0.3, 0.034, 0.035, a02.glassMullion,
      glassBase + (glassTop - glassBase) * 0.58, false);
    for (let course = 1; course < 8; course++) {
      place(0, side * (d / 2 + 0.166), w - 0.34, 0.012, 0.023, a02.panelJoint,
        plinth + (glassBase - plinth) * course / 8, false);
    }
  }
}

function addBuilding(batch, hall) {
  if (hall.facade === 'shared') {
    addSharedFacade(batch, hall);
    if (hall.marker === '2d') addStandardRoof(batch, hall, palette.graphite, a01RoofEquipmentPlan);
    else addA02Roof(batch, hall);
    return;
  }
  const { box } = batch;
  const { x, z, w, d, h } = hall;
  const clad = palette.silver;
  const fins = palette.porcelain;
  const structure = (ox, oz, width, depth, height, color, base, shadow = true) =>
    box(x + ox, z + oz, width, depth, height, color, base, 0, shadow);
  const frontage = (axis, side, offset, span, thickness, height, color, base, projection = 0, shadow = true) =>
    axis === 'x'
      ? structure(offset, side * (d / 2 + projection), span, thickness, height, color, base, shadow)
      : structure(side * (w / 2 + projection), offset, thickness, span, height, color, base, shadow);

  structure(0, 0, w + 6, d + 5, 0.18, palette.concrete, 0, false);
  structure(0, 0, w + 0.35, d + 0.35, 0.67, palette.charcoal, 0.18);
  structure(0, 0, w, d, h - 0.65, clad, 0.65);

  for (const axis of ['x', 'z']) {
    const length = axis === 'x' ? w : d;
    const bays = Math.round((length - 3) / 2.3);
    const pitch = (length - 2.6) / bays;
    for (const side of [-1, 1]) {
      frontage(axis, side, 0, length + 0.26, 0.25, 0.28, palette.graphite, h - 0.47, 0.16);
      const bandHeight = (h - 2.1) / 3;

      for (let bay = 0; bay <= bays; bay++) {
        const offset = -length / 2 + 1.3 + bay * pitch;
        frontage(axis, side, offset, 0.22, 0.5, h - 1.49, fins, 0.76, 0.22);
        if (bay === bays) continue;
        const panel = offset + pitch / 2;
        const glazed = (axis === 'x' && bay % 4 !== 2) || (axis === 'z' && bay % 4 === 1);
        for (let floor = 0; floor < 3; floor++) {
          const y = 0.92 + floor * bandHeight;
          if (glazed) {
            frontage(axis, side, panel, pitch * 0.51, 0.12, bandHeight * 0.6,
              palette.charcoal, y + 0.42, 0.08, false);
            frontage(axis, side, panel, pitch * 0.45, 0.14, bandHeight * 0.52,
              (bay + floor) % 3 ? 'glass' : 'glassLight', y + 0.51, 0.13, false);
          } else if (floor === 0) {
            frontage(axis, side, panel, pitch * 0.66, 0.14, bandHeight * 0.48,
              palette.grille, y + 0.5, 0.1, false);
            for (let slat = 0; slat < 4; slat++) {
              frontage(axis, side, panel, pitch * 0.66, 0.18, 0.06,
                palette.graphite, y + 0.63 + slat * bandHeight * 0.11, 0.18, false);
            }
          }
        }
      }
      for (let floor = 1; floor < 3; floor++) {
        frontage(axis, side, 0, length, 0.2, 0.14, palette.charcoal,
          0.87 + floor * bandHeight, 0.11, false);
      }
    }
  }

  structure(0, d / 2 + 0.15, 4.2, 0.32, 2.8, palette.charcoal, 0.18);
  structure(0, d / 2 + 0.34, 3.48, 0.08, 2.47, 'glassLight', 0.3);
  structure(0, d / 2 + 1.1, 4.8, 2.3, 0.23, palette.graphite, 2.92);
  structure(0, d / 2 + 1.05, 4.2, 2.1, 0.11, palette.porcelain, 0.19, false);
  addStandardRoof(batch, hall, clad);
}

function addStandardRoof({ box, cylinder }, hall, clad, equipmentPlan = hall) {
  const { x, z, h } = hall;
  const structure = (ox, oz, width, depth, height, color, base, shadow = true) =>
    box(x + ox, z + oz, width, depth, height, color, base, 0, shadow);

  structure(0, 0, hall.w + 0.12, hall.d + 0.12, 0.26, palette.roof, h);
  for (const side of [-1, 1]) {
    structure(0, side * hall.d / 2, hall.w + 0.25, 0.34, 0.73, palette.charcoal, h + 0.22);
    structure(0, side * hall.d / 2, hall.w + 0.4, 0.53, 0.17, palette.coping, h + 0.94);
    structure(side * hall.w / 2, 0, 0.34, hall.d + 0.25, 0.73, palette.charcoal, h + 0.22);
    structure(side * hall.w / 2, 0, 0.53, hall.d + 0.4, 0.17, palette.coping, h + 0.94);
  }

  // Preserve A01's original equipment dimensions and placement on the wider roof.
  const { w, d } = equipmentPlan;
  structure(0, 0, w * 0.85, 1.3, 0.045, 0xced1c8, h + 0.27, false);
  structure(w * 0.34, -d * 0.27, w * 0.18, d * 0.2, 1.25, clad, h + 0.27);
  structure(w * 0.34, -d * 0.27, w * 0.19, d * 0.22, 0.16, palette.coping, h + 1.52);

  for (const row of [-1, 1]) {
    const count = 3;
    for (let unit = 0; unit < count; unit++) {
      const ox = w * (-0.36 + unit * (0.66 / count));
      const oz = row * d * 0.255;
      const unitW = w * 0.139;
      const unitD = d * 0.26;
      const unitH = 1.08;
      structure(ox, oz, unitW + 0.28, unitD + 0.3, 0.16, palette.graphite, h + 0.27);
      structure(ox, oz, unitW, unitD, unitH, 'metal', h + 0.43);
      structure(ox, oz + unitD / 2, unitW * 0.86, 0.07, unitH * 0.57,
        palette.grille, h + 0.57, false);
      for (const offset of [-0.23, 0.23]) {
        const fanZ = z + oz + offset * unitD;
        const fanBase = h + 0.43 + unitH;
        cylinder(x + ox, fanZ, unitW * 0.28, unitW * 0.28, 0.13, palette.grille, fanBase);
        for (let blade = 0; blade < 3; blade++) {
          box(x + ox, fanZ, unitW * 0.45, 0.09, 0.06, palette.silver, fanBase + 0.13,
            blade * Math.PI / 3, false);
        }
      }
    }
  }
}

function sampleRoute({ points, curved }) {
  const path = points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  if (curved) return new THREE.CatmullRomCurve3(path);
  const route = new THREE.CurvePath();
  path.slice(1).forEach((point, i) => route.add(new THREE.LineCurve3(path[i], point)));
  return route;
}

function routeContains(samples, x, z, radius) {
  for (let i = 1; i < samples.length; i++) {
    const start = samples[i - 1];
    const end = samples[i];
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const along = THREE.MathUtils.clamp(((x - start.x) * dx + (z - start.z) * dz) / (dx * dx + dz * dz), 0, 1);
    if ((x - start.x - dx * along) ** 2 + (z - start.z - dz * along) ** 2 < radius ** 2) return true;
  }
  return false;
}

function addStrip(scene, samples, width, height, color) {
  const vertices = [];
  const faces = [];
  samples.forEach(({ x, z }, i) => {
    const before = samples[Math.max(i - 1, 0)];
    const after = samples[Math.min(i + 1, samples.length - 1)];
    const dx = after.x - before.x;
    const dz = after.z - before.z;
    const halfWidth = width / (2 * Math.hypot(dx, dz));
    vertices.push(x - dz * halfWidth, height, z + dx * halfWidth,
      x + dz * halfWidth, height, z - dx * halfWidth);
    const a = i * 2;
    if (i > 0) faces.push(a - 2, a, a - 1, a - 1, a, a + 1);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const strip = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color, roughness: 0.88, side: THREE.DoubleSide,
  }));
  strip.receiveShadow = true;
  scene.add(strip);
}

function addRoads(scene, { box, cylinder }) {
  const routes = [...roads, ...drives].map((route, index) => {
    const curve = sampleRoute(route);
    const length = curve.getLength();
    const samples = route.curved ? curve.getSpacedPoints(Math.ceil(length / 2))
      : route.points.map(([x, z]) => ({ x, z }));
    return { ...route, index, curve, length, samples };
  });
  routes.forEach(({ index, curve, length, samples, width, bridge }) => {
    const isRoad = index < roads.length;
    const level = isRoad ? 0.18 + index * 0.004 : bridge ? 0.26 : 0.105;
    addStrip(scene, samples, width + (isRoad ? 2.1 : 0.9), level - 0.025, palette.concrete);
    addStrip(scene, samples, width, level, isRoad ? palette.asphalt : bridge ? 0xb5986c : 0xa0a391);
    if (!isRoad) return;
    for (let distance = 3; distance < length - 3; distance += 5.8) {
      const t = distance / length;
      const { x, z } = curve.getPointAt(t);
      if (routes.some((other) => other.index !== index && other.index < roads.length
        && routeContains(other.samples, x, z, other.width / 2 + 2.7))) continue;
      const direction = curve.getTangentAt(t);
      const angle = Math.atan2(-direction.z, direction.x);
      box(x, z, 2.8, 0.13, 0.014, 0xe0cd9d, level, angle, false);
      for (const offset of [-width * 0.26, width * 0.26]) {
        box(x - direction.z * offset, z + direction.x * offset,
          2.65, 0.1, 0.012, 0xd9ddd1, level, angle, false);
      }
      if (Math.round((distance - 3) / 5.8) % 5 === 0) {
        const offset = width / 2 + 0.7;
        const lx = x - direction.z * offset;
        const lz = z + direction.x * offset;
        cylinder(lx, lz, 0.09, 0.09, 3.1, palette.graphite, level);
        box(lx + direction.z * 0.33, lz - direction.x * 0.33, 0.24, 0.78, 0.11,
          palette.silver, level + 3.02, angle);
      }
    }
  });
  return routes;
}

function addAuxiliary({ box }) {
  auxiliary.forEach(({ x, z, w, d }) => {
    box(x, z, w + 1.4, d + 1.4, 0.14, palette.concrete);
    box(x, z, w, d, 2.9, palette.silver, 0.14);
    box(x, z, w + 0.22, d + 0.22, 0.21, palette.coping, 3.04);
    box(x, z + d / 2, w * 0.72, 0.16, 1.3, palette.grille, 0.9);
  });
}

function addServiceYard({ box, cylinder }) {
  const x = 46;
  const z = 41;
  box(x, z, 18, 11, 0.19, palette.concrete);
  for (let i = 0; i < 3; i++) {
    const px = x - 5.5 + i * 5.5;
    box(px, z, 4.1, 5.9, 2.65, palette.graphite, 0.19);
    box(px, z, 4.2, 6, 0.18, palette.silver, 2.84);
    box(px, z + 2.98, 3.4, 0.19, 1.26, palette.grille, 0.72);
    for (let slat = 0; slat < 5; slat++) {
      box(px, z + 3.09, 3.4, 0.06, 0.07, palette.silver, 0.85 + slat * 0.23);
    }
    cylinder(px + 1.8, z - 2.3, 0.21, 0.21, 1.7, 'metal', 2.9);
  }
  for (const side of [-1, 1]) {
    box(x + side * 8.8, z, 0.12, 10.8, 0.11, palette.graphite, 1.19);
    box(x, z + side * 5.4, 17.6, 0.12, 0.11, palette.graphite, 1.19);
    for (let offset = -8; offset <= 8; offset += 2) {
      box(x + offset, z + side * 5.4, 0.12, 0.12, 1.17, palette.graphite, 0.17);
    }
  }
}

function lakeContains(points, x, z) {
  const y = -z;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i];
    const b = points[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

function addLakesideGreenbelt(scene, { crown }) {
  const centerline = new THREE.CatmullRomCurve3([
    [7, -39.8], [20, -41.0], [35, -41.45], [51, -41.4],
    [64, -40.6], [78, -39.6], [91, -37.0],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const samples = centerline.getSpacedPoints(78);
  addStrip(scene, samples, 1.1, 0.024, 0x637d40);

  const random = seededRandom();
  const colors = [0x4d703c, 0x6b874d, 0x7d9754];
  for (let i = 2; i < samples.length - 2; i += 2) {
    const { x, z } = samples[i];
    const size = 0.48 + random() * 0.48;
    crown(x, z + (random() - 0.5) * 0.55, size, size * 0.8, size * 1.2,
      colors[Math.floor(random() * colors.length)], 0.02, random() * Math.PI);
  }
}

function addLandscape({ cylinder, crown, cone }, coasts, routes) {
  const random = seededRandom();
  const treeColors = [0x466236, 0x566e3c, 0x627747, 0x3d5d40, 0x74884b];
  const spin = () => random() * Math.PI * 2;
  const buildings = [...halls, ...auxiliary];
  let count = 0;
  for (let i = 0; i < 2900 && count < 860; i++) {
    const x = site.x + (random() - 0.5) * (site.width - 5);
    const z = site.z + (random() - 0.5) * (site.depth - 5);
    if (coasts.some((coast) => lakeContains(coast, x, z))
      || routes.some(({ samples, width }) => routeContains(samples, x, z, width / 2 + 2))
      || (Math.abs(x - 46) < 10 && Math.abs(z - 41) < 7)
      || buildings.some((hall) => {
        const yaw = hall.yaw || 0;
        const dx = x - hall.x;
        const dz = z - hall.z;
        const lx = dx * Math.cos(-yaw) - dz * Math.sin(-yaw);
        const lz = dx * Math.sin(-yaw) + dz * Math.cos(-yaw);
        return Math.abs(lx) < hall.w / 2 + 3.8 && Math.abs(lz) < hall.d / 2 + 3.8;
      })) continue;
    const size = 1.5 + random() * 2;
    const color = treeColors[i % treeColors.length];
    cylinder(x, z, 0.13, 0.13, size * 0.9, 0x5b5543);
    if (i % 5 === 0) {
      cone(x, z, size * 0.55, size * 0.55, size * 1.65, color, size * 0.49, spin());
      cone(x, z, size * 0.37, size * 0.37, size * 1.23, treeColors[(i + 1) % treeColors.length], size * 1.15, spin());
    } else {
      crown(x, z, size * 0.6, size * 0.55, size * 1.25, color, size * 0.75, spin());
      crown(x + size * 0.29, z - size * 0.2, size * 0.44, size * 0.38, size * 0.9,
        treeColors[(i + 1) % treeColors.length], size * 0.65, spin());
    }
    count++;
  }
}

function addWater(scene, shore, anisotropy, textureSize) {
  const spline = new THREE.CatmullRomCurve3(shore.map(([x, z]) => new THREE.Vector3(x, -z, 0)), true);
  const points = spline.getPoints(160).slice(0, -1).map(({ x, y }) => new THREE.Vector2(x, y));
  const bank = new THREE.Shape(points);
  bank.closePath();
  const bounds = new THREE.Box2().setFromPoints(points);
  const center = bounds.getCenter(new THREE.Vector2());
  const bankEdge = new THREE.Mesh(new THREE.ShapeGeometry(bank),
    new THREE.MeshStandardMaterial({ color: 0x92957c }));
  bankEdge.rotation.x = -Math.PI / 2;
  bankEdge.scale.set(1.018, 1.025, 1);
  bankEdge.position.set(center.x * (1 - bankEdge.scale.x), 0.045,
    -center.y * (1 - bankEdge.scale.y));
  bankEdge.receiveShadow = true;
  scene.add(bankEdge);

  const waterGeometry = new THREE.ShapeGeometry(bank);
  const position = waterGeometry.getAttribute('position');
  const uv = waterGeometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (position.getX(i) - bounds.min.x) / (bounds.max.x - bounds.min.x),
      (position.getY(i) - bounds.min.y) / (bounds.max.y - bounds.min.y));
  }
  const lake = waterTexture(points, bounds, textureSize);
  lake.anisotropy = anisotropy;
  const water = new THREE.Mesh(waterGeometry, new THREE.MeshPhysicalMaterial({
    map: lake, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.34,
  }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.075;
  water.receiveShadow = true;
  scene.add(water);

  return points;
}

function addPlannedVolumes(scene, plannedHalls) {
  const unitBox = new THREE.BoxGeometry();
  const unitEdges = new THREE.EdgesGeometry(unitBox);
  unitBox.dispose();
  const edges = unitEdges.getAttribute('position');
  const outline = [];
  const detailed = [];
  const detailLines = [];
  const roofLines = [];
  const roofSurfaces = [];
  function boxOutline(vertices, x, y, z, w, h, d) {
    for (let i = 0; i < edges.count; i++) {
      vertices.push(x + edges.getX(i) * w, y + (edges.getY(i) + 0.5) * h, z + edges.getZ(i) * d);
    }
  }

  for (const { x, z, w, d, h, facade } of plannedHalls) {
    const has3dPlan = facade === 'shared';
    boxOutline(has3dPlan ? detailed : outline, x, 0.18, z, w, h, d);
    if (!has3dPlan) continue;

    const roof = h + 0.18;
    const left = x - w / 2;
    const right = x + w / 2;
    const near = z + d / 2;
    const far = z - d / 2;
    const corners = [[left, roof, far], [left, roof, near], [right, roof, near], [right, roof, far]];
    roofSurfaces.push(...corners[0], ...corners[1], ...corners[2], ...corners[0], ...corners[2], ...corners[3]);
    for (let i = 0; i < corners.length; i++) {
      roofLines.push(...corners[i], ...corners[(i + 1) % corners.length]);
    }
    const glassBase = roof * a02GlassBaseRatio;
    const glassTop = roof - 0.51;
    const layout = a02RoofLayout(w, d);
    for (const edge of [-1, 1]) {
      const wallZ = z + edge * d / 2;
      const wallX = x + edge * w / 2;
      for (const height of [glassBase, glassTop, roof - 0.28]) {
        detailLines.push(x - w / 2, height, wallZ, x + w / 2, height, wallZ);
      }
      for (let bay = 0; bay <= 6; bay++) {
        const postX = x + w * (bay / 6 - 0.5) * 0.955;
        detailLines.push(postX, 0.42, wallZ, postX, glassTop, wallZ);
      }
      for (const column of [-0.46, -0.27, 0.02, 0.30, 0.46]) {
        const postZ = z + d * column;
        detailLines.push(wallX, 0.42, postZ, wallX, roof - 0.28, postZ);
      }
      for (const section of [-1, 1]) {
        const bankX = x + section * layout.bankX;
        const fanZ = z + edge * layout.fanZ;
        boxOutline(roofLines, bankX, roof, fanZ, layout.bankWidth, 0.78, layout.fanDepth);
        boxOutline(roofLines, bankX, roof, z + edge * layout.roomZ, layout.roomW, 1.32, layout.roomD);

        const pitch = layout.bankWidth / a02FansPerBank;
        const radius = Math.min(pitch * 0.4, layout.fanDepth * 0.4);
        for (let fan = 0; fan < a02FansPerBank; fan++) {
          const fanX = bankX - layout.bankWidth / 2 + (fan + 0.5) * pitch;
          for (let segment = 0; segment < 8; segment++) {
            for (const vertex of [segment, segment + 1]) {
              const angle = vertex * Math.PI / 4;
              roofLines.push(fanX + radius * Math.cos(angle), roof + 0.78, fanZ + radius * Math.sin(angle));
            }
          }
        }
      }
    }
  }
  unitEdges.dispose();

  function addLines(vertices, material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    const lines = new THREE.LineSegments(geometry, material);
    lines.computeLineDistances();
    scene.add(lines);
  }
  addLines(outline, new THREE.LineDashedMaterial({
    color: 0xb9f0ff, dashSize: 1.25, gapSize: 0.65, toneMapped: false,
  }));
  addLines(detailed, new THREE.LineDashedMaterial({
    color: a02.longWall, dashSize: 1.25, gapSize: 0.65, toneMapped: false,
  }));
  addLines(detailLines, new THREE.LineBasicMaterial({
    color: a02.longWall, transparent: true, opacity: 0.64, depthWrite: false, toneMapped: false,
  }));
  const roofGeometry = new THREE.BufferGeometry();
  roofGeometry.setAttribute('position', new THREE.Float32BufferAttribute(roofSurfaces, 3));
  scene.add(new THREE.Mesh(roofGeometry, new THREE.MeshBasicMaterial({
    color: a02.roofDeck, transparent: true, opacity: 0.26, depthWrite: false, toneMapped: false,
  })));
  addLines(roofLines, new THREE.LineBasicMaterial({
    color: a02.batteryRoof, toneMapped: false,
  }));
}

export function buildCampus(scene, anisotropy) {
  const batch = createBatch();
  const terrainSize = 4600;
  const lawn = lawnTexture();
  lawn.anisotropy = anisotropy;
  lawn.wrapS = lawn.wrapT = THREE.MirroredRepeatWrapping;
  lawn.repeat.set(terrainSize / site.width, terrainSize / site.depth);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(terrainSize, terrainSize),
    new THREE.MeshStandardMaterial({ map: lawn }));
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(site.x, 0, site.z);
  grass.receiveShadow = true;
  scene.add(grass);

  const coasts = waterBodies.map((shore, i) => addWater(scene, shore, anisotropy, i === 0 ? 768 : 256));
  const routes = addRoads(scene, batch);
  halls.filter((hall) => !hall.planned).forEach((hall) => addBuilding(batch, hall));
  addPlannedVolumes(scene, halls.filter((hall) => hall.planned));
  addAuxiliary(batch);
  addServiceYard(batch);
  addLandscape(batch, coasts, routes);
  addLakesideGreenbelt(scene, batch);
  batch.mount(scene);
}
