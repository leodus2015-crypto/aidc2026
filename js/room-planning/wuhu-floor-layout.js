// Coordinates are normalized from the supplied diagrams and shared by both views.
export const footprint = { width: 160, depth: 110 };
export const wuhuFloorSize = { width: 133, depth: 92 };
// 1F/2F/3F slab-to-slab heights (m).
export const wuhuStoreyHeights = [9.5, 8.05, 5.5];

// A02 (3D) building: 4 Data Halls × (3 full 12 MW PoDs + ½ PoD) = 14 PoDs, 168 MW nominal.
// Half PoD = 1 micromodule = two cabinet rows; sits against the central support core.
export const buildingCapacity = {
  halls: 4,
  fullPodsPerHall: 3,
  halfPodsPerHall: 1,
  pods: 14,
  nominalMW: 168,
  podMW: 12,
  moduleMW: 3,
  modulesPerFullPod: 4,
  modulesPerHalfPod: 1,
  get modulesPerHall() {
    return this.fullPodsPerHall * this.modulesPerFullPod + this.modulesPerHalfPod;
  },
};

// Atlas 950 SuperPoD compute and LingQu cabinets share the same dimensions in metres.
// https://www.hiascend.com/zh/hardware/cluster
export const superPodCabinetSize = { width: 0.60, depth: 1.40, height: 2.25 };
export const superPodRowSpec = { computePerSide: 8, interconnect: 4, npuPerCompute: 64 };
export const superPodRowKinds = [
  ...Array(superPodRowSpec.computePerSide).fill('compute'),
  ...Array(superPodRowSpec.interconnect).fill('interconnect'),
  ...Array(superPodRowSpec.computePerSide).fill('compute'),
];
const itHallDepth = 35;
const itCrossAisleDepth = 3.2;
const hallWidth = 65;
const hallMarginX = 2.8;

export const zoneColors = {
  // Match AI DC示意图 A02 rooftop (campus-model fanCase / batteryWall).
  outdoor: '#bec0bc', battery: '#92969a', support: '#788798', air: '#298c9c',
  powerA: '#b87b29', powerB: '#b87b29', it: '#3678b1', hydraulic: '#218788',
  cdu: '#377fba', mechanical: '#b87b29', electrical: '#b87b29', cooling: '#298c9c',
};

export const superPodCabinetColors = {
  compute: { housing: '#243950', top: '#6485a5', panel: '#142335', detail: '#829db2' },
  interconnect: { housing: '#435264', top: '#bdcbd7', panel: '#243547', detail: '#9daebc' },
};

// Figure 2 shows 8 compute cabinets, 4 interconnect cabinets, then 8 compute cabinets.
// Face the cold aisle. In plan coordinates, cabinet depth runs along x and width along z.
export function superPodCabinetRows(bank, hall) {
  const count = superPodRowKinds.length;
  const width = superPodCabinetSize.depth * footprint.width / wuhuFloorSize.width;
  const depth = superPodCabinetSize.width * footprint.depth / wuhuFloorSize.depth;
  const pitch = (superPodCabinetSize.width + 0.003) * footprint.depth / wuhuFloorSize.depth;
  const crossAisle = hall.depth * itCrossAisleDepth / itHallDepth;
  const half = (hall.depth - crossAisle) / 2;
  const bankStart = bank.z < hall.z + hall.depth / 2 ? hall.z : hall.z + half + crossAisle;
  const rowStart = bankStart + (half - (pitch * (count - 1) + depth)) / 2;
  return [1, -1].map((front, side) => superPodRowKinds.map((kind, index) => ({
    kind,
    front,
    x: bank.x + bank.width * (0.21 + side * 0.58) - width / 2,
    z: rowStart + pitch * index,
    width,
    depth,
    height: superPodCabinetSize.height,
  })));
}

const zone = (kind, x, z, width, depth, equipment = []) => ({ kind, x, z, width, depth, equipment });
const repeat = (count, draw) => Array.from({ length: count }, (_, index) => draw(index)).flat();
const device = (x, z, width, depth, height, shape = 'box') => ({ x, z, width, depth, height, shape });
const rows = (count, x, z, spacing, width, depth, height) => repeat(count,
  (index) => device(x + spacing * index, z, width, depth, height));

