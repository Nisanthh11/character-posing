import * as THREE from 'three';
import { BONE_NAMES, BONE_TO_SECTION } from './rig.js';

/**
 * Helper to fill missing bones with zero Euler degrees.
 */
function makePose(config) {
  const rotations = {};
  for (const name of BONE_NAMES) {
    rotations[name] = { x: 0, y: 0, z: 0, ...(config.rotations[name] || {}) };
  }
  return {
    id: config.id,
    label: config.label,
    emotion: config.emotion,
    description: config.description,
    hipsOffset: { x: 0, y: 0, z: 0, ...(config.hipsOffset || {}) },
    headLook: { x: 0, y: 0, z: 1, ...(config.headLook || {}) },
    expression: {
      eyeOpen: 0.95,
      browHeight: 0,
      browTilt: 0,
      ...(config.expression || {}),
    },
    rotations,
  };
}

/**
 * Hero pose library + Neutral/T-pose reset.
 * All rotations are Euler XYZ in degrees relative to the T-pose rest rig
 * (+X = character left, +Y = up, +Z = forward).
 */
export const HERO_POSES = {
  neutral: makePose({
    id: 'neutral',
    label: 'Neutral',
    emotion: 'Neutral / T-Pose Reset',
    description:
      'Balanced T-pose rest alignment with neutral spine, centered weight, and relaxed expression.',
    hipsOffset: { x: 0, y: 0, z: 0 },
    headLook: { x: 0, y: 0, z: 1 },
    expression: { eyeOpen: 0.95, browHeight: 0, browTilt: 0 },
    rotations: {},
  }),

  confident: makePose({
    id: 'confident',
    label: 'Confident',
    emotion: 'CONFIDENT',
    description:
      'Chest lifted in an expansive S-curve, shoulders back, hands on hips with open elbow windows, wide grounded stance.',
    hipsOffset: { x: 0.02, y: -0.055, z: 0.02 },
    headLook: { x: -0.12, y: 0.14, z: 0.98 },
    expression: { eyeOpen: 0.92, browHeight: 0.002, browTilt: -6 },
    rotations: {
      // Middle: slight contrapposto & proud ribcage extension
      Hips: { x: -4, y: -10, z: 3 },
      Spine: { x: -6, y: 4, z: -2 },
      Spine1: { x: -8, y: 5, z: -2 },
      Spine2: { x: -10, y: 6, z: -2 },
      // Top: chin raised, shoulders pulled back, symmetric akimbo elbows for clear silhouette
      Neck: { x: 4, y: -4, z: 0 },
      Head: { x: -10, y: -8, z: 2 },
      LeftShoulder: { x: 0, y: 14, z: -6 },
      LeftArm: { x: 8, y: 22, z: -38 },
      LeftForeArm: { x: 0, y: -124, z: -34 },
      LeftHand: { x: 0, y: -10, z: -22 },
      RightShoulder: { x: 0, y: -14, z: 6 },
      RightArm: { x: 8, y: -22, z: 38 },
      RightForeArm: { x: 0, y: 124, z: 34 },
      RightHand: { x: 0, y: 10, z: 22 },
      // Bottom: wide, planted power stance
      LeftUpLeg: { x: -12, y: 12, z: 16 },
      LeftLeg: { x: 14, y: 0, z: 0 },
      LeftFoot: { x: -4, y: 0, z: -12 },
      RightUpLeg: { x: 14, y: -14, z: -16 },
      RightLeg: { x: 8, y: 0, z: 0 },
      RightFoot: { x: -18, y: 0, z: 12 },
    },
  }),

  fear: makePose({
    id: 'fear',
    label: 'Fear',
    emotion: 'FEAR',
    description:
      'Recoiling weight onto the back leg, twisted torso, raised shoulders, staggered defensive arms framing the face, wide eyes.',
    hipsOffset: { x: -0.04, y: -0.115, z: -0.14 },
    headLook: { x: 0.08, y: 0.25, z: 0.96 },
    expression: { eyeOpen: 1.32, browHeight: 0.015, browTilt: 14 },
    rotations: {
      // Middle: shrinking back & twisting away from threat
      Hips: { x: 10, y: -26, z: -6 },
      Spine: { x: 14, y: -8, z: 4 },
      Spine1: { x: 16, y: -6, z: 4 },
      Spine2: { x: 12, y: -6, z: 4 },
      // Top: shoulders shrugged high, head pulled back, vertically staggered arms for clear silhouette
      Neck: { x: -12, y: 18, z: 0 },
      Head: { x: -10, y: 20, z: -8 },
      LeftShoulder: { x: 0, y: -12, z: 24 },
      LeftArm: { x: 16, y: -22, z: -48 },
      LeftForeArm: { x: 0, y: -88, z: 22 },
      LeftHand: { x: 0, y: -18, z: 16 },
      RightShoulder: { x: 0, y: 12, z: -24 },
      RightArm: { x: -12, y: 54, z: 12 },
      RightForeArm: { x: 0, y: 98, z: -58 },
      RightHand: { x: 0, y: 16, z: -20 },
      // Bottom: weight shifted onto bent back (right) leg, front (left) leg recoiling upward
      LeftUpLeg: { x: -48, y: 14, z: 14 },
      LeftLeg: { x: 74, y: 0, z: 0 },
      LeftFoot: { x: 16, y: 0, z: -6 },
      RightUpLeg: { x: -14, y: -12, z: -10 },
      RightLeg: { x: 34, y: 0, z: 0 },
      RightFoot: { x: -26, y: 0, z: 8 },
    },
  }),

  exhausted: makePose({
    id: 'exhausted',
    label: 'Exhausted',
    emotion: 'EXHAUSTED',
    description:
      'Deep C-curve slump, heavy drooping head, dropped shoulders, limp forward-hanging arms, soft buckled knees, half-closed eyes.',
    hipsOffset: { x: 0, y: -0.075, z: -0.14 },
    headLook: { x: -0.45, y: 0, z: 0.89 },
    expression: { eyeOpen: 0.34, browHeight: -0.008, browTilt: -12 },
    rotations: {
      // Middle: deep C-curve collapse
      Hips: { x: -10, y: 4, z: 2 },
      Spine: { x: 16, y: 0, z: 0 },
      Spine1: { x: 20, y: 0, z: -2 },
      Spine2: { x: 22, y: 0, z: -2 },
      // Top: heavy head drop, collapsed shoulders, limp arms dangling forward with air gap from thighs
      Neck: { x: 24, y: 0, z: 0 },
      Head: { x: 26, y: -6, z: 5 },
      LeftShoulder: { x: 10, y: -22, z: -14 },
      LeftArm: { x: 0, y: -48, z: -50 },
      LeftForeArm: { x: 0, y: -32, z: -18 },
      LeftHand: { x: 0, y: 0, z: -18 },
      RightShoulder: { x: 10, y: 22, z: 14 },
      RightArm: { x: 0, y: 48, z: 50 },
      RightForeArm: { x: 0, y: 32, z: 18 },
      RightHand: { x: 0, y: 0, z: 18 },
      // Bottom: soft buckled knees, narrow weary stance grounded cleanly
      LeftUpLeg: { x: -14, y: 4, z: 7 },
      LeftLeg: { x: 28, y: 0, z: 0 },
      LeftFoot: { x: -6, y: 0, z: -5 },
      RightUpLeg: { x: -4, y: -4, z: -7 },
      RightLeg: { x: 18, y: 0, z: 0 },
      RightFoot: { x: -6, y: 0, z: 5 },
    },
  }),
};

