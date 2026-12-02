import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Canonical bone names shared between the procedural rig and Mixamo/GLB rigs.
 */
export const BONE_NAMES = [
  'Hips',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightShoulder',
  'RightArm',
  'RightForeArm',
  'RightHand',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
];

/**
 * Body-section grouping based on AnimSchool's 3-section posing workflow:
 * - top: head, neck, shoulders, arms, hands
 * - middle: hips, spine, ribcage/chest
 * - bottom: thighs, shins, feet
 */
export const BODY_SECTIONS = {
  top: [
    'Neck',
    'Head',
    'LeftShoulder',
    'LeftArm',
    'LeftForeArm',
    'LeftHand',
    'RightShoulder',
    'RightArm',
    'RightForeArm',
    'RightHand',
  ],
  middle: ['Hips', 'Spine', 'Spine1', 'Spine2'],
  bottom: [
    'LeftUpLeg',
    'LeftLeg',
    'LeftFoot',
    'RightUpLeg',
    'RightLeg',
    'RightFoot',
  ],
};

export const BONE_TO_SECTION = Object.fromEntries(
  Object.entries(BODY_SECTIONS).flatMap(([section, bones]) =>
    bones.map((bone) => [bone, section])
  )
);

export const SECTION_COLORS = {
  top: 0xf97316,    // Warm coral-amber for Top (Head / Shoulders / Arms)
  middle: 0x14b8a6, // Vibrant teal for Middle (Spine / Ribcage / Hips)
  bottom: 0x3b82f6, // Crisp cobalt blue for Bottom (Legs / Feet)
};

const JOINT_CAP_COLOR = 0xe2e8f0;

// Check at bundle/dev time if assets/character.glb exists without triggering a 404 console error.
const bundledAssets = import.meta.glob('../assets/*.glb', { eager: false, query: '?url', import: 'default' });

/**
 * Helper to create a smooth capsule/sphere limb mesh spanning from `start` to `end`.
 */
