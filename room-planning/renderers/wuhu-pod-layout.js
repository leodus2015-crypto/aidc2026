import { superPodCabinetSize as rack, superPodRowSpec, superPodRowKinds, wuhuStoreyHeights } from '../../js/room-planning/wuhu-floor-layout.js?rev=stack-two-cards';

// Illustrative PoD equipment footprints in metres. +z is the front of the cutaway.
export const podRouteColors = {
  powerA: 0xc65335,
  powerB: 0x6055a5,
  tower: 0xe8913a,
  primary: 0x3a9b5c,
  supply: 0x257fc0,
  return: 0xd64545,
};
const feedKeys = ['powerA', 'powerB'];

const device = (kind, x, z, width, depth, angle = 0) => ({ kind, x, z, width, depth, angle });
const repeat = (count, draw) => Array.from({ length: count }, (_, index) => draw(index));
const rackPitch = 0.62;
const rowLength = (superPodRowKinds.length - 1) * rackPitch + rack.width;
const halfCrossAisle = 1.1;
const rackColumnsX = [-rowLength - halfCrossAisle, halfCrossAisle];
const serviceAisle = 1.35;
const betweenPairs = 1.5;
const rackPairDepth = 2 * rack.depth + serviceAisle;
const rackZoneDepth = 2 * rackPairDepth + betweenPairs;
const rackRowsZ = [-rackZoneDepth / 2, betweenPairs / 2]
  .flatMap((z) => [z, z + rackPairDepth - rack.depth]);
const aisleCenter = (rowZ) => rowZ + rack.depth + serviceAisle / 2;
const halfWidth = rowLength + halfCrossAisle + 1.35;
const halfDepth = rackZoneDepth / 2 + 1.51;
export const podFootprint = { x: -halfWidth, z: -halfDepth, width: 2 * halfWidth, depth: 2 * halfDepth };
// Use Atlas 950 cabinet dimensions and the service zones in the supplied section.
const raisedFloor = 1;
const rackTop = raisedFloor + rack.height;
const bridgeTop = rackTop + 1.8;
const fireReturnTop = bridgeTop + 1.4;
const itStoreyHeight = wuhuStoreyHeights[1];
const beamClearance = itStoreyHeight - 1;
const fiberTrayLevel = rackTop + 0.36;
const powerTrayLevels = [rackTop + 0.96, rackTop + 1.54];
export const podItLevels = {
  raisedFloor, rackTop, bridgeTop, fireReturnTop, beamClearance, itStoreyHeight,
  fiberTrayLevel, powerTrayLevels,
};
const moduleMW = 3;
const podModules = rackColumnsX.flatMap((x, column) => [0, 2].map((row, pair) => {
  const index = column * 2 + pair;
  const centerX = x + rowLength / 2;
  const z = aisleCenter(rackRowsZ[row]);
  return { x, centerX, z, row, pair, cduX: (index - 1.5) * 6.65 };
}));
const plinth = ({ kind, x, z, width, depth }, edge = 0.24) =>
  ({ kind, x: x - edge, z: z - edge, width: width + 2 * edge, depth: depth + 2 * edge });
// Photo-based envelopes in metres. The skid frame and CDU service deck have separate datums.
export const podHydraulicSkid = {
  width: 8.0, depth: 4.25, height: 4.2, portOffset: 0.82, portZ: 1.30,
};
const { width: skidWidth, depth: skidDepth, height: skidHeight } = podHydraulicSkid;
const cduDeckHeight = 0.95;
const cduWidth = 0.92;
const cduPitch = 1.04;
const cduBanks = podModules.map(({ cduX }) => device('cdu', cduX - 2.15, 2.15, 4.3, 1.36));
const cduCenter = (bank, index) => bank.x + bank.width / 2 + (index - 1.5) * cduPitch;
const pumpSkids = [-9.05, 0, 9.05].map((x) =>
  ({ ...device('podPumpSkid', x - skidWidth / 2, -4.95, skidWidth, skidDepth), height: skidHeight }));
const powerBase = 0.16;
const mediumVoltage = [0.12, -1.27].map((x, feed) =>
  ({ ...device('podMediumVoltage', x, -4.40, 1.15, 8.8, feed ? -Math.PI / 2 : Math.PI / 2), height: 2.28 }));
const powerMains = [-5.07, -5.67].map((z, feed) => ({ z, y: 3.66 + feed * 0.34 }));
const powerMainEnd = halfWidth - 1.4;
const lowVoltage = podModules.map(({ centerX, z, pair }) => [1, -1].map((side) => {
  const x = centerX + side * 2.57 + (pair - 0.5) * 0.50;
  return {
    input: { ...device('podPowerInput', x - 2.02, z - 1.8, 4.04, 1.34), height: 2.43 },
    ups: { ...device('podUps', x - 2.16, z + 0.22, 4.32, 1.25), height: 2.13 },
  };
}));
const roofTowers = [-13.5, -2.075, 9.35].map((x) =>
  ({ ...device('podCoolingTower', x, -5.68, 4.15, 6.8), height: 5.15 }));
const batteryRooms = [2.55, -9.05].map((x) =>
  ({ ...device('podBatteryRoom', x, -2.38, 6.5, 5.45), height: 3.2 }));