const _euler = new THREE.Euler(0, 0, 0, 'XYZ');
const _quat = new THREE.Quaternion();
const _axis = new THREE.Vector3();

/**
 * Converts Euler degrees object {x, y, z} to a THREE.Quaternion.
 */
export function degEulerToQuat(rotDeg, target = new THREE.Quaternion()) {
  _euler.set(
    THREE.MathUtils.degToRad(rotDeg?.x ?? 0),
    THREE.MathUtils.degToRad(rotDeg?.y ?? 0),
    THREE.MathUtils.degToRad(rotDeg?.z ?? 0),
    'XYZ'
  );
  return target.setFromEuler(_euler);
}

/**
 * Converts a THREE.Quaternion to Euler degrees object {x, y, z}.
 */
export function quatToDegEuler(quat) {
  _euler.setFromQuaternion(quat, 'XYZ');
  return {
    x: Number(THREE.MathUtils.radToDeg(_euler.x).toFixed(1)),
    y: Number(THREE.MathUtils.radToDeg(_euler.y).toFixed(1)),
    z: Number(THREE.MathUtils.radToDeg(_euler.z).toFixed(1)),
  };
}

/**
 * Scales a quaternion's rotation angle from identity (Neutral) by `scaleFactor`.
 * Uses axis-angle decomposition to avoid gimbal lock.
 */