function createLimbSegment(start, end, radiusTop, radiusBottom, material) {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  const group = new THREE.Group();

  if (len > 0.001) {
    const cylLen = Math.max(0.01, len - (radiusTop + radiusBottom) * 0.35);
    const geom = new THREE.CylinderGeometry(radiusTop, radiusBottom, cylLen, 18, 1);
    const mesh = new THREE.Mesh(geom, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    mesh.position.copy(mid);
    mesh.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    group.add(mesh);
  }

  // Smooth joint cap at start
  const capGeom = new THREE.SphereGeometry(radiusTop * 1.04, 16, 14);
  const cap = new THREE.Mesh(capGeom, material);
  cap.position.copy(start);
  cap.castShadow = true;
  cap.receiveShadow = true;
  group.add(cap);

  return group;
}

/**
 * Builds the procedural rigged humanoid with THREE.Bone hierarchy,
 * 3-section colors, smooth capsule/sphere meshes, and an expressive face.
 */
function buildProceduralCharacter() {
  const root = new THREE.Group();
  root.name = 'ProceduralCharacter';

  const materials = {
    top: new THREE.MeshStandardMaterial({
      color: SECTION_COLORS.top,
      roughness: 0.42,
      metalness: 0.08,
    }),
    middle: new THREE.MeshStandardMaterial({
      color: SECTION_COLORS.middle,
      roughness: 0.44,
      metalness: 0.08,
    }),
    bottom: new THREE.MeshStandardMaterial({
      color: SECTION_COLORS.bottom,
      roughness: 0.46,
      metalness: 0.08,
    }),
    joint: new THREE.MeshStandardMaterial({
      color: JOINT_CAP_COLOR,
      roughness: 0.35,
      metalness: 0.15,
    }),
    sclera: new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.2,
    }),
    pupil: new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.15,
    }),
    brow: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
    }),
    eyelid: new THREE.MeshStandardMaterial({
      color: 0xea6a15,
      roughness: 0.42,
    }),
  };

  // --- Bone hierarchy (T-pose rest configuration, +Z forward, +X left) ---
  const bones = {};
  const makeBone = (name, x, y, z, parent) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    if (parent) parent.add(bone);
    bones[name] = bone;
    return bone;
  };

  const hips = makeBone('Hips', 0, 0.96, 0, root);
  const spine = makeBone('Spine', 0, 0.11, 0, hips);
  const spine1 = makeBone('Spine1', 0, 0.15, 0, spine);
  const spine2 = makeBone('Spine2', 0, 0.17, 0, spine1);
  const neck = makeBone('Neck', 0, 0.21, 0, spine2);
  const head = makeBone('Head', 0, 0.11, 0, neck);

  const leftShoulder = makeBone('LeftShoulder', 0.06, 0.145, 0, spine2);
  const leftArm = makeBone('LeftArm', 0.145, 0, 0, leftShoulder);
  const leftForeArm = makeBone('LeftForeArm', 0.27, 0, 0, leftArm);
  const leftHand = makeBone('LeftHand', 0.25, 0, 0, leftForeArm);

  const rightShoulder = makeBone('RightShoulder', -0.06, 0.145, 0, spine2);
  const rightArm = makeBone('RightArm', -0.145, 0, 0, rightShoulder);
  const rightForeArm = makeBone('RightForeArm', -0.27, 0, 0, rightArm);
  const rightHand = makeBone('RightHand', -0.25, 0, 0, rightForeArm);

  const leftUpLeg = makeBone('LeftUpLeg', 0.105, -0.04, 0, hips);
  const leftLeg = makeBone('LeftLeg', 0, -0.43, 0, leftUpLeg);
  const leftFoot = makeBone('LeftFoot', 0, -0.42, 0, leftLeg);

  const rightUpLeg = makeBone('RightUpLeg', -0.105, -0.04, 0, hips);
  const rightLeg = makeBone('RightLeg', 0, -0.43, 0, rightUpLeg);
  const rightFoot = makeBone('RightFoot', 0, -0.42, 0, rightLeg);

  // --- Attach procedural geometry directly to bones for clean rigid+smooth silhouette ---
  const characterMeshes = [];
  const registerMesh = (obj) => {
    obj.traverse((child) => {
      if (child.isMesh) {
        child.userData.isCharacterMesh = true;
        child.userData.originalMaterial = child.material;
        characterMeshes.push(child);
      }
    });
  };

  // Pelvis (Hips)
  const pelvisGeom = new THREE.SphereGeometry(0.145, 20, 16);
  pelvisGeom.scale(1.18, 0.72, 0.85);
  const pelvisMesh = new THREE.Mesh(pelvisGeom, materials.middle);
  pelvisMesh.position.set(0, 0.01, 0);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  hips.add(pelvisMesh);
  registerMesh(pelvisMesh);

  // Lower Waist (Spine)
  const waistMesh = createLimbSegment(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.15, 0),
    0.118,
    0.128,
    materials.middle
  );
  spine.add(waistMesh);
  registerMesh(waistMesh);

  // Mid Torso (Spine1)
  const midTorsoMesh = createLimbSegment(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.17, 0),
    0.128,
    0.152,
    materials.middle
  );
  midTorsoMesh.scale.set(1.08, 1, 0.82);
  spine1.add(midTorsoMesh);
  registerMesh(midTorsoMesh);

  // Ribcage / Chest (Spine2)
  const chestGroup = new THREE.Group();
  const chestGeom = new THREE.SphereGeometry(0.165, 22, 18);
  chestGeom.scale(1.15, 0.88, 0.78);
  const chestMesh = new THREE.Mesh(chestGeom, materials.middle);
  chestMesh.position.set(0, 0.08, 0.01);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  chestGroup.add(chestMesh);
  spine2.add(chestGroup);
  registerMesh(chestGroup);

  // Neck
  const neckMesh = createLimbSegment(
    new THREE.Vector3(0, -0.02, 0),
    new THREE.Vector3(0, 0.11, 0),
    0.052,
    0.048,
    materials.top
  );
  neck.add(neckMesh);
  registerMesh(neckMesh);

  // Head + Expressive Face
  const headGroup = new THREE.Group();
  const craniumGeom = new THREE.SphereGeometry(0.118, 22, 18);
  craniumGeom.scale(0.88, 1.08, 0.95);
  const cranium = new THREE.Mesh(craniumGeom, materials.top);
  cranium.position.set(0, 0.095, 0);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  // Chin / Jaw for clear profile silhouette
  const jawGeom = new THREE.SphereGeometry(0.068, 16, 14);
  jawGeom.scale(0.82, 0.85, 0.92);
  const jaw = new THREE.Mesh(jawGeom, materials.top);
  jaw.position.set(0, 0.032, 0.026);
  jaw.castShadow = true;
  headGroup.add(jaw);

  // Nose bridge for clear head facing direction
  const noseGeom = new THREE.ConeGeometry(0.018, 0.042, 10);
  const nose = new THREE.Mesh(noseGeom, materials.top);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, 0.075, 0.112);
  nose.castShadow = true;
  headGroup.add(nose);

  // Facial expression elements (eyes, pupils, upper eyelids, eyebrows)
  const faceControls = {
    leftEyeGroup: new THREE.Group(),
    rightEyeGroup: new THREE.Group(),
    leftEyelid: null,
    rightEyelid: null,
    leftBrow: null,
    rightBrow: null,
  };

  const makeEye = (sideSign) => {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(sideSign * 0.041, 0.105, 0.095);

    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 14, 12),
      materials.sclera
    );
    sclera.scale.set(1.0, 1.0, 0.65);
    eyeGrp.add(sclera);

    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(0.0105, 12, 10),
      materials.pupil
    );
    pupil.position.set(0, 0, 0.009);
    pupil.scale.set(1, 1, 0.6);
    eyeGrp.add(pupil);

    // Upper eyelid cap that rotates down to squint/half-close
    const lidGeom = new THREE.SphereGeometry(
      0.0225,
      14,
      10,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.52
    );
    const lid = new THREE.Mesh(lidGeom, materials.eyelid);
    lid.scale.set(1.05, 1.05, 0.72);
    lid.rotation.x = -0.7; // default open
    eyeGrp.add(lid);

    // Brow bar
    const browGeom = new THREE.BoxGeometry(0.042, 0.011, 0.014);
    const brow = new THREE.Mesh(browGeom, materials.brow);
    brow.position.set(sideSign * 0.041, 0.136, 0.098);
    headGroup.add(brow);

    headGroup.add(eyeGrp);
    return { eyeGrp, lid, brow };
  };

  const leftEye = makeEye(1);
  const rightEye = makeEye(-1);
  faceControls.leftEyeGroup = leftEye.eyeGrp;
  faceControls.rightEyeGroup = rightEye.eyeGrp;
  faceControls.leftEyelid = leftEye.lid;
  faceControls.rightEyelid = rightEye.lid;
  faceControls.leftBrow = leftEye.brow;
  faceControls.rightBrow = rightEye.brow;

  head.add(headGroup);
  registerMesh(headGroup);

  // Arms helper
  const buildArm = (sideSign, shoulderBone, armBone, foreArmBone, handBone) => {
    const clavicle = createLimbSegment(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(sideSign * 0.145, 0, 0),
      0.048,
      0.056,
      materials.top
    );
    shoulderBone.add(clavicle);
    registerMesh(clavicle);

    const upperArm = createLimbSegment(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(sideSign * 0.27, 0, 0),
      0.056,
      0.045,
      materials.top
    );
    armBone.add(upperArm);
    registerMesh(upperArm);

    const foreArm = createLimbSegment(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(sideSign * 0.25, 0, 0),
      0.044,
      0.032,
      materials.top
    );
    foreArmBone.add(foreArm);
    registerMesh(foreArm);

    // Sculpted palm + thumb so hand orientation reads clearly
    const handGroup = new THREE.Group();
    const palmGeom = new THREE.BoxGeometry(0.11, 0.028, 0.068);
    const palm = new THREE.Mesh(palmGeom, materials.top);
    palm.position.set(sideSign * 0.058, 0, 0);
    palm.castShadow = true;
    handGroup.add(palm);

    const thumbGeom = new THREE.CylinderGeometry(0.011, 0.013, 0.055, 10);
    const thumb = new THREE.Mesh(thumbGeom, materials.top);
    thumb.rotation.x = Math.PI * 0.5;
    thumb.rotation.z = -sideSign * 0.45;
    thumb.position.set(sideSign * 0.038, -0.004, 0.042);
    thumb.castShadow = true;
    handGroup.add(thumb);

    handBone.add(handGroup);
    registerMesh(handGroup);
  };

  buildArm(1, leftShoulder, leftArm, leftForeArm, leftHand);
  buildArm(-1, rightShoulder, rightArm, rightForeArm, rightHand);

  // Legs helper
  const buildLeg = (upLegBone, legBone, footBone) => {
    const thigh = createLimbSegment(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.43, 0),
      0.082,
      0.058,
      materials.bottom
    );
    upLegBone.add(thigh);
    registerMesh(thigh);

    const shin = createLimbSegment(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.42, 0),
      0.056,
      0.039,
      materials.bottom
    );
    legBone.add(shin);
    registerMesh(shin);

    const footGroup = new THREE.Group();
    const ankle = new THREE.Mesh(
      new THREE.SphereGeometry(0.041, 14, 12),
      materials.bottom
    );
    ankle.castShadow = true;
    footGroup.add(ankle);

    const soleGeom = new THREE.BoxGeometry(0.088, 0.055, 0.21);
    const sole = new THREE.Mesh(soleGeom, materials.bottom);
    sole.position.set(0, -0.042, 0.058);
    sole.castShadow = true;
    sole.receiveShadow = true;
    footGroup.add(sole);

    const toeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 12, 10),
      materials.bottom
    );
    toeCap.scale.set(1.04, 0.65, 1.0);
    toeCap.position.set(0, -0.042, 0.155);
    toeCap.castShadow = true;
    footGroup.add(toeCap);

    footBone.add(footGroup);
    registerMesh(footGroup);
  };

  buildLeg(leftUpLeg, leftLeg, leftFoot);
  buildLeg(rightUpLeg, rightLeg, rightFoot);

  return {
    root,
    bones,
    characterMeshes,
    faceControls,
    isGLB: false,
  };
}

