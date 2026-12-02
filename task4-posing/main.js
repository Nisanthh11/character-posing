import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';

import { BONE_NAMES, loadCharacterRig } from './src/rig.js';
import {
  HERO_POSES,
  computePushedPoseState,
  degEulerToQuat,
  easeInOutCubic,
  quatToDegEuler,
} from './src/poses.js';
import { createOverlays } from './src/overlays.js';
import { createSilhouetteAnalyzer } from './src/silhouette.js';

const STORAGE_KEY = 'task4_posing_saved_poses_v1';
const BLEND_DURATION = 0.8; // seconds

const CAMERA_PRESETS = {
  front: { pos: new THREE.Vector3(0, 1.15, 3.55), target: new THREE.Vector3(0, 0.94, 0) },
  side: { pos: new THREE.Vector3(3.55, 1.15, 0), target: new THREE.Vector3(0, 0.94, 0) },
  threeQuarter: { pos: new THREE.Vector3(2.35, 1.38, 2.75), target: new THREE.Vector3(0, 0.94, 0) },
};

/**
 * Generates a neutral dark-grey studio radial gradient texture for scene.background
 * so PNG screenshots preserve the studio backdrop.
 */
function createStudioBackgroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(256, 200, 40, 256, 256, 360);
  grad.addColorStop(0, '#323949');
  grad.addColorStop(0.55, '#1e232e');
  grad.addColorStop(1, '#11141b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

async function init() {
  const viewport = document.getElementById('viewport');

  // --- Scene & Renderer ---
  const scene = new THREE.Scene();
  const studioBgTex = createStudioBackgroundTexture();
  const silhouetteBg = new THREE.Color(0xffffff);
  scene.background = studioBgTex;

  const camera = new THREE.PerspectiveCamera(
    38,
    window.innerWidth / window.innerHeight,
    0.1,
    50
  );
  camera.position.copy(CAMERA_PRESETS.threeQuarter.pos);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  viewport.appendChild(renderer.domElement);

  // --- Studio Lighting (Key, Fill, Rim + Ambient) ---
  const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.9);
  keyLight.position.set(3.2, 4.8, 3.6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.camera.left = -2.2;
  keyLight.shadow.camera.right = 2.2;
  keyLight.shadow.camera.top = 2.6;
  keyLight.shadow.camera.bottom = -0.5;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.72);
  fillLight.position.set(-3.6, 2.4, 2.2);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
  rimLight.position.set(-1.5, 3.1, -3.6);
  scene.add(rimLight);

  // --- Ground Stage, Contact Shadow & Grid ---
  const shadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.ShadowMaterial({ opacity: 0.36 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.y = 0.001;
  shadowFloor.receiveShadow = true;
  scene.add(shadowFloor);

  const stageDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 48),
    new THREE.MeshStandardMaterial({
      color: 0x1a1f2a,
      roughness: 0.9,
      metalness: 0.05,
    })
  );
  stageDisc.rotation.x = -Math.PI / 2;
  stageDisc.receiveShadow = true;
  scene.add(stageDisc);

  const gridHelper = new THREE.GridHelper(8, 16, 0x475569, 0x262f3f);
  gridHelper.position.y = 0.002;
  scene.add(gridHelper);

  // --- OrbitControls & TransformControls ---
  const orbitControls = new OrbitControls(camera, renderer.domElement);
  orbitControls.target.copy(CAMERA_PRESETS.threeQuarter.target);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.08;
  orbitControls.minDistance = 1.4;
  orbitControls.maxDistance = 8.5;
  orbitControls.maxPolarAngle = Math.PI * 0.52;
  orbitControls.update();

  const transformControls = new TransformControls(camera, renderer.domElement);
  transformControls.setMode('rotate');
  transformControls.setSpace('local');
  transformControls.setSize(0.68);
  const transformGizmo = transformControls.getHelper();
  scene.add(transformGizmo);

  // --- Load Character Rig (GLB if present, else Procedural) ---
  const rig = await loadCharacterRig();
  scene.add(rig.root);

  const rigBadge = document.getElementById('rig-badge');
  rigBadge.textContent = rig.isGLB ? 'GLB Character' : 'Procedural Rig';

  // --- Overlays & Silhouette Analyzer ---
  const overlays = createOverlays(scene);
  const silhouetteAnalyzer = createSilhouetteAnalyzer(renderer, 144);

  // --- Application State ---
  let activePoseKey = 'neutral';
  let activePoseMeta = HERO_POSES.neutral;
  const pushValues = { top: 0, middle: 0, bottom: 0 };
  const manualOverrides = {}; // boneName -> THREE.Quaternion (char-space delta)
  let selectedBoneName = null;
  let silhouetteMode = false;
  let gridVisible = true;

  // Blending state
  const liveState = {
    quats: Object.fromEntries(BONE_NAMES.map((n) => [n, new THREE.Quaternion()])),
    hipsOffset: new THREE.Vector3(),
    expression: { eyeOpen: 0.95, browHeight: 0, browTilt: 0 },
  };
  let transition = null; // { startTime, duration, from, to }
  let cameraTransition = null; // { startTime, duration, fromPos, fromTarget, toPos, toTarget }

  // --- UI References ---
  const poseBtns = Array.from(document.querySelectorAll('.pose-btn'));
  const pushTopEl = document.getElementById('push-top');
  const pushMidEl = document.getElementById('push-middle');
  const pushBotEl = document.getElementById('push-bottom');
  const pushTopVal = document.getElementById('push-top-val');
  const pushMidVal = document.getElementById('push-middle-val');
  const pushBotVal = document.getElementById('push-bottom-val');
  const resetPushBtn = document.getElementById('reset-push-btn');

  const jointSelect = document.getElementById('joint-select');
  const jointSlidersWrap = document.getElementById('joint-sliders');
  const deselectJointBtn = document.getElementById('deselect-joint-btn');
  const jointRx = document.getElementById('joint-rx');
  const jointRy = document.getElementById('joint-ry');
  const jointRz = document.getElementById('joint-rz');
  const jointRxVal = document.getElementById('joint-rx-val');
  const jointRyVal = document.getElementById('joint-ry-val');
  const jointRzVal = document.getElementById('joint-rz-val');

  const toggleSilhouette = document.getElementById('toggle-silhouette');
  const toggleLoa = document.getElementById('toggle-loa');
  const toggleBalance = document.getElementById('toggle-balance');
  const toggleSkeleton = document.getElementById('toggle-skeleton');
  const toggleGrid = document.getElementById('toggle-grid');

  const camBtns = Array.from(document.querySelectorAll('.cam-btn'));
  const poseNameInput = document.getElementById('pose-name-input');
  const savePoseBtn = document.getElementById('save-pose-btn');
  const savedPosesSelect = document.getElementById('saved-poses-select');
  const loadPoseBtn = document.getElementById('load-pose-btn');
  const screenshotBtn = document.getElementById('screenshot-btn');
  const exportJsonBtn = document.getElementById('export-json-btn');

  const hudEmotion = document.getElementById('hud-emotion');
  const hudDescription = document.getElementById('hud-description');
  const balancePill = document.getElementById('balance-pill');
  const silScoreEl = document.getElementById('sil-score');
  const silRatingEl = document.getElementById('sil-rating');
  const silBarFill = document.getElementById('sil-bar-fill');
  const silHintEl = document.getElementById('sil-hint');
  const toastEl = document.getElementById('toast');

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 2300);
  }

  // Populate joint dropdown
  for (const name of BONE_NAMES) {
    if (!rig.bones[name]) continue;
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    jointSelect.appendChild(opt);
  }

  // --- Pose Application Helpers ---
  function clonePoseState(state) {
    const quats = {};
    for (const name of BONE_NAMES) {
      quats[name] = state.quats[name].clone();
    }
    return {
      quats,
      hipsOffset: state.hipsOffset.clone(),
      expression: { ...state.expression },
    };
  }

  function applyStateToRig(state) {
    for (const name of BONE_NAMES) {
      const q = manualOverrides[name] || state.quats[name];
      rig.applyCharDeltaQuaternion(name, q);
    }
    rig.applyHipsOffset(state.hipsOffset);
    rig.applyExpression(state.expression);
  }

  function updateHudMeta(meta) {
    hudEmotion.textContent = meta.emotion || meta.label;
    hudDescription.textContent = meta.description || '';
  }

  function startPoseBlend(poseObj, clearManual = true) {
    if (clearManual) {
      for (const key of Object.keys(manualOverrides)) delete manualOverrides[key];
    }
    activePoseMeta = poseObj;
    updateHudMeta(poseObj);

    const target = computePushedPoseState(poseObj, pushValues);
    transition = {
      startTime: performance.now() / 1000,
      duration: BLEND_DURATION,
      from: clonePoseState(liveState),
      to: target,
    };
  }

  function applyPushChange() {
    const target = computePushedPoseState(activePoseMeta, pushValues);
    // Cancel active blend and apply pushed pose immediately (preserving manualOverrides)
    transition = null;
    for (const name of BONE_NAMES) {
      liveState.quats[name].copy(target.quats[name]);
    }
    liveState.hipsOffset.copy(target.hipsOffset);
    liveState.expression = { ...target.expression };
    applyStateToRig(liveState);
    if (selectedBoneName) syncJointSlidersFromBone();
    scheduleSilhouetteCheck();
  }

  function selectHeroPose(poseKey) {
    const pose = HERO_POSES[poseKey];
    if (!pose) return;
    activePoseKey = poseKey;
    poseBtns.forEach((b) => b.classList.toggle('active', b.dataset.pose === poseKey));
    startPoseBlend(pose, true);
    if (selectedBoneName) {
      setTimeout(() => {
        if (selectedBoneName) syncJointSlidersFromBone();
      }, 50);
    }
    scheduleSilhouetteCheck();
  }

  // --- Joint Selection & Manual Control ---
  function syncJointSlidersFromBone() {
    if (!selectedBoneName) return;
    const deltaQ = rig.getCharDeltaQuaternion(selectedBoneName, new THREE.Quaternion());
    const deg = quatToDegEuler(deltaQ);
    jointRx.value = String(Math.round(deg.x));
    jointRy.value = String(Math.round(deg.y));
    jointRz.value = String(Math.round(deg.z));
    jointRxVal.textContent = `${Math.round(deg.x)}°`;
    jointRyVal.textContent = `${Math.round(deg.y)}°`;
    jointRzVal.textContent = `${Math.round(deg.z)}°`;
  }

  function selectJoint(boneName) {
    if (!boneName || !rig.bones[boneName]) {
      selectedBoneName = null;
      transformControls.detach();
      rig.setSelectedHandle(null);
      jointSelect.value = '';
      jointSlidersWrap.classList.add('disabled');
      deselectJointBtn.disabled = true;
      jointRx.disabled = jointRy.disabled = jointRz.disabled = true;
      jointRx.value = jointRy.value = jointRz.value = '0';
      jointRxVal.textContent = jointRyVal.textContent = jointRzVal.textContent = '0°';
      return;
    }

    selectedBoneName = boneName;
    transformControls.attach(rig.bones[boneName]);
    rig.setSelectedHandle(boneName);
    jointSelect.value = boneName;
    jointSlidersWrap.classList.remove('disabled');
    deselectJointBtn.disabled = false;
    jointRx.disabled = jointRy.disabled = jointRz.disabled = false;
    syncJointSlidersFromBone();
  }

  transformControls.addEventListener('dragging-changed', (event) => {
    orbitControls.enabled = !event.value;
    if (!event.value) scheduleSilhouetteCheck();
  });

  transformControls.addEventListener('objectChange', () => {
    if (!selectedBoneName) return;
    manualOverrides[selectedBoneName] = rig.getCharDeltaQuaternion(
      selectedBoneName,
      new THREE.Quaternion()
    );
    syncJointSlidersFromBone();
  });

  function onJointSliderInput() {
    if (!selectedBoneName) return;
    const deg = {
      x: Number(jointRx.value),
      y: Number(jointRy.value),
      z: Number(jointRz.value),
    };
    jointRxVal.textContent = `${deg.x}°`;
    jointRyVal.textContent = `${deg.y}°`;
    jointRzVal.textContent = `${deg.z}°`;

    const q = degEulerToQuat(deg, new THREE.Quaternion());
    manualOverrides[selectedBoneName] = q;
    rig.applyCharDeltaQuaternion(selectedBoneName, q);
    scheduleSilhouetteCheck();
  }

  jointRx.addEventListener('input', onJointSliderInput);
  jointRy.addEventListener('input', onJointSliderInput);
  jointRz.addEventListener('input', onJointSliderInput);
  jointSelect.addEventListener('change', (e) => selectJoint(e.target.value || null));
  deselectJointBtn.addEventListener('click', () => selectJoint(null));

  // Raycasting click on joint handles in 3D view
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = null;

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!pointerDownPos || transformControls.dragging) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (dist > 5) return; // Was an orbit drag

    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const hits = raycaster.intersectObjects(rig.jointHandles, false);
    if (hits.length > 0) {
      selectJoint(hits[0].object.userData.boneName);
    } else if (!transformControls.axis) {
      selectJoint(null);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') selectJoint(null);
  });

  // --- Wire Up UI Events ---
  poseBtns.forEach((btn) => {
    btn.addEventListener('click', () => selectHeroPose(btn.dataset.pose));
  });

  const updatePushUI = () => {
    pushTopEl.value = String(pushValues.top);
    pushMidEl.value = String(pushValues.middle);
    pushBotEl.value = String(pushValues.bottom);
    pushTopVal.textContent = `${pushValues.top}%`;
    pushMidVal.textContent = `${pushValues.middle}%`;
    pushBotVal.textContent = `${pushValues.bottom}%`;
  };

  pushTopEl.addEventListener('input', (e) => {
    pushValues.top = Number(e.target.value);
    pushTopVal.textContent = `${pushValues.top}%`;
    applyPushChange();
  });
  pushMidEl.addEventListener('input', (e) => {
    pushValues.middle = Number(e.target.value);
    pushMidVal.textContent = `${pushValues.middle}%`;
    applyPushChange();
  });
  pushBotEl.addEventListener('input', (e) => {
    pushValues.bottom = Number(e.target.value);
    pushBotVal.textContent = `${pushValues.bottom}%`;
    applyPushChange();
  });

  resetPushBtn.addEventListener('click', () => {
    pushValues.top = 0;
    pushValues.middle = 0;
    pushValues.bottom = 0;
    updatePushUI();
    applyPushChange();
  });

  // Toggles
  toggleSilhouette.addEventListener('change', (e) => {
    silhouetteMode = e.target.checked;
    rig.setSilhouetteMode(silhouetteMode);
    scene.background = silhouetteMode ? silhouetteBg : studioBgTex;
    renderer.toneMapping = silhouetteMode
      ? THREE.NoToneMapping
      : THREE.ACESFilmicToneMapping;
    stageDisc.visible = !silhouetteMode;
    shadowFloor.visible = !silhouetteMode;
    gridHelper.visible = !silhouetteMode && gridVisible;
  });

  toggleLoa.addEventListener('change', (e) => {
    overlays.setLineOfActionVisible(e.target.checked);
  });

  toggleBalance.addEventListener('change', (e) => {
    overlays.setBalanceVisible(e.target.checked);
  });

  toggleSkeleton.addEventListener('change', (e) => {
    rig.setSkeletonVisible(e.target.checked);
  });

  toggleGrid.addEventListener('change', (e) => {
    gridVisible = e.target.checked;
    gridHelper.visible = !silhouetteMode && gridVisible;
  });

  // Camera presets
  camBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = CAMERA_PRESETS[btn.dataset.cam];
      if (!preset) return;
      camBtns.forEach((b) => b.classList.toggle('active', b === btn));
      cameraTransition = {
        startTime: performance.now() / 1000,
        duration: 0.5,
        fromPos: camera.position.clone(),
        fromTarget: orbitControls.target.clone(),
        toPos: preset.pos.clone(),
        toTarget: preset.target.clone(),
      };
    });
  });

  orbitControls.addEventListener('start', () => {
    cameraTransition = null;
  });
  orbitControls.addEventListener('end', () => {
    scheduleSilhouetteCheck();
  });

  // --- Save / Load / Export / Screenshot ---
  function getSavedPoses() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function refreshSavedPosesDropdown(selectedName = '') {
    const saved = getSavedPoses();
    const names = Object.keys(saved);
    savedPosesSelect.innerHTML = '';
    if (names.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'No saved poses yet';
      savedPosesSelect.appendChild(opt);
      return;
    }
    for (const name of names) {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      if (name === selectedName) opt.selected = true;
      savedPosesSelect.appendChild(opt);
    }
  }

  function captureCurrentPoseData(customName = '') {
    const rotations = {};
    for (const name of BONE_NAMES) {
      const q = rig.getCharDeltaQuaternion(name, new THREE.Quaternion());
      rotations[name] = quatToDegEuler(q);
    }
    const headPos = new THREE.Vector3();
    const headLook = new THREE.Vector3(0, 0, 1);
    if (rig.bones.Head) {
      const q = new THREE.Quaternion();
      rig.bones.Head.getWorldQuaternion(q);
      headLook.applyQuaternion(q).normalize();
      rig.bones.Head.getWorldPosition(headPos);
    }

    return {
      id: `custom_${Date.now()}`,
      label: customName || activePoseMeta.label,
      emotion: customName || activePoseMeta.emotion,
      description: `Custom saved pose based on ${activePoseMeta.label} (Push: T${pushValues.top}% M${pushValues.middle}% B${pushValues.bottom}%).`,
      basePose: activePoseKey,
      pushValues: { ...pushValues },
      hipsOffset: {
        x: Number(liveState.hipsOffset.x.toFixed(4)),
        y: Number(liveState.hipsOffset.y.toFixed(4)),
        z: Number(liveState.hipsOffset.z.toFixed(4)),
      },
      headLook: {
        x: Number(headLook.x.toFixed(3)),
        y: Number(headLook.y.toFixed(3)),
        z: Number(headLook.z.toFixed(3)),
      },
      expression: { ...liveState.expression },
      rotations,
      savedAt: new Date().toISOString(),
    };
  }

  savePoseBtn.addEventListener('click', () => {
    const name =
      poseNameInput.value.trim() || `${activePoseMeta.label} ${new Date().toLocaleTimeString()}`;
    const saved = getSavedPoses();
    saved[name] = captureCurrentPoseData(name);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    refreshSavedPosesDropdown(name);
    poseNameInput.value = '';
    showToast(`Saved "${name}" to localStorage`);
  });

  loadPoseBtn.addEventListener('click', () => {
    const name = savedPosesSelect.value;
    if (!name) {
      showToast('Select a saved pose first');
      return;
    }
    const saved = getSavedPoses();
    const data = saved[name];
    if (!data) return;

    pushValues.top = 0;
    pushValues.middle = 0;
    pushValues.bottom = 0;
    updatePushUI();
    poseBtns.forEach((b) => b.classList.remove('active'));
    startPoseBlend(data, true);
    showToast(`Loaded "${name}"`);
    scheduleSilhouetteCheck();
  });

  screenshotBtn.addEventListener('click', () => {
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    const modeTag = silhouetteMode ? 'silhouette' : 'normal';
    a.download = `pose-${activePoseKey}-${modeTag}.png`;
    a.click();
    showToast('Screenshot PNG downloaded');
  });

  exportJsonBtn.addEventListener('click', () => {
    const payload = captureCurrentPoseData(activePoseMeta.label);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pose-${activePoseKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Pose JSON exported');
  });

  refreshSavedPosesDropdown();

  // --- Silhouette Analysis Scheduling ---
  let silNeedsUpdate = true;
  let lastSilTime = 0;

  function scheduleSilhouetteCheck() {
    silNeedsUpdate = true;
  }

  function runSilhouetteAnalysis(nowMs) {
    if (!silNeedsUpdate || nowMs - lastSilTime < 140) return;
    silNeedsUpdate = false;
    lastSilTime = nowMs;

    const result = silhouetteAnalyzer.analyze({
      scene,
      camera,
      rig,
      hiddenObjects: [
        shadowFloor,
        stageDisc,
        gridHelper,
        transformGizmo,
        rig.skelLineSegments,
        ...rig.skeletonJointMeshes,
        scene.getObjectByName('PoseOverlays'),
      ],
    });

    silScoreEl.textContent = `${result.fillPct}%`;
    silRatingEl.textContent = result.rating;
    silBarFill.style.width = `${Math.min(100, result.fillPct)}%`;

    if (result.rating === 'Clear') {
      silBarFill.style.background = 'linear-gradient(90deg, #38bdf8, #22c55e)';
    } else if (result.rating === 'Crowded') {
      silBarFill.style.background = 'linear-gradient(90deg, #f59e0b, #ef4444)';
    } else {
      silBarFill.style.background = 'linear-gradient(90deg, #38bdf8, #f59e0b)';
    }

    silHintEl.textContent = result.hint;
  }

  // --- Resize Handler ---
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    scheduleSilhouetteCheck();
  });

  // --- Initialize Default Neutral Pose ---
  startPoseBlend(HERO_POSES.neutral, true);
  transition.duration = 0.01;

  // --- Main Render Loop (60 fps) ---
  function animate() {
    requestAnimationFrame(animate);
    const nowSec = performance.now() / 1000;
    const nowMs = performance.now();

    // Update smooth 0.8s pose blend
    if (transition) {
      const rawT = (nowSec - transition.startTime) / transition.duration;
      const t = THREE.MathUtils.clamp(rawT, 0, 1);
      const eased = easeInOutCubic(t);

      for (const name of BONE_NAMES) {
        liveState.quats[name].slerpQuaternions(
          transition.from.quats[name],
          transition.to.quats[name],
          eased
        );
      }
      liveState.hipsOffset.lerpVectors(
        transition.from.hipsOffset,
        transition.to.hipsOffset,
        eased
      );
      liveState.expression = {
        eyeOpen: THREE.MathUtils.lerp(
          transition.from.expression.eyeOpen,
          transition.to.expression.eyeOpen,
          eased
        ),
        browHeight: THREE.MathUtils.lerp(
          transition.from.expression.browHeight,
          transition.to.expression.browHeight,
          eased
        ),
        browTilt: THREE.MathUtils.lerp(
          transition.from.expression.browTilt,
          transition.to.expression.browTilt,
          eased
        ),
      };

      applyStateToRig(liveState);
      if (selectedBoneName) syncJointSlidersFromBone();

      if (t >= 1) {
        transition = null;
        scheduleSilhouetteCheck();
      } else {
        silNeedsUpdate = true;
      }
    }

    // Update smooth camera preset transition
    if (cameraTransition) {
      const rawT = (nowSec - cameraTransition.startTime) / cameraTransition.duration;
      const t = THREE.MathUtils.clamp(rawT, 0, 1);
      const eased = easeInOutCubic(t);
      camera.position.lerpVectors(cameraTransition.fromPos, cameraTransition.toPos, eased);
      orbitControls.target.lerpVectors(
        cameraTransition.fromTarget,
        cameraTransition.toTarget,
        eased
      );
      if (t >= 1) {
        cameraTransition = null;
        scheduleSilhouetteCheck();
      }
    }

    orbitControls.update();

    // Update overlays & skeleton lines
    const balanceState = overlays.update(rig);
    rig.updateSkeletonLines();

    balancePill.textContent = balanceState.isBalanced ? 'Balanced' : 'Off-Balance';
    balancePill.classList.toggle('balanced', balanceState.isBalanced);
    balancePill.classList.toggle('off-balance', !balanceState.isBalanced);

    // Offscreen silhouette score check (throttled)
    runSilhouetteAnalysis(nowMs);

    renderer.render(scene, camera);
  }

  animate();
}

init().catch((err) => {
  console.error('Failed to initialize Character Posing Studio:', err);
});
