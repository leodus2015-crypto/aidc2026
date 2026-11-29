import { roofRows, standardFloorRows } from './standard-floor-rows.js?rev=roof-layout';
import { floors, footprint } from './wuhu-floor-layout.js?rev=shared-sections';

const { width, depth } = footprint;
// Preserve the .03-unit margins from the original 2 × 1.1 floor plan.
const xInset = width * (0.03 / 2);
const zInset = depth * (0.03 / 1.1);

const moduleKinds = {
  hvac: 'cooling', server: 'it', electrical: 'electrical', hydraulic: 'hydraulic',
  battery: 'battery', cooling: 'outdoor',
};

const [roof, power, it, cooling] = floors;
const batteryBank = roof.zones.find((zone) => zone.kind === 'battery');
const firstBattery = batteryBank.equipment[0];
const equipmentSources = {
  cooling: it.zones.find((zone) => zone.kind === 'air'),
  it: it.zones.find((zone) => zone.kind === 'it'),
  electrical: power.zones.find((zone) => zone.kind === 'powerA'),
  hydraulic: cooling.zones.find((zone) => zone.kind === 'hydraulic' && zone.depth === 22),
  battery: {
    ...batteryBank,
    z: firstBattery.z - 1,
    depth: firstBattery.depth + 2,
    equipment: batteryBank.equipment.filter((device) => device.z === firstBattery.z),
  },
  outdoor: roof.zones.find((zone) => zone.kind === 'outdoor'),
};

function placeEquipment(zone, count) {
  const source = equipmentSources[zone.kind];
  const bankWidth = zone.width / count;
  const scaleX = bankWidth / source.width;
  const scaleZ = zone.depth / source.depth;
  return Array.from({ length: count }, (_, bank) => source.equipment.map((device) => ({
    ...device,
    x: zone.x + bank * bankWidth + (device.x - source.x) * scaleX,
    z: zone.z + (device.z - source.z) * scaleZ,
    width: device.width * scaleX,
    depth: device.depth * scaleZ,
  }))).flat();
}

function zonesFromRows(rows) {
  const rowDepth = depth / rows.length;
  return rows.flatMap((row, index) => {
    let x = 0;
    return row.filter(Boolean).flatMap(({ t, w = 0.5 }) => {
      const cellWidth = width * w;
      // The original schematic skips any cell that extends past the slab.
      if (x + cellWidth > width) return [];
      const zone = {
        kind: moduleKinds[t], x: x + xInset, z: index * rowDepth + zInset,
        width: cellWidth - 2 * xInset, depth: rowDepth - 2 * zInset,
      };
      x += cellWidth;
      return [{ ...zone, equipment: placeEquipment(zone, w === 1 ? 2 : 1) }];
    });
  });
}

const standardZones = zonesFromRows(standardFloorRows);
export const standardFloors = floors.map(({ id, code }) => ({
  id, code, zones: id === 'rf' ? zonesFromRows(roofRows) : standardZones, outlines: [],
}));
