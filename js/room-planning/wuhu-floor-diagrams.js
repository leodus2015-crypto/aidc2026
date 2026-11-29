import { floors, footprint, zoneColors, alignFloorPlan, superPodCabinetColors, superPodCabinetRows, wuhuFloorSize, wuhuStoreyHeights } from './wuhu-floor-layout.js?rev=stack-two-cards';
import { projectSection, wideSection as section } from './section-projection.js?rev=wide';

const svgNamespace = 'http://www.w3.org/2000/svg';
const rackTopView = new URL('../../assets/mdes-3d/rack-42u/rack-42u-open-top.png', import.meta.url).href;
const t = (key) => window.AidcI18n.t(key);
const planColors = { ...zoneColors, powerB: '#9257a0' };
// The 2D reference plan supplies the illustrative dimensions shown on these drawings.
const referenceDimensions = { length: `${wuhuFloorSize.width} m`, width: `${wuhuFloorSize.depth} m` };

function element(tag, attrs, text) {
  const node = document.createElementNS(svgNamespace, tag);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
  if (text) node.textContent = text;
  return node;
}

function rectangle(part, attrs = {}) {
  return element('rect', { x: part.x, y: part.z, width: part.width, height: part.depth, ...attrs });
}

function rackBank(bank, hall, detailed) {
  const group = element('g', { 'aria-hidden': 'true' });
  superPodCabinetRows(bank, hall).forEach((cabinets) => {
    const row = element('g', { class: 'rp-superpod-row' });
    cabinets.forEach((cabinet) => {
      const { top, housing } = superPodCabinetColors[cabinet.kind];
      row.append(rectangle(cabinet, {
        'data-cabinet-kind': cabinet.kind, fill: top, stroke: housing, 'stroke-width': 0.11,
      }));
      if (detailed) {
        const { x, z, width, depth, front } = cabinet;
        row.append(element('image', {
          href: rackTopView, x, y: z, width, height: depth, opacity: 0.72, preserveAspectRatio: 'none',
          transform: front === 1 ? '' : `rotate(180 ${x + width / 2} ${z + depth / 2})`,
        }));
      }
    });
    group.append(row);
  });
  return group;
}

function floorPlate(floor, { detailed = false, superPodRacks = true } = {}) {
  const group = element('g', {});
  const shape = detailed ? { rx: 2.5 } : {};
  group.append(rectangle({ x: 0, z: 0, ...footprint }, { class: 'rp-plan-slab', ...shape }));
  floor.zones.forEach((zone) => {
    const color = (detailed ? planColors : zoneColors)[zone.kind];
    group.append(rectangle(zone, { class: 'rp-plan-zone', fill: color, stroke: color, ...(detailed ? { rx: 0.65 } : {}) }));
    zone.equipment.forEach((device) => {
      if (superPodRacks && (device.shape === 'racks' || device.shape === 'racks-half')) {
        group.append(rackBank(device, zone, detailed));
        return;
      }
      group.append(rectangle(device, { class: 'rp-plan-device', fill: color }));
      if (detailed && (device.shape === 'tower' || device.shape === 'fan')) {
        group.append(element('circle', {
          cx: device.x + device.width / 2, cy: device.z + device.depth / 2, r: 1.55,
          class: 'rp-plan-fan',
        }));
      }
    });
  });
  if (!detailed) return group;

  floor.zones.forEach((zone) => {
    if (zone.kind === 'hydraulic' && zone.width < 20) return;
    let x = zone.x + zone.width / 2;
    if (floor.id === 'f1' && zone.x < footprint.width / 2 && (zone.kind === 'cdu' || zone.kind === 'hydraulic')) {
      const equipmentEnd = Math.max(...zone.equipment.map((part) => part.x + part.width));
      x = (equipmentEnd + zone.x + zone.width) / 2;
    }
    const y = zone.z + zone.depth / 2;
    const rotation = zone.kind === 'support' && zone.width < 12 ? { transform: `rotate(-90 ${x} ${y})` } : {};
    group.append(element('text', {
      x, y, class: 'rp-plan-zone-label', ...rotation,
    }, t(`zone.${zone.kind}`)));
  });
  floor.outlines.forEach((outline) => {
    group.append(rectangle(outline, { class: `rp-plan-outline rp-plan-outline--${outline.kind}`, rx: 0.75 }));
    if (outline.kind === 'pod') {
      // Use the equipment gaps next to the upper edge on the power and cooling floors.
      const badgeOffset = { f1: -4.4, f3: -1 }[floor.id] ?? 1.2;
      const badge = element('g', { class: 'rp-plan-pod-badge', transform: `translate(${outline.x + 1.2} ${outline.z + badgeOffset})` });
      badge.append(
        rectangle({ x: 0, z: 0, width: 10.4, depth: 4.7 }, { rx: 0.75 }),
        element('text', { x: 5.2, y: 2.35 }, 'POD'),
      );
      group.append(badge);
    }
  });
  return group;
}