export function scaleQuaternionFromNeutral(quat, scaleFactor, target = new THREE.Quaternion()) {
  const q = target.copy(quat).normalize();
  if (Math.abs(scaleFactor - 1.0) < 1e-4) return q;

  // Ensure shortest arc
  if (q.w < 0) {
    q.x = -q.x;
    q.y = -q.y;
    q.z = -q.z;
    q.w = -q.w;
  }

  const clampedW = THREE.MathUtils.clamp(q.w, -1, 1);
  const angle = 2 * Math.acos(clampedW);
  if (angle < 1e-5) {
    return q.identity();
  }

  const sinHalf = Math.sqrt(Math.max(1e-8, 1 - clampedW * clampedW));
  _axis.set(q.x / sinHalf, q.y / sinHalf, q.z / sinHalf).normalize();

  // Clamp scaled angle to prevent wrapping past 170 degrees
  const newAngle = THREE.MathUtils.clamp(angle * scaleFactor, -2.95, 2.95);
  return q.setFromAxisAngle(_axis, newAngle);
}

/**
 * Applies soft anatomical limits after Push exaggeration so limbs stay expressive
 * without clipping through the ribcage or hyperextending joints.
 */
function applyAnatomicalPushGuards(boneName, eulerDeg) {
  const out = { ...eulerDeg };
  if (boneName === 'LeftArm') {
    out.z = Math.max(out.z, -70);
    out.y = THREE.MathUtils.clamp(out.y, -85, 60);
  } else if (boneName === 'RightArm') {
    out.z = Math.min(out.z, 70);
    out.y = THREE.MathUtils.clamp(out.y, -60, 85);
  } else if (boneName === 'LeftLeg' || boneName === 'RightLeg') {
    out.x = THREE.MathUtils.clamp(out.x, 0, 125);
  }
  return out;
}

/**
 * Computes a complete pushed pose (quaternions + hipsOffset + expression)
 * given a base pose and section push sliders (0..100).
 */
export function computePushedPoseState(pose, pushValues) {
  const quats = {};
  const scaleForSection = (section) => {
    const pct = THREE.MathUtils.clamp(pushValues[section] ?? 0, 0, 100);
    // 0% = base hero pose (1.0x), 100% = exaggerated hero pose (1.58x)
    return 1.0 + (pct / 100) * 0.58;
  };

  for (const boneName of BONE_NAMES) {
    const section = BONE_TO_SECTION[boneName] || 'middle';
    const factor = scaleForSection(section);
    const baseDeg = pose.rotations[boneName] || { x: 0, y: 0, z: 0 };
    const baseQuat = degEulerToQuat(baseDeg, new THREE.Quaternion());
    const scaledQuat = scaleQuaternionFromNeutral(baseQuat, factor, new THREE.Quaternion());

    // Apply soft anatomical guards only when pushed > 0
    if (factor > 1.001) {
      const guardedDeg = applyAnatomicalPushGuards(boneName, quatToDegEuler(scaledQuat));
      degEulerToQuat(guardedDeg, scaledQuat);
    }

    quats[boneName] = scaledQuat;
  }

  // Scale hipsOffset slightly with middle/bottom push so crouching/recoiling deepens cleanly
  const middleFactor = scaleForSection('middle');
  const bottomFactor = scaleForSection('bottom');
  const hipsScale = (middleFactor + bottomFactor) * 0.5;
  const hipsOffset = new THREE.Vector3(
    (pose.hipsOffset?.x ?? 0) * middleFactor,
    (pose.hipsOffset?.y ?? 0) * bottomFactor,
    (pose.hipsOffset?.z ?? 0) * hipsScale
  );

  // Also subtly intensify expression with Top push
  const topPct = (pushValues.top ?? 0) / 100;
  const baseExpr = pose.expression || { eyeOpen: 0.95, browHeight: 0, browTilt: 0 };
  const expression = {
    eyeOpen: THREE.MathUtils.clamp(
      baseExpr.eyeOpen + (baseExpr.eyeOpen - 0.95) * topPct * 0.35,
      0.18,
      1.35
    ),
    browHeight: baseExpr.browHeight * (1 + topPct * 0.4),
    browTilt: baseExpr.browTilt * (1 + topPct * 0.35),
  };

  return { quats, hipsOffset, expression };
}

/**
 * Cubic ease-in-out helper for smooth 0.8s pose transitions.
 */
export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