// One full 12 MW PoD bay (4 micromodule columns) for plan/model keys.
const modulePitch = (hallWidth - 2 * hallMarginX) / buildingCapacity.modulesPerHall;
const fullPodWidth = modulePitch * buildingCapacity.modulesPerFullPod;
// Two wings with a center isolation corridor (机房中间隔离墙) — do not collapse this gap.
const wings = [10, 85];
const buildingCenterX = 80;
const sideCores = [2, 151].map((x) => zone('support', x, 3, 7, 104));
const centerCore = zone('support', 76, 3, 8, 104);
const hallOutline = { kind: 'hall', x: 10, z: 58, width: hallWidth, depth: 49 };
const podOutline = { kind: 'pod', x: 10 + hallMarginX, z: 62, width: fullPodWidth, depth: 42 };

// 3 full + ½ PoD per hall; half sits on the center-core side and abuts the next full bay
// (no extra empty modules between 0.5 PoD and its neighbour).
function podBays(wingX) {
  const towardCenter = wingX === wings[0];
  const start = wingX + hallMarginX;
  const bays = [];
  if (towardCenter) {
    for (let pod = 0; pod < buildingCapacity.fullPodsPerHall; pod++) {
      bays.push({
        kind: 'full',
        x: start + fullPodWidth * pod,
        width: fullPodWidth,
        modules: buildingCapacity.modulesPerFullPod,
      });
    }
    bays.push({
      kind: 'half',
      x: start + fullPodWidth * buildingCapacity.fullPodsPerHall,
      width: modulePitch,
      modules: buildingCapacity.modulesPerHalfPod,
    });
  } else {
    bays.push({
      kind: 'half',
      x: start,
      width: modulePitch,
      modules: buildingCapacity.modulesPerHalfPod,
    });
    for (let pod = 0; pod < buildingCapacity.fullPodsPerHall; pod++) {
      bays.push({
        kind: 'full',
        x: start + modulePitch + fullPodWidth * pod,
        width: fullPodWidth,
        modules: buildingCapacity.modulesPerFullPod,
      });
    }
  }
  return bays;
}

const itHallZs = [11, 64];

// 12 full + 4 half PoD units (14 PoD-equivalent). Used to instance PoD 3D stacks in the building.
// Campus stacks are rotated +90° (Y): cabinet rows run along hall depth (plan Z).
// PoD fan walls (local ±X) land on hall front/back and discharge into those cold aisles.
export function buildingPodPlacements() {
  const placements = [];
  let index = 0;
  for (const wingX of wings) {
    for (const hallZ of itHallZs) {
      for (const bay of podBays(wingX)) {
        placements.push({
          id: `pod-${++index}`,
          kind: bay.kind,
          x: bay.x + bay.width / 2,
          z: hallZ + itHallDepth / 2,
          width: bay.width,
          depth: itHallDepth * 0.92,
          modules: bay.modules,
          wingX,
          hallZ,
          // Same element as the 12 MW PoD cutaway; both cold-aisle ends after yaw.
          fanWallSides: [-1, 1],
          // Local +X → world +Z after rotY(π/2); fit local width to hall depth.
          yaw: Math.PI / 2,
        });
      }
    }
  }
  return placements;
}

// Micromodule columns inside one IT hall. Half PoD is the single column nearest the center core.
function hallMicromodules(wingX, hallZ) {
  const count = buildingCapacity.modulesPerHall;
  const towardCenter = wingX === wings[0];
  const halfCol = towardCenter ? count - 1 : 0;
  const bankWidth = modulePitch * 0.72;
  return repeat(count, (col) => {
    const dx = wingX + hallMarginX + modulePitch * col + (modulePitch - bankWidth) / 2;
    const half = col === halfCol;
    return [
      device(dx, hallZ + 2, bankWidth, 13, 8.6, half ? 'racks-half' : 'racks'),
      device(dx, hallZ + 20, bankWidth, 13, 8.6, half ? 'racks-half' : 'racks'),
      device(dx + bankWidth * 0.28, hallZ + (itHallDepth - itCrossAisleDepth) / 2,
        bankWidth * 0.44, itCrossAisleDepth, 3.6),
    ];
  });
}

// Plan-metre helpers: PoD roof meshes are authored in metres (附图 2 / 12 MW PoD).
const planMX = (m) => m * footprint.width / wuhuFloorSize.width;
const planMZ = (m) => m * footprint.depth / wuhuFloorSize.depth;
// 12 MW PoD roof envelopes (see wuhu-pod-layout roofTowers / batteryRooms).
const podTowerPlan = { width: planMX(4.15), depth: planMZ(6.8), height: 5.15 };
const podBatteryRoomPlan = { width: planMX(6.5), depth: planMZ(5.45), height: 3.2 };
const podBatteryPlan = { width: planMX(0.9), depth: planMZ(0.93), height: 1.97 };

