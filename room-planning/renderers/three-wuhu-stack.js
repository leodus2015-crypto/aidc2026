import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { deinterleaveGeometry, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { floors, footprint, zoneColors, alignFloorPlan, superPodCabinetSize, wuhuFloorSize, wuhuStoreyHeights, buildingCapacity, buildingPodPlacements } from '../../js/room-planning/wuhu-floor-layout.js?rev=stack-two-cards';
import { createWuhuEquipment } from './wuhu-equipment.js?rev=stack-two-cards';
import { podFootprint, podAirFloorFootprint, podTop, podLayers, podLayersForFanWalls, podPowerTrays, podCabinetRows, podCapacity, podRaisedFloor, podOverhead, podHotAisle, podItServices, podRouteColors, podCoolingSupports, podFacilityHeaders, podConnections, podRackDrops, podAisleView, podAisleDetails, podInstalledFibers, podShowcaseModule, podShowcaseCabinetRows, podPartInShowcaseModule, podPartInShowcaseAisle, podShowcaseConnections, podShowcaseRackDrops, podShowcaseOverhead, podShowcaseFibers } from './wuhu-pod-layout.js?rev=3d-audit';import { createAtlasRackInspector } from './atlas-rack-inspector.js?rev=atlas-rack-inspector';
import { bindOrbitControlsGate } from './orbit-gate.js?rev=orbit-gate-1';
import { createPodAisleDoors } from './pod-aisle-doors.js?rev=3d-audit';
import { createPodItDimensions } from './pod-it-dimensions.js?rev=stack-two-cards';
import { buildA02FacadeShell } from '../3d/a02-facade.js?rev=building-reveal-11';

const metre = 0.1;
const planScaleX = wuhuFloorSize.width / footprint.width * metre;
const planScaleZ = wuhuFloorSize.depth / footprint.depth * metre;
const equipmentBase = 0.16;
const slabThickness = 0.35;
// Reference dimensions in metres from manufacturer data sheets.
const equipmentHeights = {
  outdoor: 1.08, // legacy Enex (unused on campus RF — replaced by podCoolingTower)
  battery: 1.97,
  podCoolingTower: 5.15,
  podBatteryRoom: 3.2,
  podBattery: 1.97,
  air: 2.00, // Vertiv Liebert CRV (stripped on campus)
  cdu: 2.00, // Huawei TMU liquid-cooling CDU
  hydraulic: 3.20, // Framed hydraulic module with primary headers (figs 8-6 / 8-22)
  medium: 1.60, // Schneider SM6-24
  ups: 1.97, // Schneider Galaxy VL
  transformer: 1.94, // Schneider Trihal 1600 kVA core and coil
  distribution: 2.00, // Schneider PrismaSeT P
  rack: superPodCabinetSize.height,
};
const rackAssets = {
  detail: new URL('../../assets/mdes-3d/rack-42u/rack-42u-open.glb', import.meta.url),
  overview: new URL('../../assets/mdes-3d/rack-42u/rack-42u-open-lod.glb', import.meta.url),
};
const atlasRackAssets = {
  compute: new URL('../../assets/mdes-3d/atlas950-superpod/atlas950-compute.glb', import.meta.url),
  interconnect: new URL('../../assets/mdes-3d/atlas950-superpod/atlas950-interconnect.glb', import.meta.url),
};
const zAxis = new THREE.Vector3(0, 0, 1);
const t = (key, params) => window.AidcI18n.t(key, params);

// Convert PoD metres into plan coordinates, optionally centered on a bay origin.
function podPart(part, originX = footprint.width / 2, originZ = footprint.depth / 2) {
  return { ...part,
    x: originX + part.x * metre / planScaleX,
    z: originZ + part.z * metre / planScaleZ,
    width: part.width * metre / planScaleX,
    depth: part.depth * metre / planScaleZ,
  };
}

// Zones whose 3D content comes from PoD stacks / PoD roof placement — pads only here.
// RF outdoor+battery stay off this set so buildPlate can instance PoD roof meshes (附图 2).
const podSuppliedZones = new Set(['it', 'hydraulic', 'cdu', 'powerA', 'powerB', 'mechanical', 'air']);
const podCampusScale = (() => {
  const planW = podAirFloorFootprint.width * footprint.width / wuhuFloorSize.width;
  const planD = podAirFloorFootprint.depth * footprint.depth / wuhuFloorSize.depth;
  return { planW, planD };
})();

function deviceType(zone, device) {
  // Rooftop: always the 12 MW PoD meshes (not legacy Enex / generic battery boxes).
  if (device.shape === 'tower' || zone.kind === 'outdoor') return 'podCoolingTower';
  if (device.shape === 'battery-room') return 'podBatteryRoom';
  if (zone.kind === 'battery') return 'podBattery';
  if (zone.kind === 'powerA') return device.width > device.depth ? 'transformer' : 'medium';
  if (zone.kind === 'powerB') return device.width > device.depth ? 'distribution' : 'ups';
  if (zone.kind === 'mechanical' || zone.kind === 'it') return 'distribution';
  return zone.kind;
}

export function mount(el) {
  // data-stack-mode="building"|"pod" locks one view (stacked cards, no toggle).
  const stackMode = el.dataset.stackMode || '';
  const lockedBuilding = stackMode === 'building';
  const lockedPod = stackMode === 'pod';
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  // Campus ×16 full PoD stacks are heavy; cap DPR so the frame stays interactive.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'rp-stack-labels';

  const stage = el.querySelector('[data-stack-stage]');
  const toolbar = el.querySelector('[data-stack-toolbar]');
  const buttons = el.querySelector('[data-model-floors]');
  const reset = el.querySelector('[data-stack-reset]');
  const aisleButton = el.querySelector('[data-pod-aisle]');
  const podViewButton = el.querySelector('[data-pod-overview]');
  const podKey = el.querySelector('[data-stack-pod-key]');
  const podSummary = podKey?.querySelector('[data-pod-capacity]');
  const buildingSummary = el.querySelector('[data-building-capacity]');
  const hint = el.querySelector('[data-stack-hint]');
  const buildingCopy = {
    ...buildingCapacity,
    f1: wuhuStoreyHeights[0],
    f2: wuhuStoreyHeights[1],
    f3: wuhuStoreyHeights[2],
  };
  podKey?.querySelectorAll('[data-pod-route]').forEach((item) => {
    item.style.setProperty('--rp-pod-route', `#${podRouteColors[item.dataset.podRoute].toString(16).padStart(6, '0')}`);
  });
  stage.append(renderer.domElement, labels.domElement);
  toolbar.hidden = false;
  stage.hidden = false;

  const scene = new THREE.Scene();
  const building = new THREE.Group();
  scene.add(building);
  const sky = new THREE.HemisphereLight(0xe7f3ff, 0x73818e, 2.6);
  const sun = new THREE.DirectionalLight(0xffeedc, 3);
  sun.position.set(-9, 18, 13);
  const fill = new THREE.DirectionalLight(0xaed7ff, 1.35);
  fill.position.set(8, 7, -12);
  scene.add(sky, sun, fill);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 140);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.minPolarAngle = 0.07;
  controls.maxPolarAngle = Math.PI / 2;
  // Building reveal opens at ~⅓ card (zoom ≈ 0.3); keep the floor open for that pose.
  controls.minZoom = lockedBuilding ? 0.22 : 0.64;
  controls.maxZoom = 8;
  const aisleCamera = new THREE.PerspectiveCamera(52, 1, 0.02, 12);
  let aisleControls;
  let insideAisle = false;
  const orbitGate = bindOrbitControlsGate(controls, el, {
    stage,
    ignoreSelector: '[data-stack-toolbar], [data-stack-pod-key], dialog, button, a, [data-rack-dialog]',
    getExtraControls: () => (aisleControls ? [aisleControls] : []),
  });

  const box = new THREE.BoxGeometry(1, 1, 1);
  const airflowArrowhead = new THREE.ConeGeometry(0.5, 1, 10);
  const pipeGeometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  pipeGeometry.rotateX(Math.PI / 2);
  const deck = new THREE.MeshStandardMaterial({ roughness: 0.87 });
  const fascia = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.24 });
  const trim = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.25 });
  const stripes = new THREE.MeshBasicMaterial({ color: 0xcd9f37 });
  const supply = new THREE.MeshStandardMaterial({ color: 0x2084b5, roughness: 0.45 });
  const returnPipe = new THREE.MeshStandardMaterial({ color: 0xc76b45, roughness: 0.45 });
  const condenserPipe = new THREE.MeshStandardMaterial({ color: 0x3f8f4c, roughness: 0.48 });
  const busway = new THREE.MeshStandardMaterial({ color: 0xd09b43, roughness: 0.48, metalness: 0.2 });
  const surfaces = [deck, fascia, trim, stripes, supply, returnPipe, condenserPipe, busway];
  const zones = new Map();
  const instances = [];
  const loadedRackAssets = new Map();
  const rackScenes = [];
  const rackDialog = el.querySelector('[data-rack-dialog]');
  const rackInspector = rackDialog
    ? createAtlasRackInspector(rackDialog, (kind) => cachedRackAsset(atlasRackAssets[kind]))
    : { dispose() {}, open() {}, close() {}, setLocale() {}, setTheme() {} };
  const inspectButtons = Array.from(podKey?.querySelectorAll('[data-inspect-rack]') ?? []);
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const hitPoint = new THREE.Vector3();
  const rackOutline = new THREE.Box3Helper(new THREE.Box3(), 0x3884dc);
  rackOutline.visible = false;
  scene.add(rackOutline);
  let hoveredTarget;
  let press;
  const equipment = createWuhuEquipment();
  const dummy = new THREE.Object3D();
  let pod;
  let disposed = false;
  const levels = [...floors].reverse();
  const storeyElevations = [0];
  wuhuStoreyHeights.forEach((height) => storeyElevations.push(storeyElevations.at(-1) + height));
  const elevations = storeyElevations.map((height) => height * metre);
  // All-floors view: insert clear air between storeys so 1F/2F/3F/RF read as separate plates.
  const explodeGapM = 8;
  const explodeStoreyElevations = [0];
  wuhuStoreyHeights.forEach((height) => {
    explodeStoreyElevations.push(explodeStoreyElevations.at(-1) + height + explodeGapM);
  });
  const explodeElevations = explodeStoreyElevations.map((height) => height * metre);
  // Pod-only cards skip the heavy whole-building campus mesh.
  const plates = lockedPod
    ? []
    : levels.map((floor, index) => buildPlate(alignFloorPlan(floor), elevations[index], index));
  let campusUnits = [];
  let campusRacks = [];
  let active = null;

  // 0 = floors packed inside shell; 1 = fully exploded all-floors pose (附图).
  let revealAmount = lockedBuilding ? 0 : 1;
  let revealPlaying = false;
  let shellSplit = 0;
  let shellOpacity = lockedBuilding ? 1 : 0;
  const shellMats = [];
  let shellRoot;
  let shellLeft;
  let shellRight;

  function stackY(index) {
    if (active) return 0;
    const packed = elevations[index];
    const exploded = explodeElevations[index];
    return packed + (exploded - packed) * revealAmount;
  }

  function makeInstances(group, geometry, material, matrices) {
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    // Parent scale (campus bay fit) makes the default sphere unreliable.
    mesh.frustumCulled = false;
    instances.push(mesh);
    group.add(mesh);
    return mesh;
  }

  function place(part, anchored = false) {
    dummy.position.set((part.x + (part.width - footprint.width) / 2) * planScaleX,
      (part.base + (anchored ? 0 : part.height / 2)) * metre,
      (part.z + (part.depth - footprint.depth) / 2) * planScaleZ);
    const width = part.width * planScaleX;
    const depth = part.depth * planScaleZ;
    const swap = Math.abs(part.angle) === Math.PI / 2;
    dummy.scale.set(swap ? depth : width, part.height * metre, swap ? width : depth);
    dummy.rotation.set(0, part.angle || 0, 0);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  }

  function addBoxes(group, parts, material) {
    if (parts.length) makeInstances(group, box, material, parts.map((part) => place(part)));
  }

  function assignDevice(group, kind, devices) {
    if (!devices.length) return;
    const matrices = devices.map((part) => place(part, true));
    for (const { geometry, material } of equipment.get(kind)) makeInstances(group, geometry, material, matrices);
  }

  function addConnections(group, runs, material, radius) {
    if (!runs.length) return;
    const direction = new THREE.Vector3();
    const point = ([x, y, z]) => new THREE.Vector3((x - footprint.width / 2) * planScaleX, y * metre,
      (z - footprint.depth / 2) * planScaleZ);
    const matrices = runs.flatMap((run) => run.slice(1).map((end, index) => {
      const a = point(run[index]);
      const b = point(end);
      direction.subVectors(b, a);
      const length = direction.length();
      dummy.position.addVectors(a, b).multiplyScalar(0.5);
      dummy.quaternion.setFromUnitVectors(zAxis, direction.normalize());
      dummy.scale.set(radius * metre * 2, radius * metre * 2, length + radius * metre);
      dummy.updateMatrix();
      return dummy.matrix.clone();
    }));
    makeInstances(group, pipeGeometry, material, matrices);
  }

  function zoneSurface(kind) {
    if (!zones.has(kind)) zones.set(kind, new THREE.MeshStandardMaterial({ roughness: 0.84 }));
    return zones.get(kind);
  }

  function buildSlab(group, index) {
    const { width, depth } = footprint;
    addBoxes(group, [{ x: 0, z: 0, width, depth, base: -slabThickness, height: slabThickness }], deck);
    addBoxes(group, [{ x: -0.35, z: -0.35, width: width + 0.7, depth: depth + 0.7, base: -slabThickness, height: 0.12 }], fascia);
    const framing = [];
    for (const z of [0, depth - 0.44]) {
      framing.push({ x: 0, z, width, depth: 0.44, base: -0.18, height: 0.09 });
    }
    for (const x of [0, width - 0.44]) {
      framing.push({ x, z: 0, width: 0.44, depth, base: -0.18, height: 0.09 });
    }
    for (const x of [1.25, 76.6, 82.5, width - 2.2]) {
      for (const z of [1.2, 53.5, depth - 2.15]) {
        framing.push({ x, z, width: 0.95, depth: 0.95, base: 0, height: index === 3 ? 0.35 : 1.0 });
        framing.push({ x: x - 0.19, z: z - 0.19, width: 1.33, depth: 1.33, base: 0, height: 0.12 });
      }
    }
    addBoxes(group, framing, trim);
    const grating = [];
    for (const x of [76, 84]) {
      for (let z = 5; z < depth - 4; z += 4) {
        grating.push({ x, z, width: 0.21, depth: 1.6, base: 0.13, height: 0.06 });
      }
    }
    addBoxes(group, grating, stripes);
  }

  function buildPlate(floor, elevation, index) {
    const group = new THREE.Group();
    group.position.y = elevation;
    building.add(group);
    buildSlab(group, index);
    const placements = new Map();
    // PoD-supplied zones only keep color pads; Atlas cabinets / skids / trays come from campus stacks.
    for (const zone of floor.zones) {
      addBoxes(group, [{ ...zone, base: 0.01, height: equipmentBase - 0.01 }], zoneSurface(zone.kind));
      if (podSuppliedZones.has(zone.kind)) continue;
      for (const device of zone.equipment) {
        if (device.shape === 'racks' || device.shape === 'racks-half') continue;
        const kind = deviceType(zone, device);
        const placementsForKind = placements.get(kind) ?? [];
        const longCabinet = (kind === 'medium' || kind === 'ups') && device.depth > device.width;
        // Outer RF banks face outward (附图 top/bottom outdoor strips).
        const angle = longCabinet ? Math.PI / 2 : (zone.z > 55 ? Math.PI : 0);
        placementsForKind.push({
          ...device,
          base: equipmentBase,
          height: device.height ?? equipmentHeights[kind],
          angle,
        });
        placements.set(kind, placementsForKind);
      }
    }
    placements.forEach((devices, kind) => assignDevice(group, kind, devices));
    // Building card: floor tags hang on the right of each plate (爆炸构图).
    const labelX = lockedBuilding
      ? wuhuFloorSize.width * metre * 0.22
      : -wuhuFloorSize.width * metre / 2;
    return addFloorLabel(group, floor, index, labelX, wuhuFloorSize.depth * metre * 0.42);
  }

  function addFloorLabel(group, floor, index, x, z) {
    const tag = document.createElement('span');
    tag.className = 'rp-model-layer-label';
    const code = document.createElement('strong');
    code.textContent = floor.code;
    const name = document.createElement('span');
    tag.append(code, name);
    const height = wuhuStoreyHeights[index];
    let dimension;
    if (height !== undefined) {
      dimension = document.createElement('span');
      dimension.className = 'rp-model-layer-height';
      tag.append(dimension);
    }
    const label = new CSS2DObject(tag);
    label.position.set(x, 0, z);
    group.add(label);
    return { floor, group, name, label, height, dimension };
  }

  const podDetailMaterials = (() => {
    const routeMaterials = Object.fromEntries(Object.entries(podRouteColors).map(([kind, color]) =>
      [kind, new THREE.MeshStandardMaterial({ color, roughness: 0.45 })]));
    const trayFrame = new THREE.MeshStandardMaterial({ color: 0x62798a, roughness: 0.5, metalness: 0.35 });
    const fiberFrame = new THREE.MeshStandardMaterial({ color: 0x567f78, roughness: 0.52 });
    const firePipe = new THREE.MeshStandardMaterial({ color: 0x9e3948, roughness: 0.59 });
    const aislePanel = new THREE.MeshStandardMaterial({ color: 0x35454f, roughness: 0.38, metalness: 0.22 });
    const aisleFrame = new THREE.MeshStandardMaterial({ color: 0x36434d, roughness: 0.55, metalness: 0.22 });
    const aisleLight = new THREE.MeshBasicMaterial({ color: 0xebf6ff, toneMapped: false });
    const aisleGlazing = new THREE.MeshStandardMaterial({ color: 0xc8d7df, roughness: 0.42,
      transparent: true, opacity: 0.29, depthWrite: false });
    const returnRiser = new THREE.MeshStandardMaterial({ color: 0x9bb4c6, roughness: 0.48,
      transparent: true, opacity: 0.34, depthWrite: false });
    const hotAir = new THREE.MeshBasicMaterial({ color: 0xec924b, toneMapped: false });
    const installedFiber = new THREE.MeshStandardMaterial({ color: 0x529c7d, roughness: 0.58 });
    surfaces.push(...Object.values(routeMaterials), trayFrame, fiberFrame, firePipe,
      aislePanel, aisleFrame, aisleLight, aisleGlazing, returnRiser, hotAir, installedFiber);
    return { routeMaterials, trayFrame, fiberFrame, firePipe, aislePanel, aisleFrame, aisleLight,
      aisleGlazing, returnRiser, hotAir, installedFiber };
  })();

  // Shared PoD stack used by the cutaway view and by each bay on the building campus.
  // campusLod: keep main headers/risers + structure; drop per-cabinet drops, tiles, fibers, doors.
  function assemblePodStack(parent, {
    originX = footprint.width / 2,
    originZ = footprint.depth / 2,
    interactive = false,
    showLabels = false,
    includeDoors = false,
    includeDimensions = false,
    useAtlasRacks = false,
    deferRacks = false,
    campusLod = false,
    // Single PoD: both ends. Campus hall: only outer ±X ends (empty = no inter-PoD walls).
    fanWallSides = [-1, 1],
  } = {}) {
    const group = new THREE.Group();
    parent.add(group);
    let racks = [];
    let cabinetRows;
    const connections = new THREE.Group();
    group.add(connections);
    let itDimensions;
    let doors;
    let moduleContext;
    let moduleFocus;
    const moduleServices = new THREE.Group();
    moduleServices.visible = false;
    if (interactive && includeDoors) group.add(moduleServices);
    const cabinetTargets = [];
    const mapPart = (part) => podPart(part, originX, originZ);
    const toPlan = (paths) => paths.map((path) => path.map(([x, y, z]) =>
      [originX + x * metre / planScaleX, y, originZ + z * metre / planScaleZ]));
    const {
      routeMaterials, trayFrame, fiberFrame, firePipe, aislePanel, aisleFrame, aisleLight,
      aisleGlazing, returnRiser, hotAir, installedFiber,
    } = podDetailMaterials;
    const layers = fanWallSides.length === 2 && fanWallSides.includes(-1) && fanWallSides.includes(1)
      ? podLayers
      : podLayersForFanWalls(fanWallSides);
    const podPlates = layers.map(({ surfaces: plinths, devices, slab = podFootprint }, index) => {
      const podSlab = mapPart(slab);
      const floor = levels[index];
      const plate = new THREE.Group();
      plate.position.y = elevations[index];
      group.add(plate);
      const soloIt = interactive && includeDoors && floor.id === 'f2';
      if (soloIt) {
        moduleContext = new THREE.Group();
        moduleFocus = new THREE.Group();
        plate.add(moduleContext, moduleFocus);
      }
      const structureHost = soloIt ? moduleContext : plate;
      addBoxes(structureHost, [{ ...podSlab, base: -slabThickness, height: slabThickness }], deck);
      addBoxes(structureHost, [{ ...podSlab, depth: 0.11 * metre / planScaleZ, z: podSlab.z + podSlab.depth,
        base: -slabThickness, height: 0.14 }], fascia);
      // Campus RF: towers/batteries sit on the building roof plate (附图 2), not per-PoD slabs.
      if (campusLod && floor.id === 'rf') {
        plate.visible = false;
        if (!showLabels) return { floor, group: plate, name: null, label: null, height: wuhuStoreyHeights[index] };
        const entry = addFloorLabel(plate, floor, index, (podFootprint.width / 2 + 0.1) * metre, -4.15 * metre);
        return entry;
      }
      plinths.forEach((part) => {
        addBoxes(structureHost, [{ ...mapPart(part), base: part.base ?? 0, height: part.height ?? equipmentBase }],
          zoneSurface(part.kind));
      });
      const byKind = new Map();
      for (const part of devices) {
        const kind = part.kind;
        const items = byKind.get(kind) ?? [];
        items.push({ ...mapPart(part), height: part.height ?? equipmentHeights[kind],
          base: part.base ?? equipmentBase });
        byKind.set(kind, items);
      }
      byKind.forEach((parts, kind) => assignDevice(structureHost, kind, parts));
      if (floor.id === 'f1' && !campusLod) addBoxes(plate, podCoolingSupports().map(mapPart), trayFrame);
      // Power-floor tray ladders are in-floor cabling — cutaway only.
      if (floor.id === 'f3' && !campusLod) addBoxes(plate, podPowerTrays.map(mapPart), trayFrame);
      if (floor.id === 'f2') {
        const solo = soloIt;
        if (!solo) {
          moduleContext = plate;
          moduleFocus = plate;
        }

        if (!campusLod) {
          const focusTiles = podRaisedFloor.tiles.filter((tile) => podPartInShowcaseModule(tile));
          const contextTiles = solo
            ? podRaisedFloor.tiles.filter((tile) => !podPartInShowcaseModule(tile))
            : podRaisedFloor.tiles;
          const focusPedestals = podRaisedFloor.pedestals.filter((tile) => podPartInShowcaseModule(tile));
          const contextPedestals = solo
            ? podRaisedFloor.pedestals.filter((tile) => !podPartInShowcaseModule(tile))
            : podRaisedFloor.pedestals;
          if (solo) addBoxes(moduleFocus, [mapPart(podShowcaseModule.deck)], deck);
          addBoxes(moduleFocus, focusTiles.map(mapPart), deck);
          addBoxes(moduleFocus, focusPedestals.map(mapPart), trayFrame);
          addBoxes(moduleContext, contextTiles.map(mapPart), deck);
          addBoxes(moduleContext, contextPedestals.map(mapPart), trayFrame);
        }
        const rows = podCabinetRows.map((row) => row.map(mapPart));
        cabinetRows = rows;
        if (!deferRacks) {
          if (solo) {
            const focusRows = podShowcaseCabinetRows.map((row) => row.map(mapPart));
            const focusKeys = new Set(focusRows.map((row) => `${row[0].x}:${row[0].z}`));
            const contextRows = rows.filter((row) => !focusKeys.has(`${row[0].x}:${row[0].z}`));
            racks = [
              createRackLayout(moduleFocus, focusRows, useAtlasRacks),
              createRackLayout(moduleContext, contextRows, useAtlasRacks),
            ];
          } else {
            racks = [createRackLayout(plate, rows, useAtlasRacks)];
          }
        }
        if (interactive) {
          const rackBounds = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));
          const showcaseKeys = new Set(podShowcaseCabinetRows.map((row) =>
            `${row[0].x.toFixed(3)}:${row[0].z.toFixed(3)}`));
          rows.forEach((row, i) => {
            const source = podCabinetRows[i][0];
            const showcase = showcaseKeys.has(`${source.x.toFixed(3)}:${source.z.toFixed(3)}`);
            row.forEach((cabinet, j) => {
              const bounds = rackBounds.clone().applyMatrix4(place(cabinet, true)).translate(plate.position);
              cabinetTargets.push({
                bounds, kind: cabinet.kind, row: i + 1, column: j + 1,
                besideDoor: cabinet.besideDoor, showcase,
              });
            });
          });
        }
        // IT overhead trays / fibers are in-floor — omit on campus; keep aisle silhouette.
        if (!campusLod) {
          const focusOverhead = solo ? podShowcaseOverhead() : null;
          const focusTrayKeys = focusOverhead
            ? new Set(focusOverhead.powerTrays.concat(focusOverhead.fiberTrays, focusOverhead.supports)
              .map((part) => `${part.x}:${part.z}:${part.base}`))
            : null;
          const contextPower = focusTrayKeys
            ? podOverhead.powerTrays.concat(podOverhead.supports)
              .filter((part) => !focusTrayKeys.has(`${part.x}:${part.z}:${part.base}`))
            : podOverhead.powerTrays.concat(podOverhead.supports);
          const contextFiber = focusTrayKeys
            ? podOverhead.fiberTrays.filter((part) => !focusTrayKeys.has(`${part.x}:${part.z}:${part.base}`))
            : podOverhead.fiberTrays;
          if (focusOverhead) {
            addBoxes(moduleFocus, focusOverhead.powerTrays.concat(focusOverhead.supports).map(mapPart), trayFrame);
            addBoxes(moduleFocus, focusOverhead.fiberTrays.map(mapPart), fiberFrame);
          }
          addBoxes(moduleContext, contextPower.map(mapPart), trayFrame);
          addBoxes(moduleContext, contextFiber.map(mapPart), fiberFrame);
        }
        const focusPanels = podAisleDetails.panels.filter((part) => podPartInShowcaseAisle(part));
        const contextPanels = solo
          ? podAisleDetails.panels.filter((part) => !podPartInShowcaseAisle(part))
          : podAisleDetails.panels;
        const focusFrames = podAisleDetails.frames.filter((part) => podPartInShowcaseAisle(part))
          .concat(podHotAisle.frames.filter((part) => podPartInShowcaseAisle(part)));
        const contextFrames = solo
          ? podAisleDetails.frames.filter((part) => !podPartInShowcaseAisle(part))
            .concat(podHotAisle.frames.filter((part) => !podPartInShowcaseAisle(part)))
          : podAisleDetails.frames.concat(podHotAisle.frames);
        addBoxes(moduleFocus, focusPanels.map(mapPart), aislePanel);
        addBoxes(moduleContext, contextPanels.map(mapPart), aislePanel);
        addBoxes(moduleFocus, focusFrames.map(mapPart), aisleFrame);
        addBoxes(moduleContext, contextFrames.map(mapPart), aisleFrame);
        if (!campusLod) {
          const focusGlazing = podHotAisle.glazing.filter((part) => podPartInShowcaseAisle(part));
          const contextGlazing = solo
            ? podHotAisle.glazing.filter((part) => !podPartInShowcaseAisle(part))
            : podHotAisle.glazing;
          addBoxes(moduleFocus, focusGlazing.map(mapPart), aisleGlazing);
          addBoxes(moduleContext, contextGlazing.map(mapPart), aisleGlazing);
        }
        const focusRisers = podHotAisle.risers.filter((part) => podPartInShowcaseAisle(part));
        const contextRisers = solo
          ? podHotAisle.risers.filter((part) => !podPartInShowcaseAisle(part))
          : podHotAisle.risers;
        addBoxes(moduleFocus, focusRisers.map(mapPart), returnRiser);
        addBoxes(moduleContext, contextRisers.map(mapPart), returnRiser);
        if (!campusLod) {
          const arrowHeight = 0.23;
          const focusFlow = podHotAisle.flow.filter(({ x, z }) => podPartInShowcaseAisle({ x, z, width: 0, depth: 0 }));
          const contextFlow = solo
            ? podHotAisle.flow.filter(({ x, z }) => !podPartInShowcaseAisle({ x, z, width: 0, depth: 0 }))
            : podHotAisle.flow;
          addConnections(moduleFocus, toPlan(focusFlow.map(({ x, z, bottom, tip }) =>
            [[x, bottom, z], [x, tip - arrowHeight, z]])), hotAir, 0.026);
          makeInstances(moduleFocus, airflowArrowhead, hotAir, focusFlow.map(({ x, z, tip }) =>
            place(mapPart({ x: x - 0.085, z: z - 0.085, width: 0.17, depth: 0.17,
              base: tip - arrowHeight, height: arrowHeight }))));
          if (contextFlow.length) {
            addConnections(moduleContext, toPlan(contextFlow.map(({ x, z, bottom, tip }) =>
              [[x, bottom, z], [x, tip - arrowHeight, z]])), hotAir, 0.026);
            makeInstances(moduleContext, airflowArrowhead, hotAir, contextFlow.map(({ x, z, tip }) =>
              place(mapPart({ x: x - 0.085, z: z - 0.085, width: 0.17, depth: 0.17,
                base: tip - arrowHeight, height: arrowHeight }))));
          }
          const focusLights = podAisleDetails.lights.filter((part) => podPartInShowcaseAisle(part));
          const contextLights = solo
            ? podAisleDetails.lights.filter((part) => !podPartInShowcaseAisle(part))
            : podAisleDetails.lights;
          addBoxes(moduleFocus, focusLights.map(mapPart), aisleLight);
          addBoxes(moduleContext, contextLights.map(mapPart), aisleLight);
          if (solo) {
            addConnections(moduleFocus, toPlan(podShowcaseFibers()), installedFiber, 0.014);
            const contextFibers = podInstalledFibers().filter((path) => {
              const [x, , z] = path[0];
              return !(x >= podShowcaseModule.x - 0.4 && x <= podShowcaseModule.x + podShowcaseModule.rowLength + 0.4
                && z >= Math.min(...podShowcaseModule.rowZs) - 0.6
                && z <= Math.max(...podShowcaseModule.rowZs) + superPodCabinetSize.depth + 0.6);
            });
            addConnections(moduleContext, toPlan(contextFibers), installedFiber, 0.014);
          } else {
            addConnections(moduleContext, toPlan(podInstalledFibers()), installedFiber, 0.014);
          }
        }
        const { beams, returnDucts, fireRuns } = podItServices(slabThickness);
        addBoxes(moduleContext, beams.map(mapPart), fascia);
        addBoxes(moduleContext, returnDucts.map(mapPart), trim);
        if (!campusLod) addConnections(moduleContext, toPlan(fireRuns), firePipe, 0.043);
        if (includeDoors) {
          // Keep door portals on the plate so setSolo can hide non-showcase leaves.
          doors = createPodAisleDoors(plate, podAisleDetails.doorways, metre, draw, () => {});
        }
        if (includeDimensions) {
          itDimensions = createPodItDimensions(moduleContext, metre, slab);
          itDimensions.setDark(window.AidcTheme?.getTheme() === 'dark');
        }
      }
      if (!showLabels) return { floor, group: plate, name: null, label: null, height: wuhuStoreyHeights[index] };
      const entry = addFloorLabel(plate, floor, index, (podFootprint.width / 2 + 0.1) * metre, -4.15 * metre);
      if (floor.id === 'f2') entry.label.element.classList.add('rp-pod-it-floor-label');
      return entry;
    });
    // All-floors: omit power / liquid risers — 16× bundles clutter the exploded stack.
    // Single PoD cutaway keeps headers, cross-floor runs and rack drops.
    if (!campusLod) {
      for (const [kind, paths] of Object.entries(podFacilityHeaders(storeyElevations))) {
        addConnections(connections, toPlan(paths), routeMaterials[kind], 0.20);
      }
      for (const [kind, paths] of Object.entries(podConnections(storeyElevations))) {
        const isPower = kind === 'powerA' || kind === 'powerB';
        addConnections(connections, toPlan(paths), routeMaterials[kind], isPower ? 0.052 : 0.09);
      }
      const rackDrops = podRackDrops(storeyElevations[1]);
      for (const [kind, paths] of Object.entries(rackDrops)) {
        const isPower = kind === 'powerA' || kind === 'powerB';
        addConnections(connections, toPlan(paths), routeMaterials[kind], isPower ? 0.024 : 0.034);
      }
      if (interactive && includeDoors) {
        for (const [kind, paths] of Object.entries(podShowcaseConnections(storeyElevations))) {
          const isPower = kind === 'powerA' || kind === 'powerB';
          addConnections(moduleServices, toPlan(paths), routeMaterials[kind], isPower ? 0.052 : 0.09);
        }
        for (const [kind, paths] of Object.entries(podShowcaseRackDrops(storeyElevations[1]))) {
          const isPower = kind === 'powerA' || kind === 'powerB';
          addConnections(moduleServices, toPlan(paths), routeMaterials[kind], isPower ? 0.024 : 0.034);
        }
      }
    }
    const slabs = layers.map(({ slab = podFootprint }, index) => new THREE.Box3(
      new THREE.Vector3(slab.x * metre, elevations[index] - slabThickness * metre, slab.z * metre),
      new THREE.Vector3((slab.x + slab.width) * metre, elevations[index], (slab.z + slab.depth) * metre),
    ));
    return {
      group, racks, connections, plates: podPlates, cabinetTargets, slabs, itDimensions, doors,
      cabinetRows, moduleContext, moduleFocus, moduleServices,
    };
  }

  function buildPod() {
    return assemblePodStack(scene, {
      interactive: true,
      showLabels: true,
      includeDoors: true,
      includeDimensions: true,
      useAtlasRacks: true,
    });
  }

  // One shared Atlas layout for all campus bays (same GLB parts, many instance matrices).
  // Host Y tracks the IT plate so single-floor / all-floors views stay aligned.
  function attachSharedCampusRacks(campus, units) {
    const banks = [];
    const scratch = new THREE.Matrix4();
    const host = new THREE.Group();
    campus.add(host);
    const f2Index = levels.findIndex((floor) => floor.id === 'f2');
    host.position.y = elevations[f2Index] ?? 0;
    for (const unit of units) {
      const bay = unit.group.parent;
      if (!bay || !unit.cabinetRows) continue;
      bay.updateMatrix();
      // Bay fit is a sibling of the shared host under campus — use bay.matrix, not world.
      for (const row of unit.cabinetRows) {
        banks.push(row.map((cabinet) => {
          scratch.copy(bay.matrix).multiply(place(cabinet, true));
          return { ...cabinet, sharedMatrix: scratch.clone() };
        }));
      }
    }
    if (!banks.length) return null;
    const layout = createRackLayout(host, banks, true, true);
    layout.host = host;
    layout.itElevation = elevations[f2Index] ?? 0;
    return layout;
  }

  function buildPodCampus() {
    const campus = new THREE.Group();
    building.add(campus);
    const units = buildingPodPlacements().map((placement) => {
      const unit = new THREE.Group();
      campus.add(unit);
      const yaw = placement.yaw ?? 0;
      // rotY(π/2): local +X → world +Z, local +Z → world −X. Swap fit axes so the
      // full 1F–RF stack keeps cabinet rows along hall depth (plan Z / vertical in plan).
      const sx = yaw
        ? placement.depth / podCampusScale.planW
        : placement.width / podCampusScale.planW;
      const sz = yaw
        ? placement.width / podCampusScale.planD
        : Math.min(1, placement.depth / podCampusScale.planD);
      unit.scale.set(sx, 1, sz);
      unit.rotation.y = yaw;
      unit.position.set(
        (placement.x - footprint.width / 2) * planScaleX,
        0,
        (placement.z - footprint.depth / 2) * planScaleZ,
      );
      // Exploded stack: equipment + aisle + Atlas + PoD fan walls + cross-floor risers.
      const stack = assemblePodStack(unit, {
        originX: footprint.width / 2,
        originZ: footprint.depth / 2,
        deferRacks: true,
        campusLod: true,
        fanWallSides: placement.fanWallSides ?? [-1, 1],
      });
      stack.placement = placement;
      return stack;
    });
    const shared = attachSharedCampusRacks(campus, units);
    if (shared) units.forEach((unit) => { unit.racks = shared; });
    return units;
  }

  function syncCampusLayers() {
    for (const unit of campusUnits) {
      unit.plates.forEach(({ floor, group }, index) => {
        // Per-PoD RF is empty — building RF plate carries PoD towers/batteries (附图 2).
        group.visible = floor.id === 'rf' ? false : (!active || active === floor.id);
        group.position.y = stackY(index);
      });
      unit.connections.visible = false;
    }
    const shared = campusRacks[0];
    if (shared?.host) {
      const f2Index = levels.findIndex((floor) => floor.id === 'f2');
      shared.host.visible = !active || active === 'f2';
      shared.host.position.y = active === 'f2' ? 0 : stackY(f2Index);
    }
  }

  // Shell before campus so the closed massing is ready as soon as plates exist.
  if (lockedBuilding) {
    const shell = buildA02FacadeShell({
      box,
      width: footprint.width * planScaleX,
      depth: footprint.depth * planScaleZ,
      height: elevations.at(-1) + (equipmentBase + equipmentHeights.podCoolingTower) * metre + 0.2,
    });
    shell.root.visible = true;
    building.add(shell.root);
    shellMats.push(...shell.materials);
    surfaces.push(...shell.materials);
    shellRoot = shell.root;
    shellLeft = shell.left;
    shellRight = shell.right;
  }

  if (!lockedPod) {
    campusUnits = buildPodCampus();
    campusRacks = [...new Set(campusUnits.map((unit) => unit.racks).filter(Boolean))];
  }

  function applyRevealPose() {
    const halfW = footprint.width * planScaleX * 0.55;
    const showFloors = revealAmount > 0.02 || shellOpacity < 0.82;
    plates.forEach(({ group, label }, index) => {
      group.position.y = stackY(index);
      group.visible = showFloors;
      if (label?.element) {
        label.element.style.opacity = String(0.15 + 0.85 * revealAmount);
        label.visible = revealAmount > 0.05;
      }
    });
    syncCampusLayers();
    if (!showFloors) {
      for (const unit of campusUnits) {
        unit.plates.forEach(({ group }) => { group.visible = false; });
      }
      const shared = campusRacks[0];
      if (shared?.host) shared.host.visible = false;
    }
    if (shellLeft && shellRight) {
      shellLeft.position.x = -shellSplit * halfW;
      shellRight.position.x = shellSplit * halfW;
      shellMats.forEach((mat) => {
        mat.opacity = Math.max(0, shellOpacity) * (mat.userData.baseOpacity ?? 1);
        mat.transparent = true;
        mat.depthWrite = shellOpacity > 0.35;
      });
      if (shellRoot) shellRoot.visible = shellOpacity > 0.02;
    }
  }

  // Camera: progress 0 = closed shell ~⅓ of card; 1 = exploded stack ~¾ of card (no overflow).
  function frameReveal(progress = revealAmount) {
    const topPacked = elevations.at(-1) + (equipmentBase + equipmentHeights.podCoolingTower) * metre;
    const topExploded = explodeElevations.at(-1) + (equipmentBase + equipmentHeights.battery) * metre;
    const top = topPacked + (topExploded - topPacked) * progress;
    const targetY = (top - slabThickness * metre) / 2;
    const closed = [11, 8, 16];
    const open = [15, 12, 23.5];
    const offset = closed.map((v, i) => v + (open[i] - v) * progress);
    // Slight −X bias leaves room for right-side floor tags.
    controls.target.set(-0.85 * progress, targetY, 0);
    camera.position.set(...offset).add(controls.target);
    // Ortho zoom: ~0.30 ≈ ⅓ card; ~0.84 ≈ ¾ card with margin inside the stage.
    camera.zoom = 0.30 + 0.54 * progress;
    camera.updateProjectionMatrix();
    controls.update();
    el.dataset.revealZoom = camera.zoom.toFixed(2);
    resize();
  }

  function playBuildingReveal() {
    if (!lockedBuilding || revealPlaying || (revealAmount >= 1 && shellOpacity <= 0)) return;
    revealPlaying = true;
    controls.enabled = false;
    revealAmount = 0;
    shellSplit = 0;
    shellOpacity = 1;
    if (shellRoot) shellRoot.visible = true;
    el.dataset.revealPhase = 'hold';
    applyRevealPose();
    frameReveal(0);
    const started = performance.now();
    const holdMs = new URLSearchParams(window.location.search).has('revealHold') ? 1e9 : 1600;
    const splitMs = 1200;
    const explodeMs = 1500;
    const easeOut = (u) => 1 - (1 - u) ** 3;

    function tick(now) {
      if (disposed) return;
      const elapsed = now - started;
      if (elapsed < holdMs) {
        shellSplit = 0;
        shellOpacity = 1;
        revealAmount = 0;
        el.dataset.revealPhase = 'hold';
        frameReveal(0);
      } else if (elapsed < holdMs + splitMs) {
        const u = easeOut((elapsed - holdMs) / splitMs);
        shellSplit = u;
        shellOpacity = 1 - u;
        revealAmount = 0;
        el.dataset.revealPhase = 'split';
        // Keep ~⅓ framing while facade parts; slight ease toward open begins late in split.
        frameReveal(u * 0.12);
      } else if (elapsed < holdMs + splitMs + explodeMs) {
        const u = easeOut((elapsed - holdMs - splitMs) / explodeMs);
        shellSplit = 1;
        shellOpacity = 0;
        revealAmount = u;
        el.dataset.revealPhase = 'explode';
        frameReveal(0.12 + 0.88 * u);
      } else {
        shellSplit = 1;
        shellOpacity = 0;
        revealAmount = 1;
        if (shellRoot) shellRoot.visible = false;
        el.dataset.revealPhase = 'done';
        applyRevealPose();
        controls.enabled = true;
        revealPlaying = false;
        resetView();
        return;
      }
      applyRevealPose();
      draw();
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function podTargetAt(event) {
    if (active !== 'pod') return undefined;
    const rect = renderer.domElement.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return undefined;
    pointer.set(2 * x - 1, 1 - 2 * y);
    raycaster.setFromCamera(pointer, insideAisle ? aisleCamera : camera);
    const { ray } = raycaster;
    let closest = Infinity;
    let result;
    for (const slab of pod.slabs) {
      if (ray.intersectBox(slab, hitPoint)) closest = Math.min(closest, ray.origin.distanceToSquared(hitPoint));
    }
    let doorLimit = closest;
    for (const cabinet of pod.cabinetTargets) {
      // Solo micro-module: ignore hidden neighbour racks so they cannot steal door picks.
      if (insideAisle && !cabinet.showcase) continue;
      if (!ray.intersectBox(cabinet.bounds, hitPoint)) continue;
      const distance = ray.origin.distanceToSquared(hitPoint);
      if (!cabinet.besideDoor) doorLimit = Math.min(doorLimit, distance);
      if (distance >= closest) continue;
      closest = distance;
      result = cabinet;
    }
    return pod.doors?.pick(raycaster, doorLimit) ?? (result?.besideDoor ? undefined : result);
  }

  function setRackHover(target) {
    if (hoveredTarget === target) return;
    hoveredTarget = target;
    rackOutline.visible = Boolean(target?.bounds);
    if (target?.bounds) rackOutline.box.copy(target.bounds).expandByScalar(0.001);
    renderer.domElement.style.cursor = target ? 'pointer' : '';
    draw();
  }

  function startRackPress(event) {
    press = active === 'pod' && event.isPrimary && event.button === 0
      ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
    setRackHover(undefined);
  }

  function rackPressMoved(event) {
    return press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 7;
  }

  function moveOverRacks(event) {
    if (rackPressMoved(event)) press = null;
    if (event.pointerType === 'mouse' && !event.buttons) setRackHover(podTargetAt(event));
  }

  function cancelRackPress() {
    press = null;
    setRackHover(undefined);
  }

  function finishRackPress(event) {
    const target = press?.id === event.pointerId && !rackPressMoved(event) ? podTargetAt(event) : null;
    press = null;
    if (!target) return;
    if (target.kind === 'door') {
      pod.doors.toggleLeaf(target);
      return;
    }
    const button = inspectButtons.find(({ dataset }) => dataset.inspectRack === target.kind);
    rackInspector.open(target, button);
  }

  function openRackFromButton(event) {
    const button = event.currentTarget;
    const cabinet = pod?.cabinetTargets.find(({ kind, besideDoor, showcase }) =>
      !besideDoor && kind === button.dataset.inspectRack && (!insideAisle || showcase));
    if (cabinet) rackInspector.open(cabinet, button);
  }

  function createRackLayout(parent, banks, useAtlasRacks = false, sharedMatrices = false) {
    const group = new THREE.Group();
    const proxy = new THREE.Group();
    parent.add(group, proxy);
    const cabinets = banks.flat();
    if (!sharedMatrices) {
      assignDevice(proxy, 'compute', cabinets.filter((cabinet) => cabinet.kind === 'compute'));
      assignDevice(proxy, 'network', cabinets.filter((cabinet) => cabinet.kind === 'interconnect'));
    }
    return { group, proxy, banks, useAtlasRacks, sharedMatrices, variants: new Map(), requested: new Set() };
  }

  async function loadRackAsset(url) {
    const { scene: model } = await new GLTFLoader().loadAsync(url.href);
    if (disposed) {
      disposeRackModel(model);
      return [];
    }
    rackScenes.push(model);
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const normalize = new THREE.Matrix4().makeScale(1 / size.x, 1 / size.y, 1 / size.z)
      .multiply(new THREE.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z));
    const parts = [];
    model.traverse((part) => {
      if (!part.isMesh) return;
      const original = part.geometry;
      deinterleaveGeometry(original);
      part.geometry = mergeVertices(original);
      original.dispose();
      parts.push({ geometry: part.geometry, material: part.material,
        local: new THREE.Matrix4().multiplyMatrices(normalize, part.matrixWorld) });
    });
    return parts;
  }

  function cachedRackAsset(url) {
    if (!loadedRackAssets.has(url)) {
      loadedRackAssets.set(url, loadRackAsset(url).catch((error) => {
        loadedRackAssets.delete(url);
        throw error;
      }));
    }
    return loadedRackAssets.get(url);
  }

  async function loadRacks(layout, level) {
    if (layout.requested.has(level)) return;
    layout.requested.add(level);
    const computeUrl = layout.useAtlasRacks ? atlasRackAssets.compute : rackAssets[level];
    const interconnectUrl = layout.useAtlasRacks ? atlasRackAssets.interconnect : rackAssets[level];
    const [compute, interconnect] = await Promise.all([
      cachedRackAsset(computeUrl), cachedRackAsset(interconnectUrl),
    ]);
    if (disposed) return;
    const group = new THREE.Group();
    const kinds = { compute, interconnect };
    const tint = new THREE.Color(0xaec9e4);
    const batches = layout.useAtlasRacks ? [layout.banks.flat()] : layout.banks;
    for (const bank of batches) {
      for (const [kind, parts] of Object.entries(kinds)) {
        const placements = bank.filter((cabinet) => cabinet.kind === kind)
          .map((cabinet) => (cabinet.sharedMatrix ?? place(cabinet, true)).clone());
        if (!placements.length) continue;
        for (const { geometry, material, local } of parts) {
          const mesh = makeInstances(group, geometry, material,
            placements.map((placement) => placement.clone().multiply(local)));
          if (!layout.useAtlasRacks && kind === 'compute') {
            placements.forEach((_, index) => mesh.setColorAt(index, tint));
          }
        }
      }
    }
    layout.variants.set(level, group);
    layout.group.add(group);
    draw();
  }

  function disposeRackModel(model) {
    model.traverse((part) => {
      if (!part.isMesh) return;
      part.geometry.dispose();
      part.material.dispose();
    });
  }

  function updateRackVisibility() {
    const layouts = active === 'pod'
      ? (Array.isArray(pod?.racks) ? pod.racks : (pod?.racks ? [pod.racks] : []))
      : campusRacks;
    for (const layout of layouts) {
      if (!layout) continue;
      if (!layout.requested.has('detail')) {
        loadRacks(layout, 'detail').catch((error) => console.warn('[AIDC] Could not load racks', error));
      }
      const { variants, proxy } = layout;
      const detail = variants.get('detail');
      const visibleModel = detail || variants.get('overview');
      variants.forEach((entry) => { entry.visible = entry === visibleModel; });
      proxy.visible = !visibleModel;
    }
  }

  function draw() {
    if (!stage.clientWidth) return;
    updateRackVisibility();
    if (active === 'pod' && pod.itDimensions.group.visible) {
      pod.itDimensions.alignLabels(camera.position.z < controls.target.z);
    }
    renderer.render(scene, insideAisle ? aisleCamera : camera);
    labels.render(scene, camera);
  }

  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    el.classList.toggle('rp-stack-compact-levels', !active && !lockedBuilding && width < 980);
    const compactDimensions = width < 740;
    el.classList.toggle('rp-pod-dimensions-compact', compactDimensions);
    if (pod) {
      pod.itDimensions.group.visible = !compactDimensions && !insideAisle;
      const itLabel = pod.plates.find(({ floor }) => floor.id === 'f2').label;
      if (compactDimensions) itLabel.position.set((podFootprint.width / 2 + 0.1) * metre, 0, -4.15 * metre);
      else itLabel.position.copy(pod.itDimensions.floorLabelPosition);
    }
    // Building card: tags hang right of the plate; framing keeps them on-stage.
    plates.forEach(({ label }) => {
      label.center.x = lockedBuilding ? 0 : (width < 560 ? 0 : 0.5);
    });
    pod?.plates.forEach(({ label }) => { label.center.x = width < 560 ? 0.5 : 0; });
    const stackTop = elevations.at(-1) + (explodeElevations.at(-1) - elevations.at(-1)) * revealAmount;
    const halfHeight = active === 'pod'
      ? Math.max(1.84, (-podAirFloorFootprint.x * metre + (compactDimensions ? 0.48 : 1.05)) / aspect)
      : Math.max(
        active ? 4.55
          : lockedBuilding ? stackTop * 0.44 + 1.28
            : explodeElevations.at(-1) * 0.55 + 2.4,
        lockedBuilding ? 6.6 / aspect : 8.65 / aspect,
      );
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    aisleCamera.aspect = aspect;
    aisleCamera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    labels.setSize(width, height);
    draw();
  }

  function resetView() {
    if (insideAisle) {
      const { position, target } = podAisleView;
      aisleCamera.position.fromArray(position).multiplyScalar(metre);
      aisleControls.target.fromArray(target).multiplyScalar(metre);
      aisleCamera.position.y += elevations[1];
      aisleControls.target.y += elevations[1];
      aisleControls.update();
      resize();
      return;
    }
    if (lockedBuilding && !active) {
      if (revealPlaying || revealAmount < 1 || shellOpacity > 0.02) {
        frameReveal(revealAmount);
        return;
      }
      revealAmount = 1;
      shellSplit = 1;
      shellOpacity = 0;
      if (shellRoot) shellRoot.visible = false;
      applyRevealPose();
      const top = explodeElevations.at(-1) + (equipmentBase + equipmentHeights.battery) * metre;
      controls.target.set(-0.85, (top - slabThickness * metre) / 2, 0);
      camera.position.set(15, 12, 23.5).add(controls.target);
      // ~¾ of the stage so floors + labels stay inside the card.
      camera.zoom = 0.84;
      camera.updateProjectionMatrix();
      controls.update();
      resize();
      return;
    }
    const top = active === 'pod' ? elevations.at(-1) + podTop * metre
      : active ? (equipmentBase + Math.max(...Object.values(equipmentHeights))) * metre
        : explodeElevations.at(-1) + (equipmentBase + equipmentHeights.battery) * metre;
    controls.target.set(0, (top - slabThickness * metre) / 2, 0);
    // Pull back for the exploded all-floors stack so each plate stays readable.
    const offset = active === 'pod' ? [8, 9, 23] : active ? [12, 17, 23] : [22, 18, 34];
    camera.position.set(...offset).add(controls.target);
    camera.zoom = active ? 1 : 0.58;
    camera.updateProjectionMatrix();
    controls.update();
    resize();
  }

  // Locked cards hide the view toggle; legacy hosts still get 全部楼层 / PoD buttons.
  const selections = lockedBuilding ? [null]
    : lockedPod ? [{ id: 'pod' }]
      : [null, { id: 'pod' }];
  const floorButtons = (lockedBuilding || lockedPod || !buttons) ? [] : selections.map((floor) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rp-floor-button';
    button.addEventListener('click', () => selectView(floor?.id ?? null));
    buttons.append(button);
    return button;
  });
  if (buttons) buttons.hidden = lockedBuilding || lockedPod || floorButtons.length === 0;

  function setAisleView(enabled) {
    insideAisle = enabled;
    controls.enabled = !enabled;
    if (enabled && !aisleControls) {
      aisleControls = new OrbitControls(aisleCamera, renderer.domElement);
      aisleControls.enablePan = true;
      aisleControls.enableZoom = controls.enableZoom;
      // Scene units (layout metres × 0.1): broadside framing of one module.
      aisleControls.minDistance = 0.45;
      aisleControls.maxDistance = 1.65;
      aisleControls.minPolarAngle = Math.PI * 0.18;
      aisleControls.maxPolarAngle = Math.PI * 0.56;
      aisleControls.addEventListener('change', draw);
    }
    if (aisleControls) {
      aisleControls.minDistance = 0.45;
      aisleControls.maxDistance = 1.65;
      aisleControls.enabled = enabled;
    }
    if (pod) {
      // Solo micro-module: hide fan walls / neighbours; show this module’s service risers only here.
      pod.connections.visible = !enabled;
      if (pod.moduleContext) pod.moduleContext.visible = !enabled;
      if (pod.moduleServices) pod.moduleServices.visible = enabled;
      pod.plates.forEach(({ floor, group, label }) => {
        const show = !enabled || floor.id === 'f2';
        group.visible = show;
        if (label) label.visible = !enabled && show;
      });
      pod.doors?.setSolo?.(enabled);
    }
    stage.classList.toggle('rp-pod-aisle-active', enabled);
    podViewButton?.setAttribute('aria-pressed', String(!enabled));
    aisleButton?.setAttribute('aria-pressed', String(enabled));
  }

  function showPodOverview() {
    setAisleView(false);
    setLocale();
    resetView();
  }

  function showModuleView() {
    setAisleView(true);
    setLocale();
    resetView();
  }

  function selectView(id) {
    if (id === 'pod') pod ??= buildPod();
    active = id;
    setAisleView(false);
    if (podViewButton) podViewButton.hidden = active !== 'pod';
    if (aisleButton) aisleButton.hidden = active !== 'pod';
    cancelRackPress();
    building.visible = active !== 'pod';
    if (pod) pod.group.visible = active === 'pod';
    if (podKey) podKey.hidden = active !== 'pod';
    if (buildingSummary) buildingSummary.hidden = active === 'pod';
    plates.forEach(({ floor, group, label }, index) => {
      group.visible = !active || active === floor.id;
      group.position.y = stackY(index);
      if (label) {
        label.visible = !active && revealAmount > 0.05;
        if (label.element && lockedBuilding) {
          label.element.style.opacity = String(0.15 + 0.85 * revealAmount);
        }
      }
    });
    syncCampusLayers();
    floorButtons.forEach((button, index) => button.setAttribute('aria-pressed', String((selections[index]?.id ?? null) === active)));
    setLocale();
    if (!(lockedBuilding && revealPlaying)) resetView();
  }

  function setLocale() {
    const locale = window.AidcI18n.getLocale();
    const metres = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
    const formatHeight = (value) => t('model.height', { height: metres.format(Number(value.toFixed(4))) });
    floorButtons.forEach((button, index) => {
      const floor = selections[index];
      button.textContent = floor?.code ? `${floor.code} ${t(`floors.${floor.id}.name`)}`
        : t(floor?.id === 'pod' ? 'model.pod' : 'model.all',
          floor?.id === 'pod' ? podCapacity : buildingCopy);
      const height = wuhuStoreyHeights[levels.indexOf(floor)];
      if (height !== undefined) button.dataset.layerHeight = formatHeight(height);
    });
    for (const { floor, name, height, dimension } of plates) {
      name.textContent = t(`floors.${floor.id}.name`);
      if (dimension) dimension.textContent = formatHeight(height);
    }
    for (const { floor, name, height, dimension } of pod?.plates ?? []) {
      name.textContent = t(`model.podLayers.${floor.id}`);
      if (dimension) dimension.textContent = formatHeight(height);
    }
    const capacity = { ...podCapacity, npu: podCapacity.npu.toLocaleString(locale) };
    if (podSummary) podSummary.textContent = t('model.podCapacity', capacity);
    if (buildingSummary) buildingSummary.hidden = active === 'pod';
    if (buildingSummary) buildingSummary.textContent = t('model.buildingCapacity', buildingCopy);
    stage.setAttribute('aria-label', t(insideAisle ? 'model.podAisleAria'
      : active === 'pod' ? 'model.podAria' : 'model.aria', active === 'pod' ? capacity : buildingCopy));
    stage.removeAttribute('aria-describedby');
    if (podViewButton) {
      podViewButton.hidden = active !== 'pod';
      podViewButton.textContent = t('model.podView');
      podViewButton.setAttribute('aria-pressed', String(active === 'pod' && !insideAisle));
    }
    if (aisleButton) {
      aisleButton.hidden = active !== 'pod';
      aisleButton.setAttribute('aria-pressed', String(insideAisle));
    }
    if (hint) {
      hint.textContent = t(insideAisle ? 'model.podAisleHint'
        : active === 'pod' ? 'model.podHint' : 'model.buildingHint', buildingCopy);
    }
    rackInspector.setLocale();
  }

  function setTheme(theme) {
    const dark = theme === 'dark';
    pod?.itDimensions.setDark(dark);
    scene.background = new THREE.Color(dark ? 0x15263a : 0xe7eef4);
    deck.color.setHex(dark ? 0x60768a : 0xc9d4df);
    fascia.color.setHex(dark ? 0x354f64 : 0x6d849b);
    trim.color.setHex(dark ? 0x7992a6 : 0x91a5b6);
    zones.forEach((surface, kind) => {
      surface.color.set(zoneColors[kind]).lerp(deck.color, dark ? 0.57 : 0.78);
    });
    draw();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  controls.addEventListener('change', draw);
  reset?.addEventListener('click', resetView);
  podViewButton?.addEventListener('click', showPodOverview);
  aisleButton?.addEventListener('click', showModuleView);
  const rackEvents = {
    pointerdown: startRackPress, pointermove: moveOverRacks, pointerup: finishRackPress,
    pointercancel: cancelRackPress, pointerleave: cancelRackPress,
  };
  Object.entries(rackEvents).forEach(([event, handler]) => renderer.domElement.addEventListener(event, handler));
  inspectButtons.forEach((button) => button.addEventListener('click', openRackFromButton));
  setTheme(window.AidcTheme?.getTheme());
  const floorCode = new URLSearchParams(window.location.search).get('floor');
  const initialView = lockedPod || floorCode === 'pod' ? 'pod'
    : lockedBuilding ? null
      : (floorCode === 'pod' ? 'pod' : null);
  if (lockedBuilding) el.classList.add('rp-stack-building-card');
  selectView(initialView);
  if (lockedPod && new URLSearchParams(window.location.search).get('solo') === '1') {
    setAisleView(true);
    setLocale();
    resetView();
  }
  let revealObserver;
  if (lockedBuilding) {
    applyRevealPose();
    frameReveal(0);
    revealObserver = new IntersectionObserver((entries) => {
      if (disposed || !entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.28)) return;
      revealObserver.disconnect();
      revealObserver = null;
      playBuildingReveal();
    }, { threshold: [0, 0.28, 0.5] });
    revealObserver.observe(el);
  }

  return {
    setLocale,
    setTheme,
    unmount() {
      disposed = true;
      revealObserver?.disconnect();
      observer.disconnect();
      orbitGate.dispose();
      reset?.removeEventListener('click', resetView);
      podViewButton?.removeEventListener('click', showPodOverview);
      aisleButton?.removeEventListener('click', showModuleView);
      Object.entries(rackEvents).forEach(([event, handler]) => renderer.domElement.removeEventListener(event, handler));
      inspectButtons.forEach((button) => button.removeEventListener('click', openRackFromButton));
      rackInspector.dispose();
      pod?.itDimensions?.dispose();
      pod?.doors?.dispose();
      campusUnits.forEach((unit) => unit.doors?.dispose());
      rackOutline.geometry.dispose();
      rackOutline.material.dispose();
      controls.dispose();
      aisleControls?.dispose();
      instances.forEach((mesh) => mesh.dispose());
      box.dispose();
      airflowArrowhead.dispose();
      pipeGeometry.dispose();
      surfaces.forEach((surface) => surface.dispose());
      zones.forEach((surface) => surface.dispose());
      equipment.dispose();
      rackScenes.forEach(disposeRackModel);
      renderer.dispose();
      stage.replaceChildren();
      buttons?.replaceChildren();
      stage.hidden = true;
      if (toolbar) toolbar.hidden = true;
      if (podKey) podKey.hidden = true;
    },
  };
}