const batteryRowOffsets = [0.5, 2.6];
const batteryCabinets = batteryRooms.flatMap(({ x, z }) => batteryRowOffsets.flatMap((offset) =>
  repeat(4, (i) => ({ ...device('podBattery', x + 0.72 + i * 1.12, z + offset, 0.9, 0.93), height: 1.97 }))));
export const podTop = roofTowers[0].height + 0.16;

// Project Card2Power liquid-layout reference, unit envelope in metres (W × D × H).
export const podFanWallUnit = { width: 2.35, depth: 1.10, height: 2.45 };
const leftBayWidth = 1.55;
const rightBayWidth = 1.55;
// Cold aisles run along +X; fan walls sit on ±X ends and discharge into those aisles.
// Single-PoD cutaway keeps both ends; campus halls only keep the hall outer ends.
export function podAirFloorForSides(sides = [-1, 1]) {
  const left = sides.includes(-1);
  const right = sides.includes(1);
  if (left && right) {
    return {
      ...podFootprint,
      x: podFootprint.x - leftBayWidth,
      width: podFootprint.width + leftBayWidth + rightBayWidth,
    };
  }
  if (left) {
    return {
      ...podFootprint,
      x: podFootprint.x - leftBayWidth,
      width: podFootprint.width + leftBayWidth,
    };
  }
  if (right) {
    return { ...podFootprint, width: podFootprint.width + rightBayWidth };
  }
  return podFootprint;
}
export const podAirFloorFootprint = podAirFloorForSides([-1, 1]);
function fanWallBank(base, side = -1) {
  const { width, depth, height } = podFanWallUnit;
  const pitch = width + 0.04;
  // side -1 = left (−X → blow +X), +1 = right (+X → blow −X).
  const floor = podAirFloorForSides([side]);
  const x = side < 0
    ? floor.x + 0.22
    : floor.x + floor.width - depth - 0.22;
  const angle = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  return repeat(4, (i) => ({
    ...device('podFanWall', x, (i - 1.5) * pitch - width / 2, depth, width, angle),
    base, height, side,
  }));
}
function fanWallPlatform(plinthHeight, side = -1) {
  const width = (side < 0 ? leftBayWidth : rightBayWidth) + 0.4;
  const floor = podAirFloorForSides([side]);
  const x = side < 0 ? floor.x : floor.x + floor.width - width;
  return { kind: 'air', x, z: -5.04, depth: 10.08, width, height: plinthHeight, side };
}
export function podFanWallSurfaces(plinthHeight, sides = [-1, 1]) {
  return sides.map((side) => fanWallPlatform(plinthHeight, side));
}
export function podFanWallDevices(base, sides = [-1, 1]) {
  return sides.flatMap((side) => fanWallBank(base, side));
}

function buildPodLayers(sides = [-1, 1]) {
  const airSlab = podAirFloorForSides(sides);
  return [
    {
      surfaces: [...pumpSkids.map((part) => plinth({ ...part, kind: 'hydraulic' })), ...cduBanks.map((part) => ({ ...plinth(part), height: 0.12, base: cduDeckHeight - 0.12 }))],
      devices: [
        ...pumpSkids,
        ...cduBanks.flatMap((bank) => repeat(4, (i) =>
          ({ ...device('cdu', cduCenter(bank, i) - cduWidth / 2, bank.z, cduWidth, bank.depth), base: cduDeckHeight, height: 2.2 }))),
      ],
    },
    {
      slab: airSlab,
      surfaces: podFanWallSurfaces(raisedFloor, sides),
      devices: podFanWallDevices(raisedFloor, sides),
    },
    {
      slab: airSlab,
      surfaces: [
        ...podFanWallSurfaces(powerBase, sides),
        plinth(device('support', -1.27, -4.4, 2.54, 8.8), 0.12),
        ...podModules.map(({ x, z }) => device('powerA', x + 0.75, z - 2.04, rowLength - 1.5, 3.76)),
      ],
      devices: [
        ...podFanWallDevices(powerBase, sides),
        ...mediumVoltage,
        ...lowVoltage.flatMap((feeds) => feeds.flatMap(({ ups, input }) => [ups, input])),
      ],
    },
    {
      surfaces: [...roofTowers.map((part) => plinth({ ...part, kind: 'outdoor' })),
        ...batteryRooms.map((part) => plinth({ ...part, kind: 'battery' }))],
      devices: [...roofTowers, ...batteryRooms, ...batteryCabinets],
    },
  ];
}

export const podLayers = buildPodLayers([-1, 1]);
export function podLayersForFanWalls(sides = [-1, 1]) {
  return buildPodLayers(sides);
}
// The GLBs use +Z for the front. The compute fascia and the LingQu optical
// face look outward, with the compute cable backs facing the service aisle.
const cabinetAngle = (row, kind) => Number((row % 2 === 0) === (kind === 'compute')) * Math.PI;

export const podCabinetRows = rackColumnsX.flatMap((x, column) => rackRowsZ.map((z, row) =>
  superPodRowKinds.map((kind, i) => ({
    ...device(kind, x + i * rackPitch, z, rack.width, rack.depth, cabinetAngle(row, kind)),
    base: raisedFloor, height: rack.height,
    // Both aisle ends have sliding doors — suppress rack picks next to either portal.
    besideDoor: i === 0 || i === superPodRowKinds.length - 1,
  }))));

