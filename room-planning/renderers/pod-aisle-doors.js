import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const modelUrl = new URL('../../assets/mdes-3d/sdec/micro-module-sliding-door.glb', import.meta.url);
const sourceWidth = 1.30; // Width of the imported portal header, in metres.
const travelTime = 650;

export function createPodAisleDoors(parent, doorways, metre, render, onChange) {
  const geometry = new Set();
  const materials = new Set();
  const leaves = [];
  const hitMeshes = [];
  const leafByMesh = new Map();
  const hitPoint = new THREE.Vector3();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let showcase = [];
  let frame = 0;
  let lastTime = null;
  let disposed = false;

  function disposeAssets() {
    geometry.forEach((item) => item.dispose());
    materials.forEach((item) => item.dispose());
  }

  new GLTFLoader().loadAsync(modelUrl.href).then(({ scene: model }) => {
    model.traverse((object) => {
      if (!object.isMesh) return;
      geometry.add(object.geometry);
      materials.add(object.material);
    });
    if (disposed) {
      disposeAssets();
      return;
    }
    for (const material of materials) {
      // Match the SDEC web renderer's glass treatment.
      if (material.transmission > 0) {
        material.transmission = 0;
        material.transparent = true;
        material.opacity = 0.22;
        material.depthWrite = false;
        material.roughness = 0.12;
      }
    }
    for (const doorway of doorways) {
      const portal = model.clone(true);
      portal.userData.showcase = !!doorway.showcase;
      portal.position.set(doorway.x * metre, doorway.base * metre, doorway.z * metre);
      portal.rotation.y = doorway.angle;
      portal.scale.set(metre, metre, metre * doorway.width / sourceWidth);
      parent.add(portal);
      portal.updateWorldMatrix(true, true);
      for (const node of portal.children) {
        const travel = node.userData.slideM;
        if (!Number.isFinite(travel)) continue;
        const leaf = {
          kind: 'door', node, travel, start: node.position.z, progress: 0, target: 0,
          showcase: !!doorway.showcase,
          closedBounds: new THREE.Box3().setFromObject(node),
        };
        leaves.push(leaf);
        node.traverse((object) => {
          if (!object.isMesh) return;
          hitMeshes.push(object);
          leafByMesh.set(object, leaf);
        });
        if (doorway.showcase) showcase.push(leaf);
      }
    }
    onChange();
    render();
  }).catch((error) => {
    if (!disposed) console.warn('[AIDC] Could not load SDEC aisle doors', error);
  });

  function updateLeaf(leaf, progress) {
    leaf.progress = progress;
    const eased = progress * progress * (3 - 2 * progress);
    leaf.node.position.z = leaf.start + leaf.travel * eased;
  }

  function tick(now) {
    const delta = (now - (lastTime ?? now)) / travelTime;
    lastTime = now;
    let pending = false;
    for (const leaf of leaves) {
      if (leaf.target === leaf.progress) continue;
      const distance = leaf.target - leaf.progress;
      updateLeaf(leaf, leaf.progress + Math.sign(distance) * Math.min(delta, Math.abs(distance)));
      pending ||= leaf.target !== leaf.progress;
    }
    render();
    frame = pending ? requestAnimationFrame(tick) : 0;
    if (!frame) lastTime = null;
  }

  function toggle(selected) {
    if (!selected.length) return;
    const target = selected.some((leaf) => leaf.target === 1) ? 0 : 1;
    for (const leaf of selected) {
      leaf.target = target;
      if (reducedMotion.matches) updateLeaf(leaf, target);
    }
    if (reducedMotion.matches) render();
    else if (!frame) frame = requestAnimationFrame(tick);
    onChange();
  }

  return {
    get ready() { return showcase.length >= 2; },
    get open() { return showcase.some((leaf) => leaf.target === 1); },
    pick(raycaster, maxDistanceSquared) {
      const visible = (leaf) => leaf.node.parent?.visible !== false;
      // Prefer the nearest visible leaf; skip portals hidden in solo micro-module view.
      const hits = raycaster.intersectObjects(hitMeshes, false);
      let closest = maxDistanceSquared;
      let target;
      for (const hit of hits) {
        if (hit.distance ** 2 >= closest) continue;
        const leaf = leafByMesh.get(hit.object);
        if (!leaf || !visible(leaf)) continue;
        closest = hit.distance ** 2;
        target = leaf;
        break;
      }

      // The open leaf can disappear behind an end cabinet. Its half of the
      // opening remains clickable so it can be brought back into view.
      for (const leaf of leaves) {
        if (!visible(leaf) || leaf.target !== 1
          || !raycaster.ray.intersectBox(leaf.closedBounds, hitPoint)) continue;
        const distance = raycaster.ray.origin.distanceToSquared(hitPoint);
        if (distance >= closest) continue;
        closest = distance;
        target = leaf;
      }
      return target;
    },
    toggleLeaf(leaf) {
      // Open/close both leaves of the same portal (same as the opposite-end doors).
      const portal = leaf.node.parent;
      toggle(leaves.filter((item) => item.node.parent === portal));
    },
    toggleShowcase() { toggle(showcase); },
    setSolo(enabled) {
      for (const leaf of leaves) {
        const portal = leaf.node.parent;
        if (portal) portal.visible = !enabled || leaf.showcase;
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      leaves.length = 0;
      hitMeshes.length = 0;
      leafByMesh.clear();
      showcase = [];
      disposeAssets();
    },
  };
}
