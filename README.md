# Misbaha — Tactile Tasbih App (Expo React Native)

A realistic, tactile digital Misbaha (Tasbih) built with Expo React Native, designed to capture the craftsmanship, weight, sound, and feel of hand-turned olive wood prayer beads.

## Features

- **Authentic Olive Wood Craftsmanship (plus 3 additional materials)**:
  - Each bead renders with unique procedural organic wood marbling, dark olive-wood knots, 3D spherical lighting, polished lacquer specular highlights, braided dark cord, carved flattened *fasilah* divider beads, a turned wooden *imamah* headpiece, and a shimmering multi-strand golden silk tassel.
  - Switch materials anytime between **Olive Wood** (default), **Honey Amber**, **Midnight Onyx**, and **Emerald Jade**.
- **99-Bead & 33-Bead Misbaha Modes**:
  - **99 Beads**: Continuous strand divided into three sections of 33 by smaller carved *fasilah* marker beads at positions 33 and 66.
  - **33 Beads × 3 Loops**: Compact strand that loops three times for Tasbih Fatimah.
- **Tasbih Fatimah & Dhikr Presets**:
  - Automatically guides post-prayer remembrance: **SubhanAllah (33)** → **Alhamdulillah (33)** → **Allahu Akbar (33 or 34)**, with the traditional closing Tahlil supplication on completion.
  - Includes **SubhanAllah wa bihamdihi (100)**, **Istighfar (100)**, **Salawat (100)**, and **Free Dhikr**.
- **Lively Tactile Physics, Sound & Haptics**:
  - Drag/pull or flick beads smoothly along the draped curved cord (with optional tap-to-pull and upward drag to undo).
  - Real-time spring compression recoil on the lower stack, contact light shimmer, and damped pendulum sway on the wooden *imamah* and golden silk tassel.
  - Synthesized acoustic wood & stone bead clack `.wav` variations (polyphonic round-robin so consecutive beads never sound repetitive), distinct marker double-knock at 33 & 66, and multi-tier native haptic pulses (`expo-haptics`).

## Running the App

```bash
npm install
npm start
```

- Scan the QR code with **Expo Go** on iOS or Android (recommended for the full haptic vibration & tactile experience).
- Or press `w` / run `npm run web` to preview in your browser.
- To regenerate the acoustic `.wav` bead click assets: `node scripts/generate-sounds.mjs`.