export const podCapacity = {
  mw: podModules.length * moduleMW,
  modules: podModules.length,
  moduleMW,
  rows: podCabinetRows.length,
  cabinets: podCabinetRows.length * superPodRowKinds.length,
  cabinetsPerRow: superPodRowKinds.length,
  computePerSide: superPodRowSpec.computePerSide,
  interconnect: superPodRowSpec.interconnect,
  npu: podCabinetRows.flat().filter(({ kind }) => kind === 'compute').length * superPodRowSpec.npuPerCompute,
};

const box = (x, z, width, depth, base, height) => ({ x, z, width, depth, base, height });
const tileThickness = 0.08;
const tileBase = raisedFloor - tileThickness;
const tileColumnCount = 19;
const tileRowCount = 9;
const tileWidth = (podFootprint.width - 0.8) / tileColumnCount;
const tileDepth = (podFootprint.depth - 0.8) / tileRowCount;
const tileColumns = repeat(tileColumnCount, (i) => -halfWidth + 0.4 + tileWidth * i);
const tileRows = repeat(tileRowCount, (i) => -halfDepth + 0.4 + tileDepth * i);
export const podRaisedFloor = {
  // Leave a front-center opening to expose the supply and return headers.
  tiles: tileColumns.flatMap((x, col) => tileRows.flatMap((z, row) =>
    col === (tileColumnCount - 1) / 2 && row === tileRowCount - 1 ? []
      : [box(x, z, tileWidth - 0.018, tileDepth - 0.018, tileBase, tileThickness)])),
  pedestals: tileColumns.flatMap((x) => tileRows.filter((_, i) => i % 2 === 0).map((z) =>
    box(x, z, 0.17, 0.17, 0, tileBase))),
};

function ladder(x, z, level, length = rowLength) {
  const width = length + 0.2;
  const rungCount = Math.ceil(length / 0.35) + 1;
  return [
    ...[-0.2, 0.15].map((offset) => box(x - 0.1, z + offset, width, 0.05, level, 0.085)),
    ...repeat(rungCount, (i) => box(x - 0.05 + i * length / (rungCount - 1), z - 0.15, 0.045, 0.3, level, 0.045)),
  ];
}

export const podPowerTrays = [
  ...powerMains.flatMap(({ z, y }) => [
    ...ladder(-powerMainEnd, z, y - 0.075, 2 * powerMainEnd),
    ...[-11.6, -5.8, 0, 5.8, 11.6].flatMap((x) => [-0.19, 0.16].map((offset) =>
      box(x, z + offset, 0.045, 0.045, y, 5.05 - y))),
  ]),
  ...lowVoltage.flatMap((feeds) => feeds.flatMap(({ input, ups }) =>
    [input, ups].flatMap(({ x, z, width, depth }) => {
      const center = z + depth / 2;
      return [
        ...ladder(x, center, 3.08, width),
        ...[0.36, width - 0.36].flatMap((dx) => [-0.19, 0.16].map((dz) =>
          box(x + dx, center + dz, 0.042, 0.042, 3.08, 1.97))),
      ];
    }))),
];

const rowCenterZ = (z) => z + rack.depth / 2;
const trayFeedZ = (z, feed) => rowCenterZ(z) + (feed - 0.5) * 0.22;
export const podOverhead = {
  fiberTrays: podCabinetRows.flatMap(([first]) => ladder(first.x, rowCenterZ(first.z), fiberTrayLevel)),
  powerTrays: podCabinetRows.flatMap(([first]) => powerTrayLevels
    .flatMap((level) => ladder(first.x, rowCenterZ(first.z), level))),
  supports: podCabinetRows.flatMap(([first]) => [0.24, rowLength / 2, rowLength - 0.24].map((offset) =>
    box(first.x + offset, rowCenterZ(first.z) - 0.24, 0.08, 0.08, rackTop, powerTrayLevels[1] - rackTop + 0.02))),
};

const aisleStarts = rackRowsZ.filter((_, row) => row % 2 === 0);
const aisleSections = rackColumnsX.flatMap((x, column) => aisleStarts.map((rowZ) => ({
  x, z: aisleCenter(rowZ), end: column ? x + rowLength : x,
})));

// Close exterior of the front-left micro-module (outside the showcase doorway).
const aisleViewZ = aisleCenter(aisleStarts.at(-1));
const showcaseDoorX = rackColumnsX[0] + 0.14;
// Front pair on the left column: last two rackRowsZ entries share aisleViewZ.
const showcaseCabinetRowZs = [rackRowsZ.at(-2), rackRowsZ.at(-1)];
const showcaseX0 = rackColumnsX[0];
const showcaseX1 = rackColumnsX[0] + rowLength;
const showcaseZ0 = Math.min(...showcaseCabinetRowZs) - 0.12;
const showcaseZ1 = Math.max(...showcaseCabinetRowZs) + rack.depth + 0.12;

export const podShowcaseModuleIndex = podModules.findIndex((module) =>
  module.x === showcaseX0 && module.z === aisleViewZ);