const standardSectionHeights = [8, 7, 7];
const sectionAngle = Math.atan2(section.widthY, section.widthX) * 180 / Math.PI;

function sectionModuleLabels(floor, index, podOutline) {
  const labels = floor.zones.filter((zone) => {
    if (zone.kind === 'support' || zone.kind === 'cdu' || zone.width < 20) return false;
    return zone.kind !== 'air' || zone.z < footprint.depth * 0.1 || zone.z >= footprint.depth * 0.9;
  });
  return labels.map((zone) => {
    const depth = zone.z + zone.depth / 2;
    const nearPod = podOutline && zone.x < podOutline.x + podOutline.width && depth >= podOutline.z;
    const center = projectSection((zone.x + zone.width * (nearPod ? 0.76 : 0.5)) / footprint.width,
      depth / footprint.depth, index);
    return element('text', {
      class: 'rp-plan-module-label',
      'font-size': 22,
      transform: `translate(${center.x},${center.y}) rotate(${sectionAngle})`,
    }, t(`sections.modules.${zone.kind}`));
  });
}

function sectionDimensions(heights) {
  const x = 870;
  const dimensions = element('g', { class: 'rp-plan-dimensions', 'font-size': section.dimensionSize });
  heights.forEach((height, index) => {
    const upper = projectSection(1, 0, index + 1).y + 6;
    const lower = projectSection(1, 0, index).y - 6;
    dimensions.append(
      element('path', { d: `M${x - 17},${upper}h17V${lower}h-17` }),
      element('text', { x: x - 35, y: (upper + lower) / 2, 'text-anchor': 'middle',
        'dominant-baseline': 'middle' }, `${Number.parseFloat(height.toFixed(2))} m`),
    );
  });
  return dimensions;
}

const podFlows = [
  { kind: 'power', from: 2, to: 3, tipGap: 0 },
  { kind: 'power', from: 2, to: 1 },
  { kind: 'cooling', from: 0, to: 1 },
];

function podPoint(x, depth, floor) {
  return projectSection(x / footprint.width, depth / footprint.depth, floor);
}

function flowArrow(kind, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  const shoulder = length - Math.min(22, length * 0.48);
  const headWidth = Math.min(11, length * 0.32);
  const angle = Math.atan2(-dx, dy) * 180 / Math.PI;
  return element('path', {
    d: `M-3.5,0H3.5V${shoulder}H${headWidth}L0,${length}L${-headWidth},${shoulder}H-3.5Z`,
    transform: `translate(${start.x},${start.y}) rotate(${angle})`,
    class: `rp-pod-flow-arrow rp-pod-flow--${kind}`,
  });
}

function sameFloorFlows(index) {
  const overlay = element('g', { class: 'rp-pod-overlay', 'aria-hidden': 'true' });
  // Positions are measured in rows in the five-band standard floor plan.
  const flows = [
    { kind: 'cooling', x: 0.10, from: 0.63, to: 1.36 },
    { kind: 'power', x: 0.43, from: 2.32, to: 1.63 },
    { kind: 'power', x: 0.43, from: 2.68, to: 3.37 },
    { kind: 'cooling', x: 0.10, from: 4.37, to: 3.64 },
  ];
  flows.forEach(({ kind, x, from, to }) => {
    overlay.append(flowArrow(kind, projectSection(x, from / 5, index), projectSection(x, to / 5, index)));
  });
  return overlay;
}

