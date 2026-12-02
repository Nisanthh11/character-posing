# Task 4: Expressive 3D Character Posing Studio

An interactive 3D character-posing web app built with **Three.js** and **Vite**, demonstrating AnimSchool's core posing principles (*How to Push Your Animation Poses*): **Clear Silhouette**, **Line of Action**, **Three Body Sections (Top / Middle / Bottom)**, **Balance & Weight**, and **Stillness**.

## Windows Run Steps

1. Open the `task4-posing` folder in Antigravity (`File → Open Folder`).
2. Open the integrated terminal (`Ctrl + \``), then run:
   ```powershell
   npm install
   npx vite
   ```
3. Open **http://localhost:5173** in Chrome.

> **Prerequisite:** Node.js LTS must be installed (`node -v`).

### Optional: Use a Pre-Rigged Mixamo / GLB Character
1. Download a rigged humanoid from [mixamo.com](https://www.mixamo.com) (FBX → convert to GLB, or use a ready `.glb` with Mixamo bone names).
2. Save it at `task4-posing/assets/character.glb`.
3. Reload the app — it automatically detects `assets/character.glb` and drives its skeleton (`Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`, `LeftShoulder`, `LeftArm`, `LeftForeArm`, `LeftHand`, `RightShoulder`, `RightArm`, `RightForeArm`, `RightHand`, `LeftUpLeg`, `LeftLeg`, `LeftFoot`, `RightUpLeg`, `RightLeg`, `RightFoot`). If no GLB is present, the built-in 3-section procedural rigged humanoid is used.

---

## How Each Hero Pose Uses Posture, Balance & Silhouette

### 1. Confident
- **Posture & Line of Action:** Lifted ribcage and arched thoracic spine create an expansive S-curve flowing from the planted back foot through the hips, chest, and raised chin.
- **Balance & Weight:** Wide, stable two-foot stance keeps the Centre of Mass solidly centered inside the broad green Base-of-Support polygon.
- **Silhouette:** Elbows flare outward with hands near the hips, carving clear triangular negative-space windows between the arms and torso so the confident stance reads unmistakably even in flat black silhouette.

### 2. Fear
- **Posture & Line of Action:** The torso twists away and shrinks backward while the shoulders shrug high toward the ears; wide eyes and raised brows reinforce the startled expression even while held still.
- **Balance & Weight:** Weight shifts sharply onto the bent back leg as the front leg recoils, tightening the Base of Support and moving the Centre of Mass toward the rear heel.
- **Silhouette:** Staggered defensive arms frame the chest and face from a 3/4 angle instead of collapsing into a single torso blob, keeping both hands and the recoiling knee legible.

### 3. Exhausted
- **Posture & Line of Action:** Deep C-curve spinal collapse with dropped shoulders, heavy forward-hanging head, half-closed eyelids, lowered brows, and soft buckled knees.
- **Balance & Weight:** Hips sag low over a narrow weary stance while the Centre of Mass drifts forward with the heavy upper-body slump.
- **Silhouette:** Limp arms dangle slightly forward of the thighs and waist so air gaps remain visible between the arms, torso, and legs.

---

## Controls & Features

- **Hero Poses:** `Neutral`, `Confident`, `Fear`, `Exhausted` with smooth `0.8s` ease-in-out quaternion slerp blending.
- **Push the Pose (0–100%):** Independently exaggerates **Top** (head/shoulders/arms), **Middle** (spine/ribcage/hips), or **Bottom** (legs/feet) relative to Neutral.
- **Manual Joint Control:** Click any joint in the 3D viewport (or pick from the dropdown) to rotate with `TransformControls` or X/Y/Z degree sliders.
- **Visual Overlays:** Silhouette Mode (flat black on pure white), glowing Line of Action curve, Balance & Support polygon (green = balanced, red = off-balance), Skeleton View, and Ground Grid.
- **Silhouette Readability Analyzer:** Renders the live pose offscreen to compute bounding-box fill percentage and actionable posing hints.
- **Camera & Persistence:** `OrbitControls` + `Front` / `Side` / `3/4` view presets, `Save pose` / `Load pose` (`localStorage`), `Screenshot PNG`, and `Export pose JSON`.