export const podShowcaseModule = {
  x: showcaseX0,
  z: aisleViewZ,
  centerX: showcaseX0 + rowLength / 2,
  rowLength,
  rowZs: showcaseCabinetRowZs,
  doorX: showcaseDoorX,
  // Outer cold-aisle face of the front (higher-Z) rack row.
  faceZ: Math.max(...showcaseCabinetRowZs) + rack.depth,
  deck: box(showcaseX0 - 0.45, showcaseZ0 - 0.35, rowLength + 0.9, showcaseZ1 - showcaseZ0 + 0.7, -0.14, 0.14),
};

export function podPartInShowcaseModule(part, pad = 0.2) {
  const width = part.width ?? 0;
  const depth = part.depth ?? 0;
  const cx = part.x + width / 2;
  const cz = part.z + depth / 2;
  return cx >= showcaseX0 - pad && cx <= showcaseX1 + pad
    && cz >= showcaseZ0 - pad && cz <= showcaseZ1 + pad;
}

export function podPartInShowcaseAisle(part, pad = 0.12) {
  const width = part.width ?? 0;
  const depth = part.depth ?? 0;
  const cx = part.x + width / 2;
  const cz = part.z + depth / 2;
  return cx >= showcaseX0 - pad && cx <= showcaseX1 + pad
    && cz >= aisleViewZ - serviceAisle / 2 - pad && cz <= aisleViewZ + serviceAisle / 2 + pad;
}

export const podShowcaseCabinetRows = podCabinetRows.filter((row) =>
  row[0].x === showcaseX0 && showcaseCabinetRowZs.includes(row[0].z));

export const podAisleView = {
  // Broadside elevation of the solo module (cold-aisle face), matching the reference framing.
  position: [
    podShowcaseModule.centerX + 0.25,
    raisedFloor + 2.4,
    podShowcaseModule.faceZ + 7.6,
  ],
  target: [podShowcaseModule.centerX, raisedFloor + 1.3, aisleViewZ],
};

const aislePanelWidth = (serviceAisle - 0.09) / 3;
export const podAisleDetails = {
  panels: aisleSections.flatMap(({ x, z }) => repeat(superPodRowKinds.length, (i) =>
    [-1.5, -0.5, 0.5].map((offset) => box(x + i * rackPitch, z + offset * aislePanelWidth,
      rackPitch - 0.035, aislePanelWidth - 0.018, raisedFloor, 0.015))).flat()),
  frames: aisleSections.flatMap(({ x, z }) => [
    ...[-0.28, 0.24].map((offset) => box(x, z + offset, rowLength, 0.04, fiberTrayLevel, 0.09)),
    ...repeat(Math.ceil(rowLength / 0.28), (i) =>
      box(x + i * 0.28, z - 0.24, 0.024, 0.48, fiberTrayLevel + 0.015, 0.025)),
  ]),
  // Both aisle ends get sliding doors (outer plant face + cross-aisle face).
  doorways: aisleSections.flatMap(({ x, z, end }) => {
    const isShowcase = x === rackColumnsX[0] && z === aisleViewZ;
    const outer = end;
    const inner = end === x ? x + rowLength : x;
    return [outer, inner].map((doorEnd) => ({
      x: doorEnd + (doorEnd === x ? 0.14 : -0.14),
      z, base: raisedFloor, width: serviceAisle,
      angle: doorEnd === x ? 0 : Math.PI,
      showcase: isShowcase,
    }));
  }),
  lights: aisleSections.flatMap(({ x, z }) => [-0.42, 0.36].flatMap((offset) =>
    repeat(4, (i) => box(x + i * rowLength / 4 + 0.55, z + offset, 1.36, 0.055, fiberTrayLevel - 0.06, 0.03)))),
};

