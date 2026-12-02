import * as THREE from 'three';

const COM_WEIGHTS = {
  Hips: 0.22,
  Spine: 0.14,
  Spine1: 0.14,
  Spine2: 0.16,
  Neck: 0.03,
  Head: 0.08,
  LeftArm: 0.025,
  RightArm: 0.025,
  LeftForeArm: 0.015,
  RightForeArm: 0.015,
  LeftUpLeg: 0.05,
  RightUpLeg: 0.05,
  LeftLeg: 0.025,
  RightLeg: 0.025,
};

/**
 * 2D Monotone Chain convex hull on [{x, z}, ...] points.
 */
function convexHull2D(points) {
  if (points.length <= 3) return points;
  const sorted = [...points].sort((a, b) => (a.x !== b.x ? a.x - b.x : a.z - b.z));
  const cross = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);

  const lower = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/**
 * Ray-casting point-in-polygon check in XZ plane.
 */
function isPointInPolygonXZ(px, pz, poly) {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect =
      zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function createOverlays(scene) {
  const group = new THREE.Group();
  group.name = 'PoseOverlays';
  scene.add(group);

  // --- 1. Line of Action Overlay ---
  const loaGroup = new THREE.Group();
  loaGroup.visible = true;
  group.add(loaGroup);

  const loaCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    depthTest: false,
    transparent: true,
    opacity: 0.96,
  });
  const loaGlowMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    depthTest: false,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
  });

  let loaCoreMesh = null;
  let loaGlowMesh = null;

  // --- 2. Balance Overlay ---
  const balanceGroup = new THREE.Group();
  balanceGroup.visible = true;
  group.add(balanceGroup);

  const comSphereMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    depthTest: false,
  });
  const comDotMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    depthTest: false,
  });
  const plumbMat = new THREE.LineBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.8,
    depthTest: false,
  });
  const bosFillMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bosOutlineMat = new THREE.LineBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.9,
  });

  const comSphere = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 12), comSphereMat);
  comSphere.renderOrder = 960;
  balanceGroup.add(comSphere);

  const comGroundDot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.008, 20),
    comDotMat
  );
  comGroundDot.renderOrder = 955;
  balanceGroup.add(comGroundDot);

  const comRing = new THREE.Mesh(
    new THREE.RingGeometry(0.062, 0.076, 24),
    new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      side: THREE.DoubleSide,
      depthTest: false,
      transparent: true,
      opacity: 0.85,
    })
  );
  comRing.rotation.x = -Math.PI / 2;
  comRing.position.y = 0.011;
  comRing.renderOrder = 956;
  balanceGroup.add(comRing);

  const plumbGeom = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, 0),
  ]);
  const plumbLine = new THREE.Line(plumbGeom, plumbMat);
  plumbLine.renderOrder = 954;
  balanceGroup.add(plumbLine);

  const bosMesh = new THREE.Mesh(new THREE.BufferGeometry(), bosFillMat);
  bosMesh.renderOrder = 900;
  balanceGroup.add(bosMesh);

  const bosOutline = new THREE.LineLoop(new THREE.BufferGeometry(), bosOutlineMat);
  bosOutline.renderOrder = 901;
  balanceGroup.add(bosOutline);

  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpUp = new THREE.Vector3();

  function getBoneWorldPos(rig, name, out = new THREE.Vector3()) {
    const bone = rig.bones[name];
    if (!bone) return null;
    return bone.getWorldPosition(out);
  }

  function updateLineOfAction(rig, comWorld) {
    if (!loaGroup.visible) return;

    const headPos = getBoneWorldPos(rig, 'Head', new THREE.Vector3());
    const neckPos = getBoneWorldPos(rig, 'Neck', new THREE.Vector3());
    const spine2Pos = getBoneWorldPos(rig, 'Spine2', new THREE.Vector3());
    const spine1Pos = getBoneWorldPos(rig, 'Spine1', new THREE.Vector3());
    const spinePos = getBoneWorldPos(rig, 'Spine', new THREE.Vector3());
    const hipsPos = getBoneWorldPos(rig, 'Hips', new THREE.Vector3());

    const lFootPos = getBoneWorldPos(rig, 'LeftFoot', new THREE.Vector3());
    const rFootPos = getBoneWorldPos(rig, 'RightFoot', new THREE.Vector3());

    if (!headPos || !hipsPos || !lFootPos || !rFootPos) return;

    // Choose weight-bearing foot (lower Y + closer XZ to COM)
    const lScore = lFootPos.y * 4.0 + Math.hypot(lFootPos.x - comWorld.x, lFootPos.z - comWorld.z);
    const rScore = rFootPos.y * 4.0 + Math.hypot(rFootPos.x - comWorld.x, rFootPos.z - comWorld.z);
    const useLeft = lScore <= rScore;

    const upLegPos = getBoneWorldPos(
      rig,
      useLeft ? 'LeftUpLeg' : 'RightUpLeg',
      new THREE.Vector3()
    );
    const kneePos = getBoneWorldPos(
      rig,
      useLeft ? 'LeftLeg' : 'RightLeg',
      new THREE.Vector3()
    );
    const footPos = useLeft ? lFootPos : rFootPos;

    // Crown point slightly above head
    rig.bones.Head.getWorldQuaternion(tmpQuat);
    tmpUp.set(0, 0.19, 0).applyQuaternion(tmpQuat);
    const crownPos = headPos.clone().add(tmpUp);

    const pts = [crownPos];
    if (neckPos) pts.push(neckPos);
    if (spine2Pos) pts.push(spine2Pos);
    if (spine1Pos) pts.push(spine1Pos);
    if (spinePos) pts.push(spinePos);
    pts.push(hipsPos);
    if (upLegPos) pts.push(upLegPos.clone().lerp(hipsPos, 0.35));
    if (kneePos) pts.push(kneePos);
    pts.push(footPos.clone().add(new THREE.Vector3(0, -0.04, 0.02)));

    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);

    if (loaCoreMesh) {
      loaCoreMesh.geometry.dispose();
      loaGroup.remove(loaCoreMesh);
    }
    if (loaGlowMesh) {
      loaGlowMesh.geometry.dispose();
      loaGroup.remove(loaGlowMesh);
    }

    loaCoreMesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 44, 0.011, 8, false),
      loaCoreMat
    );
    loaCoreMesh.renderOrder = 951;
    loaGroup.add(loaCoreMesh);

    loaGlowMesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 44, 0.026, 8, false),
      loaGlowMat
    );
    loaGlowMesh.renderOrder = 950;
    loaGroup.add(loaGlowMesh);
  }

  function updateBalanceOverlay(rig) {
    const comWorld = new THREE.Vector3();
    let totalW = 0;

    for (const [boneName, weight] of Object.entries(COM_WEIGHTS)) {
      const bone = rig.bones[boneName];
      if (!bone) continue;
      bone.getWorldPosition(tmpPos);
      comWorld.addScaledVector(tmpPos, weight);
      totalW += weight;
    }
    if (totalW > 0) comWorld.divideScalar(totalW);

    // Compute footprint polygon of grounded feet
    const footNames = ['LeftFoot', 'RightFoot'];
    const footRecords = [];
    for (const fname of footNames) {
      const foot = rig.bones[fname];
      if (!foot) continue;
      foot.getWorldPosition(tmpPos);
      foot.getWorldQuaternion(tmpQuat);

      // Local sole bounds (heel & toe corners)
      const localCorners = [
        new THREE.Vector3(-0.05, -0.06, -0.055),
        new THREE.Vector3(0.05, -0.06, -0.055),
        new THREE.Vector3(-0.05, -0.06, 0.165),
        new THREE.Vector3(0.05, -0.06, 0.165),
      ];
      const worldCorners = localCorners.map((c) => c.applyQuaternion(tmpQuat).add(tmpPos));
      const minY = Math.min(...worldCorners.map((c) => c.y));
      footRecords.push({ minY, worldCorners });
    }

    let isBalanced = true;
    let hull = [];

    if (footRecords.length > 0) {
      const lowestFootY = Math.min(...footRecords.map((f) => f.minY));
      // Feet within 9cm of lowest foot are considered supporting on the ground
      const supportingPoints = [];
      for (const rec of footRecords) {
        if (rec.minY <= lowestFootY + 0.09) {
          for (const c of rec.worldCorners) {
            supportingPoints.push({ x: c.x, z: c.z });
          }
        }
      }
      hull = convexHull2D(supportingPoints);
      isBalanced = isPointInPolygonXZ(comWorld.x, comWorld.z, hull);
    }

    // Update Balance meshes
    const colorHex = isBalanced ? 0x22c55e : 0xef4444;
    comSphereMat.color.setHex(colorHex);
    comDotMat.color.setHex(colorHex);
    plumbMat.color.setHex(colorHex);
    bosFillMat.color.setHex(colorHex);
    bosOutlineMat.color.setHex(colorHex);
    comRing.material.color.setHex(colorHex);

    comSphere.position.copy(comWorld);
    comGroundDot.position.set(comWorld.x, 0.01, comWorld.z);
    comRing.position.set(comWorld.x, 0.012, comWorld.z);

    const pAttr = plumbLine.geometry.getAttribute('position');
    pAttr.setXYZ(0, comWorld.x, comWorld.y, comWorld.z);
    pAttr.setXYZ(1, comWorld.x, 0.01, comWorld.z);
    pAttr.needsUpdate = true;

    if (hull.length >= 3) {
      const vertices = [];
      const outlinePts = [];
      for (let i = 1; i < hull.length - 1; i++) {
        vertices.push(hull[0].x, 0.008, hull[0].z);
        vertices.push(hull[i].x, 0.008, hull[i].z);
        vertices.push(hull[i + 1].x, 0.008, hull[i + 1].z);
      }
      for (const p of hull) {
        outlinePts.push(new THREE.Vector3(p.x, 0.01, p.z));
      }
      bosMesh.geometry.dispose();
      bosMesh.geometry = new THREE.BufferGeometry();
      bosMesh.geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(vertices, 3)
      );

      bosOutline.geometry.dispose();
      bosOutline.geometry = new THREE.BufferGeometry().setFromPoints(outlinePts);
    }

    return { isBalanced, comWorld };
  }

  return {
    setLineOfActionVisible(v) {
      loaGroup.visible = v;
    },
    setBalanceVisible(v) {
      balanceGroup.visible = v;
    },
    update(rig) {
      rig.root.updateMatrixWorld(true);
      const balanceState = updateBalanceOverlay(rig);
      updateLineOfAction(rig, balanceState.comWorld);
      return balanceState;
    },
  };
}