function sectionPodFlows(outline) {
  const overlay = element('g', { class: 'rp-pod-overlay', 'aria-hidden': 'true' });
  const depth = outline.z + outline.depth / 2;
  podFlows.forEach(({ kind, from, to, tipGap = 18 }) => {
    const start = podPoint(outline.x, depth, from);
    const end = podPoint(outline.x, depth, to);
    const direction = Math.sign(end.y - start.y);
    overlay.append(flowArrow(kind,
      { x: start.x, y: start.y + 18 * direction },
      { x: end.x, y: end.y - tipGap * direction }));
  });

  return overlay;
}

export function drawStack(container, standardFloors) {
  const isStandard = Boolean(standardFloors);
  const svg = element('svg', {
    viewBox: section.viewBox, role: 'group', 'aria-label': t(isStandard ? 'sections.diagram2d' : 'sections.diagram3d'),
    'aria-describedby': `${isStandard ? 'section-2d-flow-description' : 'section-pod-description'} section-height-note`,
  });
  const podOutline = isStandard ? null : floors.find((floor) => floor.id === 'f2').outlines.find((outline) => outline.kind === 'pod');
  [...(standardFloors ?? floors)].reverse().forEach((floor, index) => {
    const link = element('a', {
      href: isStandard ? 'layout-2d.html?view=plan#viewport' : `layout-3d.html?floor=${floor.code}#viewport`,
      class: 'rp-plan-layer', 'aria-label': floor.code,
    });
    const plate = floorPlate(floor, { superPodRacks: !isStandard });
    const origin = projectSection(0, 0, index);
    plate.setAttribute('transform', `matrix(${section.widthX / footprint.width} ${section.widthY / footprint.width} ${section.depthX / footprint.depth} ${section.depthY / footprint.depth} ${origin.x} ${origin.y})`);
    if (podOutline && floor.id === 'f2') plate.append(rectangle(podOutline, { class: 'rp-pod-boundary' }));
    const label = projectSection(1, 0, index);
    link.append(plate, ...sectionModuleLabels(floor, index, podOutline), element('text', {
      x: label.x + 12, y: label.y, class: 'rp-plan-layer-label', 'font-size': section.floorLabelSize,
    }, floor.code));
    svg.append(link);
    if (isStandard && floor.id !== 'rf') svg.append(sameFloorFlows(index));
  });
  if (podOutline) svg.append(sectionPodFlows(podOutline));
  svg.append(sectionDimensions(isStandard ? standardSectionHeights : wuhuStoreyHeights));
  container.replaceChildren(svg);
}

export function drawFloor(container, floor) {
  const aligned = alignFloorPlan(floor);
  const svg = element('svg', {
    viewBox: '-15 -14 177 126', role: 'img',
    'aria-label': `${floor.code} ${t(`floors.${floor.id}.name`)} · ${referenceDimensions.length} × ${referenceDimensions.width}`,
    'aria-describedby': 'plan-dimension-note',
  });
  svg.append(floorPlate(aligned, { detailed: true }),
    planDimension(footprint.width, referenceDimensions.length, 'translate(0 -5.5)'),
    planDimension(footprint.depth, referenceDimensions.width, `translate(-5.5 ${footprint.depth}) rotate(-90)`));
  container.replaceChildren(svg, planLegend(aligned));
}

function planDimension(span, label, transform) {
  const group = element('g', { class: 'rp-floor-dimension', transform });
  group.append(
    element('path', { d: `M0 0H${span} M0 3.5V-1.6 M${span} 3.5V-1.6 M2.2 -1.3L0 0l2.2 1.3 M${span - 2.2} -1.3L${span} 0l-2.2 1.3` }),
    element('text', { x: span / 2, y: -2.4, 'text-anchor': 'middle' }, label),
  );
  return group;
}

function planLegend(floor) {
  const legend = document.createElement('ul');
  legend.className = 'rp-plan-colors';
  legend.setAttribute('aria-label', t('plan.colorKey'));
  for (const kind of new Set(floor.zones.map((zone) => zone.kind))) {
    const item = document.createElement('li');
    item.style.setProperty('--zone-color', planColors[kind]);
    item.textContent = t(`zone.${kind}`);
    legend.append(item);
  }
  return legend;
}