const returnDuctBase = fireReturnTop - 0.53;
const containmentTop = rackTop + 1.12;
const containmentBays = 10;
const containmentPitch = rowLength / containmentBays;
export const podHotAisle = { glazing: [], frames: [], risers: [], flow: [] };
for (const { x, z } of aisleSections) {
  const back = z - serviceAisle / 2;
  const front = z + serviceAisle / 2;
  const height = containmentTop - rackTop;
  const { glazing, frames, risers, flow } = podHotAisle;

  for (const side of [back, front]) {
    for (const y of [rackTop, containmentTop - 0.046]) {
      frames.push(box(x, side - 0.028, rowLength, 0.056, y, 0.052));
    }
    for (let i = 0; i <= containmentBays; i++) {
      const joint = x + i * containmentPitch;
      frames.push(box(joint - 0.018, side - 0.028, 0.036, 0.056, rackTop, height));
    }
    for (let i = 0; i < containmentBays; i++) {
      const panelX = x + i * containmentPitch + 0.02;
      glazing.push(box(panelX, side - 0.012, containmentPitch - 0.04, 0.024, rackTop + 0.046, height - 0.085));
      for (let rib = 1; rib <= 7; rib++) {
        glazing.push(box(panelX + rib * (containmentPitch - 0.04) / 8, side - 0.014,
          0.009, 0.028, rackTop + 0.046, height - 0.085));
      }
    }
  }
  // Transoms meet the portal header at the ends and leave the door travel clear.
  for (const end of [x + 0.14, x + rowLength - 0.14]) {
    const bottom = raisedFloor + 2.40;
    glazing.push(box(end - 0.013, back, 0.026, serviceAisle, bottom, containmentTop - bottom));
    frames.push(box(end - 0.023, back, 0.046, serviceAisle, bottom - 0.035, 0.045));
  }

  for (let i = 0; i < containmentBays; i++) {
    const bay = x + i * containmentPitch;
    frames.push(box(bay - 0.018, back, 0.036, serviceAisle, containmentTop - 0.038, 0.046));
    if (i !== 2 && i !== 7) {
      glazing.push(box(bay + 0.018, back, containmentPitch - 0.036, serviceAisle, containmentTop, 0.025));
      continue;
    }

    // Leave a real opening in the canopy and enclose the upward path to the shared duct.
    const openingWidth = 0.74;
    const openingDepth = 0.58;
    const lip = (containmentPitch - openingWidth) / 2;
    const openingX = bay + lip;
    const openingZ = z - openingDepth / 2;
    const rise = returnDuctBase - containmentTop;
    const sideWidth = (serviceAisle - openingDepth) / 2;
    glazing.push(
      box(bay + 0.018, back, lip - 0.018, serviceAisle, containmentTop, 0.025),
      box(openingX + openingWidth, back, lip - 0.018, serviceAisle, containmentTop, 0.025),
      box(openingX, back, openingWidth, sideWidth, containmentTop, 0.025),
      box(openingX, openingZ + openingDepth, openingWidth, sideWidth, containmentTop, 0.025),
    );
    for (const edge of [openingX, openingX + openingWidth]) {
      risers.push(box(edge - 0.02, openingZ, 0.04, openingDepth, containmentTop, rise));
    }
    for (const edge of [openingZ, openingZ + openingDepth]) {
      risers.push(box(openingX, edge - 0.02, openingWidth, 0.04, containmentTop, rise));
      for (const y of [containmentTop, returnDuctBase - 0.055]) {
        frames.push(box(openingX - 0.022, edge - 0.028, openingWidth + 0.044, 0.056, y, 0.055));
      }
    }
    flow.push({ x: bay + containmentPitch / 2, z, bottom: containmentTop - 0.27, tip: returnDuctBase - 0.20 });
  }
  frames.push(box(x + rowLength - 0.018, back, 0.036, serviceAisle, containmentTop - 0.038, 0.046));
}

export function podInstalledFibers() {
  return podCabinetRows.flatMap((row) => row.flatMap(({ x, z, angle, kind }) => {
    const rearDirection = angle === 0 ? -1 : 1;
    const rear = rowCenterZ(z) + rearDirection * (rack.depth / 2 - 0.055);
    const trace = (points) => points.map(([dx, y, dz]) => [x + dx, y, rear + rearDirection * dz]);
    if (kind === 'compute') {
      // Continue the existing green fiber bundles from the cabinet rear to the overhead tray.
      const trunkX = 0.30 - rearDirection * 0.21;
      return [-0.018, 0, 0.018].map((offset) => {
        const lane = trunkX + offset;
        return trace([[lane, raisedFloor + 2.08, 0], [lane, rackTop + 0.10, 0.12],
          [lane, fiberTrayLevel - 0.09, 0.29], [lane, fiberTrayLevel + 0.04, serviceAisle / 2 - 0.205]]);
      });
    }
    // On the exterior, the middle four cabinets show green loops at their optical ports.
    return repeat(8, (i) => [0.12, 0.205, 0.29, 0.375, 0.46].map((port) => {
      const y = raisedFloor + 0.425 + i * 0.129;
      return trace([[port, y, -0.012], [port - 0.015, y - 0.054, 0.038],
        [port - 0.046, y - 0.057, 0.046], [port - 0.057, y, 0.003]]);
    })).flat();
  }));
}

// Trace one supply jet from the left fan wall through a front-row compute cabinet.
const frontWall = podLayers[1].devices.find((part) => part.kind === 'podFanWall' && part.angle === Math.PI / 2);
const wallFace = frontWall.x + frontWall.width;
const wallCenterX = frontWall.x + frontWall.width / 2;
const ductY = returnDuctBase + 0.19;
const returnOpening = podHotAisle.flow.findLast(port => port.x < 0 && port.z === aisleViewZ);
const intakeRack = podCabinetRows[3].reduce((nearest, part) =>
  Math.abs(part.x + rack.width / 2 - returnOpening.x) < Math.abs(nearest.x + rack.width / 2 - returnOpening.x) ? part : nearest);
const intakeX = intakeRack.x + rack.width / 2;
const intakeZ = intakeRack.z + rack.depth;
const coldLaneZ = intakeZ + 0.60;
const supplyY = raisedFloor + rack.height * 0.55;
const fanZ = frontWall.z + frontWall.depth * 0.75;
const returnZ = returnOpening.z;
export const podAirCycle = [
  { phase: 'supply', seconds: 3.2, points: [[wallFace, supplyY, fanZ], [wallFace + 0.72, supplyY, fanZ],
    [wallFace + 1.08, supplyY, coldLaneZ], [intakeX, supplyY, coldLaneZ], [intakeX, supplyY, intakeZ]] },
  { phase: 'rack', seconds: 1.3, points: [[intakeX, supplyY, intakeZ], [intakeX, supplyY, intakeRack.z]] },
  { phase: 'rise', seconds: 1.8, points: [[intakeX, supplyY, intakeRack.z], [returnOpening.x, supplyY, returnZ],
    [returnOpening.x, ductY, returnZ]] },
  { phase: 'return', seconds: 3.1, points: [[returnOpening.x, ductY, returnZ], [wallCenterX, ductY, returnZ],
    [wallCenterX, raisedFloor + podFanWallUnit.height, returnZ]] },
];