function hallBatteryEquipment(wingX, bandZ) {
  // One Data Hall → one battery quadrant (附图: 电池区). PoD rooms + cabinets per bay.
  return podBays(wingX).flatMap((bay) => {
    const rooms = bay.kind === 'full' ? 2 : 1;
    const pitch = bay.width / rooms;
    const roomW = Math.min(podBatteryRoomPlan.width, pitch * 0.88);
    const roomD = Math.min(podBatteryRoomPlan.depth, 16);
    const roomZ = bandZ + (19 - roomD) / 2;
    return repeat(rooms, (r) => {
      const roomX = bay.x + pitch * r + (pitch - roomW) / 2;
      const room = device(roomX, roomZ, roomW, roomD, podBatteryRoomPlan.height, 'battery-room');
      const cabW = podBatteryPlan.width;
      const cabD = podBatteryPlan.depth;
      const cabinets = [0.55, 2.55].flatMap((row) => repeat(bay.kind === 'full' ? 4 : 2, (i) =>
        device(roomX + 0.55 + i * (cabW + planMX(0.22)), roomZ + row, cabW, cabD, podBatteryPlan.height)));
      return [room, ...cabinets];
    });
  });
}

function hallCoolingTowers(wingX, bandZ) {
  // Outer outdoor strip per Data Hall edge (附图: 室外冷源). Same 3+1 cell count as PoD RF.
  return podBays(wingX).flatMap((bay) => {
    const cells = bay.kind === 'full' ? 3 : 1;
    const pitch = bay.width / cells;
    const width = Math.min(podTowerPlan.width, pitch * 0.9);
    const depth = Math.min(podTowerPlan.depth, 8.8);
    return repeat(cells, (i) =>
      device(bay.x + pitch * i + (pitch - width) / 2, bandZ + (10 - depth) / 2,
        width, depth, podTowerPlan.height, 'tower'));
  });
}

function roof() {
  // 附图 2: 辅助区十字 + 每 Hall 外侧室外冷源、内侧电池区（PoD 屋面元素）。
  return [
    zone('support', 10, 49, 140, 12),
    ...[2, 151].map((x) => zone('support', x, 23, 7, 66)),
    ...wings.flatMap((x) => [
      ...[8, 92].map((z) => zone('outdoor', x - 7, z, 72, 10, hallCoolingTowers(x, z))),
      ...[27, 64].map((z) => zone('battery', x + 3, z, 62, 19, hallBatteryEquipment(x, z))),
    ]),
  ];
}

function airStrip(x, z, depth) {
  return zone('air', x, z, hallWidth, depth, rows(buildingCapacity.modulesPerHall,
    x + hallMarginX + 0.15, z + 1.1, modulePitch, modulePitch * 0.7, depth - 2.2, 3.9));
}

function hallPowerEquipment(wingX, bandZ, feed) {
  // Medium-voltage / UPS lineups per PoD bay; half PoD gets a single shorter lineup.
  return podBays(wingX).flatMap((bay) => {
    const units = bay.kind === 'full' ? 4 : 1;
    const pitch = bay.width / units;
    const cabinetW = Math.min(2.05, pitch * 0.7);
    const deep = feed === 'powerA' ? 9.3 : 8.6;
    const cabinets = repeat(units, (i) =>
      device(bay.x + pitch * i + (pitch - cabinetW) / 2, bandZ + 2, cabinetW, deep, 9.1));
    if (bay.kind === 'half') return cabinets;
    return [
      ...cabinets,
      device(bay.x + bay.width * 0.18, bandZ + 13.2, bay.width * 0.64, 1.9, 5.8),
    ];
  });
}

function power() {
  return [
    ...sideCores, centerCore,
    ...wings.flatMap((x) => [
      ...[4, 48, 57, 101].map((z) => airStrip(x, z, 5)),
      // Outer A / inner B feeds per hall, equipment densified to 14 PoD nominal.
      ...[[10, 'powerA'], [29, 'powerB'], [63, 'powerB'], [82, 'powerA']].map(([z, kind]) =>
        zone(kind, x, z, hallWidth, 18, hallPowerEquipment(x, z, kind))),
    ]),
  ];
}

