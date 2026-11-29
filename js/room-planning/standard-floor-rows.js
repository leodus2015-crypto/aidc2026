export const standardFloorRows = [
  [{ t: 'hvac' }, { t: 'hvac' }],
  [{ t: 'server' }, { t: 'server' }],
  [{ t: 'electrical' }, { t: 'electrical', w: 0.5 }, { t: 'hydraulic', w: 0.5 }],
  [{ t: 'server' }, { t: 'server' }],
  [{ t: 'hvac' }, { t: 'hvac' }],
];

export const roofRows = [
  [{ t: 'battery', w: 1 }],
  [{ t: 'cooling' }, { t: 'cooling' }],
  [{ t: 'cooling' }, { t: 'cooling' }],
  [{ t: 'battery', w: 1 }],
];