export function podItServices(slabThickness) {
  const beamDepth = itStoreyHeight - slabThickness - beamClearance;
  const fireY = bridgeTop + 0.42;
  return {
    beams: [-3.75, 2.92].map((z) => box(-halfWidth + 0.6, z, podFootprint.width - 1.2, 0.58, beamClearance, beamDepth)),
    returnDucts: aisleStarts.flatMap((rowZ) => {
      const z = aisleCenter(rowZ) - 0.39;
      const inletTop = raisedFloor + podFanWallUnit.height;
      return [box(wallCenterX - 0.31, z, halfWidth - 1.3 - wallCenterX + 0.31, 0.78, returnDuctBase, 0.38),
        box(wallCenterX - 0.31, z, 0.62, 0.78, inletTop, returnDuctBase - inletTop)];
    }),
    fireRuns: rackRowsZ.flatMap((rowZ) => {
      const z = rowCenterZ(rowZ);
      return [
        [[-halfWidth + 1.3, fireY, z], [halfWidth - 1.3, fireY, z]],
        ...rackColumnsX.flatMap((x) => [rowLength / 4, rowLength * 3 / 4].map((offset) =>
          [[x + offset, fireY, z], [x + offset, fireY - 0.18, z]])),
      ];
    }),
  };
}

const coolantLines = {
  supply: { elevation: 0.27, stagger: 0, portOffset: -0.46 },
  return: { elevation: 0.52, stagger: 0.26, portOffset: 0.46 },
};

const manifoldZ = (z, facesRear, stagger) => facesRear
  ? z + rack.depth - 0.14 - stagger
  : z + 0.14 + stagger;

function underfloorMains(module, x, y, stagger) {
  const start = module.x;
  const end = start + rowLength - 0.12;
  const rowHeaders = rackRowsZ.slice(module.row, module.row + 2).map((z, row) => ({
    compute: manifoldZ(z, cabinetAngle(row, 'compute') !== 0, stagger),
    network: manifoldZ(z, cabinetAngle(row, 'interconnect') !== 0, stagger),
  }));
  const firstSwitch = start + superPodRowSpec.computePerSide * rackPitch - 0.01;
  const secondSwitch = firstSwitch + superPodRowSpec.interconnect * rackPitch;
  return [
    [[x, y, rowHeaders[0].compute], [x, y, rowHeaders[1].compute]],
    ...rowHeaders.map(({ compute, network }) => [[x, y, compute], [firstSwitch, y, compute],
      [firstSwitch, y, network], [secondSwitch, y, network], [secondSwitch, y, compute], [end, y, compute]]),
  ];
}

export function podRackDrops(it) {
  const cabinets = podCabinetRows.flat();
  const liquidDrops = ({ elevation, stagger }) => cabinets.map((cabinet) => {
    const z = manifoldZ(cabinet.z, cabinet.angle !== 0, stagger);
    const x = cabinet.x + rack.width / 2;
    return [[x, it + elevation, z], [x, it + raisedFloor + 0.14, z]];
  });
  const drops = { supply: liquidDrops(coolantLines.supply), return: liquidDrops(coolantLines.return) };
  feedKeys.forEach((key, feed) => {
    drops[key] = cabinets.map((cabinet) => {
      const z = trayFeedZ(cabinet.z, feed);
      const x = cabinet.x + rack.width * (feed ? 0.7 : 0.3);
      return [[x, it + powerTrayLevels[feed], z], [x, it + rackTop, z]];
    });
  });
  return drops;
}

