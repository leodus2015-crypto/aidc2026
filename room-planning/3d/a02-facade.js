/**
 * A02 data-hall facade + rooftop (AI DC示意图 shared facade).
 * Named part: `a02-facade-shell` — left/right halves for reveal split animations.
 */
import * as THREE from 'three';

/** Palette shared with campus-model A02 halls. */
export const A02_COLORS = {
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
  concrete: 0xb7c0c4,
  curtainGlass: 0x354650,
  pipeA: 0xab985a,
  pipeB: 0xad7751,
  pipeC: 0x8f5344,
};

const REF_H = 13.2;
const REF_D = 17;
const GLASS_BASE_RATIO = 0.76;

/**
 * Build a splitable A02 shell sized to `width` × `depth` × `height` (scene units).
 * @returns {{ root: THREE.Group, left: THREE.Group, right: THREE.Group, materials: THREE.Material[] }}
 */
export function buildA02FacadeShell({
  box = new THREE.BoxGeometry(1, 1, 1),
  width: w,
  depth: d,
  height: h,
  fansPerBank = 8,
} = {}) {
  const materials = [];
  const mk = (color, metal = 0.12, rough = 0.55, opacity = 1) => {
    const mat = new THREE.MeshStandardMaterial({
      color, metalness: metal, roughness: rough, transparent: true, opacity,
    });
    mat.userData.baseOpacity = opacity;
    materials.push(mat);
    return mat;
  };
  const mats = {
    endWall: mk(A02_COLORS.endWall, 0.22, 0.48),
    longWall: mk(A02_COLORS.longWall, 0.16, 0.52),
    curtainGlass: mk(A02_COLORS.curtainGlass, 0.16, 0.28, 0.9),
    redTrim: mk(A02_COLORS.redTrim, 0.2, 0.45),
    metalTrim: mk(A02_COLORS.metalTrim, 0.28, 0.42),
    glassMullion: mk(A02_COLORS.glassMullion, 0.2, 0.4),
    panelJoint: mk(A02_COLORS.panelJoint, 0.1, 0.6),
    roofDeck: mk(A02_COLORS.roofDeck, 0.2, 0.6),
    parapet: mk(A02_COLORS.parapet, 0.18, 0.55),
    walkway: mk(A02_COLORS.walkway, 0.15, 0.62),
    fanCase: mk(A02_COLORS.fanCase, 0.12, 0.58),
    fanThroat: mk(A02_COLORS.fanThroat, 0.2, 0.5),
    fanBlade: mk(A02_COLORS.fanBlade, 0.25, 0.45),
    batteryWall: mk(A02_COLORS.batteryWall, 0.1, 0.62),
    batteryRoof: mk(A02_COLORS.batteryRoof, 0.12, 0.55),
    batterySeam: mk(A02_COLORS.batterySeam, 0.1, 0.55),
    concrete: mk(A02_COLORS.concrete, 0.05, 0.9),
    pipeA: mk(A02_COLORS.pipeA, 0.15, 0.5),
    pipeB: mk(A02_COLORS.pipeB, 0.15, 0.5),
    pipeC: mk(A02_COLORS.pipeC, 0.15, 0.5),
  };

  const root = new THREE.Group();
  root.name = 'a02-facade-shell';
  const left = new THREE.Group();
  left.name = 'a02-facade-shell-left';
  const right = new THREE.Group();
  right.name = 'a02-facade-shell-right';
  root.add(left, right);

  const plinth = h * 0.032;
  const glassBase = h * GLASS_BASE_RATIO;
  const glassTop = h - h * 0.039;

  const put = (group, x, y, z, width, height, depth, mat, shadow = true, yaw = 0) => {
    const mesh = new THREE.Mesh(box, mat);
    mesh.position.set(x, y + height / 2, z);
    mesh.rotation.y = yaw;
    mesh.scale.set(width, height, depth);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  const place = (ox, oz, width, depth, height, mat, base, shadow = true, yaw = 0) => {
    if (Math.abs(ox) < 1e-4 && width > w * 0.55) {
      place(-width / 4, oz, width / 2, depth, height, mat, base, shadow, yaw);
      place(width / 4, oz, width / 2, depth, height, mat, base, shadow, yaw);
      return;
    }
    put(ox < 0 ? left : right, ox, base, oz, width, height, depth, mat, shadow, yaw);
  };

  place(0, 0, w + 0.9, d + 0.75, 0.12, mats.concrete, 0, false);
  place(0, 0, w, d, h - 0.12, mats.endWall, 0.12);

  for (const side of [-1, 1]) {
    const longFace = side * (d / 2 + 0.08);
    const shortFace = side * (w / 2 + 0.09);
    place(0, longFace, w - 0.3, 0.17, glassBase - plinth, mats.longWall, plinth);
    place(0, longFace, w - 0.3, 0.17, glassTop - glassBase, mats.curtainGlass, glassBase);
    place(0, side * (d / 2 + 0.18), w - 0.1, 0.19, 0.23 * (h / REF_H), mats.redTrim, glassTop);
    for (const column of [-0.46, -0.27, 0.02, 0.30, 0.46]) {
      place(shortFace, d * column, 0.24, 0.25, h - 0.48 * (h / REF_H), mats.metalTrim, plinth);
    }
    for (let bay = 0; bay <= 6; bay++) {
      const ox = w * (bay / 6 - 0.5) * 0.955;
      place(ox, side * (d / 2 + 0.20), 0.23, 0.19, glassTop - plinth, mats.metalTrim, plinth);
    }
    for (let joint = 1; joint < 36; joint++) {
      const ox = (w - 0.34) * (joint / 36 - 0.5);
      place(ox, side * (d / 2 + 0.177), 0.034, 0.028, glassTop - glassBase,
        mats.glassMullion, glassBase, false);
    }
    place(0, side * (d / 2 + 0.18), w - 0.3, 0.034, 0.035, mats.glassMullion,
      glassBase + (glassTop - glassBase) * 0.58, false);
    for (let course = 1; course < 8; course++) {
      place(0, side * (d / 2 + 0.166), w - 0.34, 0.012, 0.023, mats.panelJoint,
        plinth + (glassBase - plinth) * course / 8, false);
    }
  }

  const roofH = 0.28 * (h / REF_H);
  place(0, 0, w, d, roofH, mats.roofDeck, h);
  for (const side of [-1, 1]) {
    place(0, side * (d / 2 - 0.05), w + 0.14, 0.23, 0.43 * (h / REF_H), mats.parapet, h + roofH * 0.9);
    place(side * (w / 2 - 0.05), 0, 0.23, d - 0.20, 0.43 * (h / REF_H), mats.parapet, h + roofH * 0.9);
  }
  const centerGap = w * 0.105;
  const bankWidth = (w - 1.5 * (w / 30) - centerGap) / 2;
  const bankX = (centerGap + bankWidth) / 2;
  const fanZ = d * 0.38;
  const fanDepth = d * 0.083;
  const roomZ = d * 0.133;
  const roomW = bankWidth * 0.83;
  const roomD = d * 0.207;
  const fanPitch = bankWidth / fansPerBank;
  const deck = h + roofH;
  place(0, 0, w - 0.7, d * 0.69, 0.06, mats.walkway, deck, false);
  place(0, 0, centerGap * 0.78, d - 1.0 * (d / REF_D), 0.08, mats.roofDeck, deck + 0.06, false);
  place(0, 0, w - 1.2, d * 0.093, 0.08, mats.roofDeck, deck + 0.06, false);
  for (const edge of [-1, 1]) {
    for (const section of [-1, 1]) {
      const bx = section * bankX;
      const fz = edge * fanZ;
      const rz = edge * roomZ;
      place(bx, fz, bankWidth, d * 0.093, 0.17, mats.parapet, deck);
      for (let unit = 0; unit < fansPerBank; unit++) {
        const fanX = bx - bankWidth / 2 + (unit + 0.5) * fanPitch;
        place(fanX, fz, fanPitch * 0.94, fanDepth, 0.55, mats.fanCase, deck + 0.14);
        place(fanX, fz - edge * d * 0.042, fanPitch * 0.78, 0.045, 0.18,
          mats.fanThroat, deck + 0.24, false);
        place(fanX, fz, fanPitch * 0.55, fanPitch * 0.55, 0.04, mats.fanThroat, deck + 0.72, false);
        for (let blade = 0; blade < 3; blade++) {
          place(fanX, fz, fanPitch * 0.55, fanPitch * 0.11, 0.02, mats.fanBlade,
            deck + 0.76, false, blade * Math.PI / 3);
        }
      }
      place(bx, rz, roomW, roomD, 1.0, mats.batteryWall, deck + 0.06);
      place(bx, rz, roomW + 0.18, roomD + 0.16, 0.12, mats.batteryRoof, deck + 1.06);
      for (let rib = 1; rib < 12; rib++) {
        place(bx + roomW * (rib / 12 - 0.5), rz, 0.025, roomD + 0.08, 0.03,
          mats.batterySeam, deck + 1.18, false);
      }
      for (const [i, pipeMat] of [mats.pipeA, mats.pipeB, mats.pipeC].entries()) {
        const pipeZ = edge * (d * 0.447 + 0.085 * i * (d / REF_D));
        place(bx, pipeZ, bankWidth * 0.9, 0.04, 0.045, pipeMat, deck + 0.08, false);
      }
    }
  }

  root.renderOrder = 2;
  return { root, left, right, materials };
}
