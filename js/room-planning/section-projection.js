// Shared by the 2D and 3D diagrams in the campus comparison cards.
export const wideSection = {
  x: 195, y: 602,
  widthX: 580, widthY: 76,
  depthX: -162, depthY: 132,
  step: 190,
  viewBox: '0 0 888 840',
  floorLabelSize: 24,
  dimensionX: 803,
  dimensionSize: 21,
};

export function projectSection(x, depth, floor) {
  return {
    x: wideSection.x + x * wideSection.widthX + depth * wideSection.depthX,
    y: wideSection.y - floor * wideSection.step + x * wideSection.widthY + depth * wideSection.depthY,
  };
}