// Facility headers: tower (1F↔RF) and primary chilled (pumps↔CDU). Secondary is podCoolingRoutes.
function podCoolingMains([base, , , roof], { stagger, portOffset }) {
  const towerY = roof + 0.50 + stagger * 0.615;
  const towerHeaderZ = halfDepth - 1.0 + 2 * stagger;
  const mainX = -halfWidth + 0.45 + stagger * 2;
  const mainEndX = halfWidth - 1.5;
  const headerY = base + 5.65 + stagger * 2;
  const deckY = base + 0.33 + stagger;
  const primaryZ = -5.60 - stagger * 2;
  const deckZ = cduBanks[0].z + 0.34 + stagger * 2;
  const portY = base + 0.16 + skidHeight;
  const dropZ = cduBanks[0].z - 0.58 - stagger * 2;
  const tower = [
    [[mainEndX - 0.8, towerY, towerHeaderZ], [mainX, towerY, towerHeaderZ],
      [mainX, headerY, towerHeaderZ], [mainX, headerY, primaryZ], [mainEndX, headerY, primaryZ]],
    ...roofTowers.map(({ x, z, width, depth }) => {
      const portX = x + width / 2 + portOffset;
      return [[portX, towerY, z + depth], [portX, towerY, towerHeaderZ]];
    }),
    ...pumpSkids.map(({ x, z, width, depth }) => {
      const portX = x + width / 2 + Math.sign(portOffset) * podHydraulicSkid.portOffset;
      const rear = z + depth / 2 - podHydraulicSkid.portZ;
      return [[portX, portY, rear], [portX, headerY, rear], [portX, headerY, primaryZ]];
    }),
  ];
  const primary = [
    [[-mainEndX, deckY, deckZ], [mainEndX, deckY, deckZ]],
    ...pumpSkids.map(({ x, z, width, depth }) => {
      const portX = x + width / 2 + Math.sign(portOffset) * podHydraulicSkid.portOffset;
      const front = z + depth / 2 + podHydraulicSkid.portZ;
      return [[portX, portY, front], [portX, headerY, front], [portX, headerY, dropZ],
        [portX, deckY, dropZ], [portX, deckY, deckZ]];
    }),
    ...cduBanks.flatMap((bank) => repeat(4, (i) => {
      const x = cduCenter(bank, i) + portOffset * 0.52;
      return [[x, deckY, deckZ], [x, base + cduDeckHeight, deckZ]];
    })),
  ];
  return { tower, primary };
}

function podModuleCoolingRoutes([base, it], module, index, { elevation, stagger, portOffset }) {
  const bank = cduBanks[index];
  const secondaryX = module.cduX - portOffset;
  const riserX = module.x - 0.43 - stagger + module.pair * 0.81;
  const riserZ = module.z + stagger;
  const branchY = base + 0.34 + stagger;
  const branchZ = bank.z + bank.depth + 0.44 + index * 0.39 + stagger;
  const upperY = it + elevation;
  return [
    ...repeat(4, (i) => {
      const x = cduCenter(bank, i) - portOffset * 0.52;
      const z = bank.z + bank.depth - 0.18;
      return [[x, base + cduDeckHeight, z], [x, branchY, z], [x, branchY, bank.z + bank.depth]];
    }),
    [[cduCenter(bank, 0) - portOffset * 0.52, branchY, bank.z + bank.depth],
      [cduCenter(bank, 3) - portOffset * 0.52, branchY, bank.z + bank.depth]],
    [[secondaryX, branchY, bank.z + bank.depth], [secondaryX, branchY, branchZ],
      [riserX, branchY, branchZ], [riserX, branchY, riserZ], [riserX, upperY, riserZ]],
    ...underfloorMains(module, riserX, upperY, stagger),
  ];
}

function podCoolingRoutes(elevations, coolant) {
  return podModules.flatMap((module, index) =>
    podModuleCoolingRoutes(elevations, module, index, coolant));
}

function podModulePowerRoutes([, it, power, roof], module, index, feed) {
  const { z: roomZ } = batteryRooms[feed];
  const exitZ = roomZ - 0.48;
  const batteryY = roof - 0.66 - feed * 0.28;
  const { ups, input } = lowVoltage[index][feed];
  const inX = input.x + 0.22 * input.width;
  const outX = input.x + 0.76 * input.width;
  const inputZ = input.z + input.depth / 2;
  const inputTop = power + powerBase + input.height;
  const upsX = ups.x + ups.width / 2;
  const upsTop = power + powerBase + ups.height;
  const upsZ = ups.z + ups.depth / 2;
  const batteryZ = upsZ - 0.34;
  const outputZ = upsZ + 0.32;
  const bridgeY = power + 3.12;
  const { z: mainZ, y: mainLevel } = powerMains[feed];
  const mainY = power + mainLevel;
  const routeX = feed ? module.x - 0.36 : module.x + rowLength + 0.36;
  const lower = it + powerTrayLevels[feed];
  const rows = rackRowsZ.slice(module.row, module.row + 2).map((rowZ) => trayFeedZ(rowZ, feed));
  const cabinetFarX = feed ? module.x + rowLength : module.x;
  return [
    [[inX, mainY, mainZ], [inX, mainY, inputZ], [inX, inputTop, inputZ]],
    [[outX, inputTop, inputZ], [outX, bridgeY, inputZ], [upsX, bridgeY, inputZ],
      [upsX, bridgeY, upsZ], [upsX, upsTop, upsZ]],
    [[upsX, batteryY, exitZ], [upsX, batteryY, batteryZ], [upsX, upsTop, batteryZ]],
    [[upsX, upsTop, outputZ], [upsX, bridgeY, outputZ], [routeX, bridgeY, outputZ],
      [routeX, lower, outputZ]],
    [[routeX, lower, rows[0]], [routeX, lower, rows[1]]],
    ...rows.map((endZ) => [[routeX, lower, endZ], [cabinetFarX, lower, endZ]]),
  ];
}

