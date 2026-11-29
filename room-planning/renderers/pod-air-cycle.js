import * as THREE from 'three';

// Draw a short train of arrows. The whole train must reach the return inlet before the dwell begins.
export function createPodAirCycle(plate, sections, metre, draw, onPhase) {
  const root = new THREE.Group();
  root.scale.setScalar(metre);
  root.visible = false;
  plate.add(root);
  const cold = new THREE.Color(0x008fdf);
  const hot = new THREE.Color(0xff672b);
  const resources = [];
  let duration = 0;
  const legs = sections.map(({ phase, seconds, points }, i) => {
    const nodes = points.map(p => new THREE.Vector3(...p));
    const curve = new THREE.CurvePath();
    for (let j = 1; j < nodes.length; j++) curve.add(new THREE.LineCurve3(nodes[j - 1], nodes[j]));
    const material = new THREE.MeshBasicMaterial({ color: i < 2 ? cold : hot, transparent: true,
      opacity: 0.48, toneMapped: false, depthTest: false, depthWrite: false });
    resources.push(material);
    for (const segment of curve.curves) {
      const geometry = new THREE.TubeGeometry(segment, 1, 0.045, 8, false);
      const guide = new THREE.Mesh(geometry, material);
      guide.renderOrder = 10;
      root.add(guide);
      resources.push(geometry);
    }
    const start = duration;
    duration += seconds;
    return { phase, curve, start, seconds };
  });

  const cone = new THREE.ConeGeometry(0.22, 0.56, 12);
  const stem = new THREE.CylinderGeometry(0.09, 0.09, 0.38, 10);
  stem.translate(0, -0.38, 0);
  resources.push(cone, stem);
  const arrows = Array.from({ length: 4 }, () => {
    const material = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, toneMapped: false });
    resources.push(material);
    const arrow = new THREE.Group();
    for (const geometry of [stem, cone]) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = 11;
      arrow.add(mesh);
    }
    root.add(arrow);
    return { arrow, material };
  });
  const up = new THREE.Vector3(0, 1, 0);
  const heading = new THREE.Vector3();
  const spacing = 0.23;
  const cycle = duration + (arrows.length - 1) * spacing + 2;
  let frame, epoch, phase;
  function tick(now) {
    const elapsed = ((now - epoch) / 1000) % cycle;
    let nextPhase = 'wait';
    arrows.forEach(({ arrow, material }, i) => {
      const time = elapsed - i * spacing;
      const leg = legs.find(({ start, seconds }) => time >= start && time < start + seconds);
      arrow.visible = Boolean(leg);
      if (!leg) return;
      if (nextPhase === 'wait') nextPhase = leg.phase;
      const u = (time - leg.start) / leg.seconds;
      leg.curve.getPoint(u, arrow.position);
      leg.curve.getTangent(u, heading);
      arrow.quaternion.setFromUnitVectors(up, heading);
      material.color.copy(cold).lerp(hot, leg.phase === 'supply' ? 0 : leg.phase === 'rack' ? u : 1);
    });
    if (phase !== nextPhase) {
      phase = nextPhase;
      onPhase(phase);
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame);
    root.visible = false;
    phase = undefined;
  }
  return {
    start() {
      if (root.visible) return;
      root.visible = true;
      epoch = performance.now();
      tick(epoch);
    },
    stop,
    get phase() { return phase; },
    dispose() {
      stop();
      root.removeFromParent();
      resources.forEach(resource => resource.dispose());
    },
  };
}