function it() {
  return [
    ...sideCores, centerCore,
    ...wings.flatMap((x) => [
      ...[4, 46, 57, 99].map((z) => airStrip(x, z, 7)),
      // Two Data Halls per wing; each hall = 3 full PoDs + ½ PoD at the center core.
      ...[11, 64].map((z) => zone('it', x, z, hallWidth, itHallDepth, hallMicromodules(x, z))),
    ]),
  ];
}

// One hydraulic skid per full PoD bay; a narrower skid for the half PoD at the center.
function hallHydraulicSkids(wingX, bandZ, bandDepth) {
  return podBays(wingX).map((bay) => {
    const inset = bay.kind === 'full' ? 0.35 * modulePitch : 0.1 * modulePitch;
    const width = bay.kind === 'full' ? fullPodWidth * 0.88 : modulePitch * 0.8;
    const depth = bay.kind === 'full' ? bandDepth - 4 : bandDepth - 4.8;
    const z = bay.kind === 'full' ? bandZ + 2 : bandZ + 2.4;
    return device(bay.x + inset, z, width, depth, 6.5, bay.kind === 'full' ? 'skid' : 'skid-half');
  });
}

function cooling() {
  return [
    ...sideCores,
    ...wings.flatMap((x, wing) => [
      ...[4, 84].map((z) => zone('hydraulic', x, z, hallWidth, 22, hallHydraulicSkids(x, z, 22))),
      ...[27, 72].map((z) => zone('cdu', x, z, hallWidth, 11, [
        // TMU rows follow micromodule columns (13 per hall band).
        ...rows(buildingCapacity.modulesPerHall, x + hallMarginX + 0.2, z + 1.35,
          modulePitch, modulePitch * 0.55, 1.7, 6.5),
        ...rows(buildingCapacity.modulesPerHall, x + hallMarginX + 0.2, z + 7.35,
          modulePitch, modulePitch * 0.55, 1.7, 6.5),
      ])),
      ...[39, 56].map((z) => {
        const electricalX = wing ? x + 20 : x + 12;
        const skidX = wing ? x + 2 : x + 46;
        return [zone('mechanical', electricalX, z, 32, 15, repeat(4, (index) =>
          device(electricalX + 2, z + 1.5 + 3.4 * index, 27.5, 1.5, 5.8))),
        zone('hydraulic', skidX, z, 17, 15, [device(skidX + 1.4, z + 1, 14, 12, 6.5, 'skid')])];
      }).flat(),
    ]),
  ];
}

export const floors = [
  { id: 'rf', code: 'RF', zones: roof(), outlines: [{ kind: 'hall', x: 2, z: 61, width: 73, depth: 45 }] },
  { id: 'f3', code: '3F', zones: power(), outlines: [hallOutline, { ...podOutline, z: 61, depth: 43 }] },
  { id: 'f2', code: '2F', zones: it(), outlines: [
    { ...hallOutline, z: 63, depth: 36 },
    // Full PoD key: first three micromodule bays of the lower-left hall (away from center half PoD).
    { kind: 'pod', x: 10 + hallMarginX, z: 63.6, width: fullPodWidth, depth: itHallDepth + 0.8 },
  ] },
  { id: 'f1', code: '1F', zones: cooling(), outlines: [
    hallOutline,
    { ...podOutline, z: 72, depth: 34 },
  ] },
];

// Finish the detailed drawings on a common grid. The overview and 3D model use the source layout.
const planBands = {
  rf: { start: 8, strips: [[8, 10], [27, 27], [49, 12], [64, 27], [92, 10]] },
  f3: { start: 4, strips: [[4, 5], [10, 17], [29, 17], [48, 5], [57, 5], [63, 17], [82, 17], [101, 5]] },
  f2: { start: 4, strips: [[4, 7], [11, 32], [46, 7], [57, 7], [64, 32], [99, 7]] },
  f1: { start: 4, strips: [[4, 22], [27, 10], [39, 14], [56, 14], [72, 10], [84, 22]] },
};
const planGap = 2;
const planWingWidth = 63;
const planWings = [11, 86];
const planSkidWidth = 17;

function fitPlanZone(zone, bounds) {
  const scaleX = bounds.width / zone.width;
  const scaleZ = bounds.depth / zone.depth;
  return { ...zone, ...bounds, equipment: zone.equipment.map((part) => ({
    ...part,
    x: bounds.x + (part.x - zone.x) * scaleX,
    z: bounds.z + (part.z - zone.z) * scaleZ,
    width: part.width * scaleX,
    depth: part.depth * scaleZ,
  })) };
}

