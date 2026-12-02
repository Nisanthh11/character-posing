import * as THREE from 'three';

/**
 * Offscreen Silhouette Analyzer.
 * Renders the character alone as flat black on flat white into a compact
 * WebGLRenderTarget and measures bounding-box fill ratio + readability hints.
 */
export function createSilhouetteAnalyzer(renderer, size = 144) {
  const renderTarget = new THREE.WebGLRenderTarget(size, size, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true,
  });

  const pixelBuffer = new Uint8Array(size * size * 4);
  const whiteBg = new THREE.Color(0xffffff);
  const blackMat = new THREE.MeshBasicMaterial({ color: 0x000000 });

  function analyze({ scene, camera, rig, hiddenObjects }) {
    const prevTarget = renderer.getRenderTarget();
    const prevBg = scene.background;
    const prevFog = scene.fog;

    // Save visibility of non-character objects (ground, grid, overlays, gizmo)
    const prevVis = hiddenObjects.map((obj) => (obj ? obj.visible : false));
    for (const obj of hiddenObjects) {
      if (obj) obj.visible = false;
    }

    // Swap character meshes to flat black temporarily
    const prevMats = rig.characterMeshes.map((m) => m.material);
    for (const m of rig.characterMeshes) {
      m.material = blackMat;
    }

    scene.background = whiteBg;
    scene.fog = null;

    renderer.setRenderTarget(renderTarget);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(renderTarget, 0, 0, size, size, pixelBuffer);

    // Restore state cleanly before the real frame render
    renderer.setRenderTarget(prevTarget);
    scene.background = prevBg;
    scene.fog = prevFog;

    for (let i = 0; i < hiddenObjects.length; i++) {
      if (hiddenObjects[i]) hiddenObjects[i].visible = prevVis[i];
    }
    for (let i = 0; i < rig.characterMeshes.length; i++) {
      rig.characterMeshes[i].material = prevMats[i];
    }

    // Compute 2D bounding box of non-white pixels
    let minX = size;
    let maxX = -1;
    let minY = size;
    let maxY = -1;
    let filled = 0;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        // Dark pixel threshold
        if (pixelBuffer[idx] < 128) {
          filled++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (filled === 0 || maxX < minX || maxY < minY) {
      return {
        fillPct: 0,
        bboxAspect: 0,
        hint: 'Character out of frame — reset camera or zoom out.',
        rating: 'Out of view',
      };
    }

    const bboxW = maxX - minX + 1;
    const bboxH = maxY - minY + 1;
    const bboxArea = bboxW * bboxH;
    const fillPct = Math.round((filled / bboxArea) * 100);
    const bboxAspect = Number((bboxW / bboxH).toFixed(2));

    let rating = 'Clear';
    let hint = 'Strong negative space around limbs; the pose silhouette reads clearly.';

    if (fillPct > 56) {
      rating = 'Crowded';
      hint =
        'Arms or torso overlap in silhouette — try pushing Top/Bottom or orbiting to a 3/4 angle.';
    } else if (fillPct > 46) {
      rating = 'Moderate';
      hint =
        'Readable shape, though pushing Top or Middle slightly can open clearer limb gaps.';
    } else if (fillPct < 24) {
      rating = 'Wide';
      hint =
        'Very open silhouette — make sure the limbs still connect along one clean line of action.';
    }

    return { fillPct, bboxAspect, hint, rating };
  }

  function dispose() {
    renderTarget.dispose();
    blackMat.dispose();
  }

  return { analyze, dispose };
}