function podPowerRoutes([, it, power, roof], feed) {
  const { x: roomX, z: roomZ, width } = batteryRooms[feed];
  const roofX = roomX + width / 2;
  const exitZ = roomZ - 0.48;
  const batteryY = roof - 0.66 - feed * 0.28;
  const trayY = roof + 2.49;
  const { x: mediumLeft, z: mediumBack, width: mediumWidth, height: mediumHeight } = mediumVoltage[feed];
  const mediumX = mediumLeft + mediumWidth / 2;
  const mediumZ = mediumBack + 0.52;
  const { z: mainZ, y: mainLevel } = powerMains[feed];
  const mainY = power + mainLevel;
  const endX = powerMainEnd;
  return [
    [[-endX, mainY, mainZ], [endX, mainY, mainZ]],
    [[mediumX, power + powerBase + mediumHeight, mediumZ], [mediumX, mainY, mediumZ], [mediumX, mainY, mainZ]],
    [[roofX, trayY, roomZ + 3.065], [roofX, trayY, exitZ], [roofX, batteryY, exitZ]],
    ...batteryRowOffsets.map((offset) => {
      const z = roomZ + offset + 0.465;
      return [[roomX + 0.55, trayY, z], [roomX + width - 0.55, trayY, z]];
    }),
    [[-endX, batteryY, exitZ], [endX, batteryY, exitZ]],
    ...podModules.flatMap((module, index) =>
      podModulePowerRoutes([, it, power, roof], module, index, feed)),
  ];
}

export function podFacilityHeaders(elevations) {
  const supply = podCoolingMains(elevations, coolantLines.supply);
  const ret = podCoolingMains(elevations, coolantLines.return);
  return {
    tower: [...supply.tower, ...ret.tower],
    primary: [...supply.primary, ...ret.primary],
  };
}

export function podCoolingSupports() {
  const supports = [];
  for (const bank of cduBanks) {
    for (const x of [bank.x - 0.16, bank.x + bank.width / 2, bank.x + bank.width + 0.04]) {
      for (const z of [bank.z - 0.18, bank.z + bank.depth + 0.04]) {
        supports.push(box(x, z, 0.12, 0.12, 0, cduDeckHeight - 0.12));
      }
    }
  }
  // Header trestles along the back of the plant.
  for (const x of [-11.4, -6.0, 3.1, 11.4]) {
    for (const z of [-6.52, -5.23]) supports.push(box(x, z, 0.12, 0.12, 0, 5.35));
    supports.push(box(x, -6.52, 0.12, 1.41, 5.35, 0.10));
    supports.push(box(x, -6.19, 0.12, 0.14, 5.45, 0.52));
  }
  return supports;
}

export function podConnections(elevations) {
  return {
    powerA: podPowerRoutes(elevations, 0),
    powerB: podPowerRoutes(elevations, 1),
    supply: podCoolingRoutes(elevations, coolantLines.supply),
    return: podCoolingRoutes(elevations, coolantLines.return),
  };
}

/** Solo micro-module: this module’s 3F power drops, 1F liquid risers, and underfloor mains. */
export function podShowcaseConnections(elevations) {
  const module = podModules[podShowcaseModuleIndex];
  return {
    powerA: podModulePowerRoutes(elevations, module, podShowcaseModuleIndex, 0),
    powerB: podModulePowerRoutes(elevations, module, podShowcaseModuleIndex, 1),
    supply: podModuleCoolingRoutes(elevations, module, podShowcaseModuleIndex, coolantLines.supply),
    return: podModuleCoolingRoutes(elevations, module, podShowcaseModuleIndex, coolantLines.return),
  };
}

export function podShowcaseRackDrops(it) {
  const cabinets = podShowcaseCabinetRows.flat();
  const liquidDrops = ({ elevation, stagger }) => cabinets.map((cabinet) => {
    const z = manifoldZ(cabinet.z, cabinet.angle !== 0, stagger);
    const x = cabinet.x + rack.width / 2;
    return [[x, it + elevation, z], [x, it + raisedFloor + 0.14, z]];
  });
  const drops = { supply: liquidDrops(coolantLines.supply), return: liquidDrops(coolantLines.return) };
  feedKeys.forEach((key, feed) => {
    drops[key] = cabinets.map((cabinet) => {
      const z = trayFeedZ(cabinet.z, feed);
      const x = cabinet.x + rack.width * (feed ? 0.7 : 0.3);
      return [[x, it + powerTrayLevels[feed], z], [x, it + rackTop, z]];
    });
  });
  return drops;
}

export function podShowcaseOverhead() {
  const rows = podShowcaseCabinetRows;
  return {
    fiberTrays: rows.flatMap(([first]) => ladder(first.x, rowCenterZ(first.z), fiberTrayLevel)),
    powerTrays: rows.flatMap(([first]) => powerTrayLevels
      .flatMap((level) => ladder(first.x, rowCenterZ(first.z), level))),
    supports: rows.flatMap(([first]) => [0.24, rowLength / 2, rowLength - 0.24].map((offset) =>
      box(first.x + offset, rowCenterZ(first.z) - 0.24, 0.08, 0.08, rackTop, powerTrayLevels[1] - rackTop + 0.02))),
  };
}

export function podShowcaseFibers() {
  return podInstalledFibers().filter((path) => {
    const [x, , z] = path[0];
    return x >= showcaseX0 - 0.4 && x <= showcaseX1 + 0.4
      && z >= showcaseZ0 - 0.6 && z <= showcaseZ1 + 0.6;
  });
}