function adjacentHydraulicBand(cdu, zones) {
  return zones.find((zone) => zone.kind === 'hydraulic' && zone.x === cdu.x && zone.width === cdu.width
    && (zone.z + zone.depth + planGap === cdu.z || cdu.z + cdu.depth + planGap === zone.z));
}

function alignCduGroups(zones) {
  return zones.map((zone) => {
    if (zone.kind !== 'cdu') return zone;
    const hydraulic = adjacentHydraulicBand(zone, zones);
    const equipment = hydraulic.equipment.flatMap((skid) => {
      // Huawei TMU plan footprint: ~0.7–0.9 m face, deeper body, two rows under each skid.
      const pitch = skid.width / 8;
      const width = pitch * 0.62;
      const depth = Math.min(zone.depth - 2.4, 2.4);
      const x = skid.x + (pitch - width) / 2;
      return [1.0, zone.depth - depth - 1.0].flatMap((offset) =>
        rows(8, x, zone.z + offset, pitch, width, depth, 6.5));
    });
    return { ...zone, equipment };
  });
}

export function alignFloorPlan(floor) {
  const { start, strips } = planBands[floor.id];
  const isRoof = floor.id === 'rf';
  const wingWidth = isRoof ? 68 : planWingWidth;
  const rightWing = isRoof ? planWings[0] + wingWidth + planGap : planWings[1];
  let nextZ = start;
  const bands = new Map(strips.map(([sourceZ, depth]) => {
    const z = nextZ;
    nextZ += depth + planGap;
    return [sourceZ, { z, depth }];
  }));

  const fittedZones = floor.zones.map((zone) => {
    if (zone.kind === 'support') {
      if (zone.width > planWingWidth) return fitPlanZone(zone, { ...bands.get(zone.z), x: 11, width: 138 });
      if (isRoof) return { ...zone, z: 20, depth: 70 };
      return { ...zone, z: 4, depth: 102 };
    }

    // Use zone centre — RF outdoor pads start at wingX-7 (78) which is left of buildingCenterX.
    const wing = Number(zone.x + zone.width / 2 >= buildingCenterX);
    const base = wing ? rightWing : planWings[0];
    const band = bands.get(zone.z);
    if (zone.kind === 'mechanical' || (zone.kind === 'hydraulic' && zone.width < 20)) {
      const isPower = zone.kind === 'mechanical';
      const width = isPower ? wingWidth - planSkidWidth - planGap : planSkidWidth;
      const offset = isPower ? 0 : wingWidth - planSkidWidth;
      return fitPlanZone(zone, { ...band, x: base + (wing ? wingWidth - offset - width : offset), width });
    }
    return fitPlanZone(zone, { ...band, x: base, width: wingWidth });
  });
  const zones = floor.id === 'f1' ? alignCduGroups(fittedZones) : fittedZones;

  const scaleX = planWingWidth / hallOutline.width;
  const outlines = floor.outlines.map((outline) => {
    if (outline.kind === 'hall') {
      const z = { rf: 62, f3: 56, f2: 64, f1: 56 }[floor.id];
      const bottom = floor.id === 'f2' ? 98 : 106;
      const x = isRoof ? 2 : planWings[0];
      return { ...outline, x, z, width: planWings[0] + wingWidth - x, depth: bottom - z };
    }

    if (floor.id === 'f1') {
      // Mark the leftmost full PoD hydraulic skid (+ its CDU strip); pad outside so the
      // dashed stroke does not cover the teal skid fill.
      const cdu = zones.find((zone) => zone.kind === 'cdu' && zone.x === planWings[0] && zone.z > footprint.depth / 2);
      const skid = adjacentHydraulicBand(cdu, zones).equipment[0];
      const pad = 1.8;
      const z = cdu.z + 0.35;
      return {
        ...outline,
        x: skid.x - pad,
        z,
        width: skid.width + pad * 2,
        depth: skid.z + skid.depth + pad - z,
      };
    }

    // On 3F, place both sides of the POD outline in the gaps between power modules.
    const xOffset = floor.id === 'f3' ? 3 : 0;
    const position = { x: planWings[0] + (outline.x - hallOutline.x) * scaleX + xOffset, width: outline.width * scaleX };
    if (floor.id !== 'f2') return { ...outline, ...position };
    const { z, depth } = bands.get(64);
    return { ...outline, ...position, z: z + (outline.z - 64) * depth / itHallDepth,
      depth: outline.depth * depth / itHallDepth };
  });

  return { ...floor, zones, outlines };
}