/**
 * Matches Mixamo / standard GLB bone names (strips `mixamorig` / prefixes).
 */
function resolveGLBBones(glbScene) {
  const allBones = [];
  glbScene.traverse((obj) => {
    if (obj.isBone) allBones.push(obj);
  });

  const bones = {};
  for (const canonical of BONE_NAMES) {
    const targetLower = canonical.toLowerCase();
    const match = allBones.find((b) => {
      const cleaned = b.name
        .replace(/^mixamorig[:_]?/i, '')
        .replace(/^Armature\|/i, '')
        .toLowerCase();
      return cleaned === targetLower;
    });
    if (match) {
      bones[canonical] = match;
    }
  }
  return bones;
}

/**
 * Loads assets/character.glb if present, otherwise builds the procedural rig.
 * Returns a unified RigController object.
 */
export async function loadCharacterRig() {
  let rigData = null;
  const glbKeys = Object.keys(bundledAssets);
  const targetKey = glbKeys.find((k) => k.endsWith('/character.glb'));

  if (targetKey) {
    try {
      const url = await bundledAssets[targetKey]();
      const loader = new GLTFLoader();
      const gltf = await loader.loadAsync(url);
      const model = gltf.scene;

      // Normalize GLB height to ~1.72 m standing on y=0
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (size.y > 0.01) {
        const scale = 1.72 / size.y;
        model.scale.setScalar(scale);
        box.setFromObject(model);
        model.position.y -= box.min.y;
      }

      const characterMeshes = [];
      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          child.userData.isCharacterMesh = true;
          child.userData.originalMaterial = child.material;
          characterMeshes.push(child);
        }
      });

      const bones = resolveGLBBones(model);
      rigData = {
        root: model,
        bones,
        characterMeshes,
        faceControls: null,
        isGLB: true,
      };
    } catch (err) {
      console.warn('Could not load assets/character.glb, falling back to procedural rig:', err);
    }
  }

  if (!rigData) {
    rigData = buildProceduralCharacter();
  }

  // Record rest transforms (local position, local quaternion, and character-space rest rotation)
  rigData.root.updateMatrixWorld(true);
  const rootWorldQuatInv = new THREE.Quaternion();
  rigData.root.getWorldQuaternion(rootWorldQuatInv).invert();

  const restTransforms = {};
  for (const name of BONE_NAMES) {
    const bone = rigData.bones[name];
    if (!bone) continue;
    const worldQuat = new THREE.Quaternion();
    bone.getWorldQuaternion(worldQuat);
    const charRestQuat = rootWorldQuatInv.clone().multiply(worldQuat);
    restTransforms[name] = {
      position: bone.position.clone(),
      quaternion: bone.quaternion.clone(),
      charRestQuat,
      charRestQuatInv: charRestQuat.clone().invert(),
    };
  }

  // Create clickable joint handle spheres & skeleton helper
  const jointHandles = [];
  const handleMatNormal = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });

  const skeletonJointMeshes = [];
  const skeletonGroup = new THREE.Group();
  skeletonGroup.visible = false;
  rigData.root.add(skeletonGroup);

  const skelBoneMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    depthTest: false,
    transparent: true,
    opacity: 0.9,
  });
  const skelJointMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    depthTest: false,
  });

  for (const name of BONE_NAMES) {
    const bone = rigData.bones[name];
    if (!bone) continue;

    // Raycast hit sphere attached to bone
    const hitRadius = name === 'Hips' ? 0.14 : name === 'Head' ? 0.11 : 0.068;
    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(hitRadius, 12, 10),
      handleMatNormal.clone()
    );
    handle.name = `handle_${name}`;
    handle.userData.boneName = name;
    handle.userData.isJointHandle = true;
    bone.add(handle);
    jointHandles.push(handle);

    // Visible joint dot for skeleton view
    const skelDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 10, 8),
      skelJointMat
    );
    skelDot.renderOrder = 999;
    bone.add(skelDot);
    skelDot.visible = false;
    skeletonJointMeshes.push(skelDot);
  }

  // Bone connection sticks for Skeleton View (updated each frame)
  const skelLines = [];
  const lineGeom = new THREE.BufferGeometry();
  const linePositions = new Float32Array(BONE_NAMES.length * 2 * 3);
  lineGeom.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const skelLineSegments = new THREE.LineSegments(
    lineGeom,
    new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      depthTest: false,
      transparent: true,
      opacity: 0.92,
    })
  );
  skelLineSegments.renderOrder = 998;
  skelLineSegments.visible = false;
  skelLineSegments.frustumCulled = false;
  rigData.root.add(skelLineSegments);

  const silhouetteMaterial = new THREE.MeshBasicMaterial({
    color: 0x000000,
  });

  const tmpVecA = new THREE.Vector3();
  const tmpVecB = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpInvRoot = new THREE.Matrix4();

  return {
    ...rigData,
    restTransforms,
    jointHandles,
    skeletonJointMeshes,
    skelLineSegments,
    silhouetteMaterial,

    /**
     * Converts a character-space delta quaternion into bone-local quaternion
     * and applies it onto the bone's rest quaternion.
     */
    applyCharDeltaQuaternion(boneName, deltaQuat) {
      const bone = rigData.bones[boneName];
      const rest = restTransforms[boneName];
      if (!bone || !rest) return;

      if (rigData.isGLB) {
        tmpQuat
          .copy(rest.charRestQuatInv)
          .multiply(deltaQuat)
          .multiply(rest.charRestQuat);
        bone.quaternion.copy(rest.quaternion).multiply(tmpQuat);
      } else {
        bone.quaternion.copy(rest.quaternion).multiply(deltaQuat);
      }
    },

    /**
     * Extracts character-space delta quaternion from a bone's current local quaternion.
     */
    getCharDeltaQuaternion(boneName, target = new THREE.Quaternion()) {
      const bone = rigData.bones[boneName];
      const rest = restTransforms[boneName];
      if (!bone || !rest) return target.identity();

      target.copy(rest.quaternion).invert().multiply(bone.quaternion);
      if (rigData.isGLB) {
        target
          .premultiply(rest.charRestQuat)
          .multiply(rest.charRestQuatInv);
      }
      return target;
    },

    /**
     * Applies hips position offset relative to rest hips position.
     */
    applyHipsOffset(offsetVec3) {
      const hips = rigData.bones.Hips;
      const rest = restTransforms.Hips;
      if (!hips || !rest) return;
      hips.position.copy(rest.position).add(offsetVec3);
    },

    /**
     * Updates procedural facial expression parameters.
     */
    applyExpression(expr) {
      const fc = rigData.faceControls;
      if (!fc || !expr) return;
      const openness = THREE.MathUtils.clamp(expr.eyeOpen ?? 1.0, 0.15, 1.35);
      const browY = expr.browHeight ?? 0; // meters offset
      const browTilt = THREE.MathUtils.degToRad(expr.browTilt ?? 0);

      // Eye scale & eyelid rotation
      fc.leftEyeGroup.scale.y = THREE.MathUtils.lerp(0.72, 1.22, (openness - 0.2) / 1.15);
      fc.rightEyeGroup.scale.y = fc.leftEyeGroup.scale.y;

      // Eyelid: -1.15 rad = wide open, -0.05 rad = heavy half-closed
      const lidAngle = THREE.MathUtils.lerp(-0.08, -1.18, (openness - 0.15) / 1.15);
      fc.leftEyelid.rotation.x = lidAngle;
      fc.rightEyelid.rotation.x = lidAngle;

      fc.leftBrow.position.y = 0.136 + browY;
      fc.rightBrow.position.y = 0.136 + browY;
      fc.leftBrow.rotation.z = browTilt;
      fc.rightBrow.rotation.z = -browTilt;
    },

    /**
     * Toggles pure flat-black silhouette material across all character meshes.
     */
    setSilhouetteMode(enabled) {
      for (const mesh of rigData.characterMeshes) {
        mesh.material = enabled
          ? silhouetteMaterial
          : mesh.userData.originalMaterial;
        mesh.castShadow = !enabled;
        mesh.receiveShadow = !enabled;
      }
    },

    /**
     * Shows or hides the bone/joint skeleton overlay.
     */
    setSkeletonVisible(visible) {
      for (const dot of skeletonJointMeshes) dot.visible = visible;
      skelLineSegments.visible = visible;
    },

    /**
     * Updates the skeleton overlay line vertices to track live bone world positions.
     */
    updateSkeletonLines() {
      if (!skelLineSegments.visible) return;
      rigData.root.updateMatrixWorld(true);
      tmpInvRoot.copy(rigData.root.matrixWorld).invert();

      const posAttr = skelLineSegments.geometry.getAttribute('position');
      let idx = 0;

      for (const name of BONE_NAMES) {
        const bone = rigData.bones[name];
        if (!bone || !bone.parent || !bone.parent.isBone) continue;
        bone.parent.getWorldPosition(tmpVecA).applyMatrix4(tmpInvRoot);
        bone.getWorldPosition(tmpVecB).applyMatrix4(tmpInvRoot);
        posAttr.setXYZ(idx++, tmpVecA.x, tmpVecA.y, tmpVecA.z);
        posAttr.setXYZ(idx++, tmpVecB.x, tmpVecB.y, tmpVecB.z);
      }
      // Zero remaining unused pairs
      while (idx < posAttr.count) {
        posAttr.setXYZ(idx++, 0, 0, 0);
      }
      posAttr.needsUpdate = true;
    },

    /**
     * Highlights the currently selected joint handle.
     */
    setSelectedHandle(selectedBoneName) {
      for (const handle of jointHandles) {
        const isSel = handle.userData.boneName === selectedBoneName;
        handle.material.color.setHex(isSel ? 0xfacc15 : 0xffffff);
        handle.material.opacity = isSel ? 0.45 : 0.0;
      }
    },
  };
}
