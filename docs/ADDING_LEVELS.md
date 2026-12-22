# Adding Custom Levels & Updating Dart

**Dart** is organized so that **both** the HTML5 Web Edition and the macOS `Dart.app` share a single source folder (`web/`). Any change you make in `web/` updates both editions once you run the build script.

---

## 1. Adding Handcrafted Custom Levels

Procedural levels are generated automatically for every stage and level number (infinite on Master!). If you want to override any specific level with your own handcrafted design:

1. Open **`web/js/custom-levels.js`**.
2. Add an entry keyed by `"<stageId>:<levelNumber>"` (stage IDs: `beginner`, `easy`, `intermediate`, `advanced`, `expert`, `master`):

```javascript
global.DartCustomLevels = {
  'beginner:1': {
    grid: 10,
    arrows: [
      // Each arrow lists its cells from TAIL to HEAD,
      // and `dir` matches the direction of the final step [dx, dy]:
      // Right: [1, 0], Left: [-1, 0], Down: [0, 1], Up: [0, -1]
      { dir: [1, 0], cells: [[0, 0], [1, 0], [2, 0]] },
      // ...fill all cells of the square grid...
    ]
  }
};
```

3. **Automatic Safety Check:** Every custom level is automatically tested by Dart's built-in solvability verifier before being shown. If a custom level contains an impossible deadlock or overlap, Dart safely falls back to its procedural verified puzzle so a player can never get stuck.

---

## 2. Adjusting Difficulty Stages, Hearts, or Colours

Open **`web/js/config.js`** to customize:

- **`STAGES`**: Change grid sizes (`grid`), starting hearts (`hearts`), arrow lengths (`minLen`, `maxLen`), or bend complexity (`maxBends`, `bendChance`).
- **`LEVELS_PER_STAGE`**: Change how many levels must be won before automatic stage promotion (default: `10`).
- **`THEMES.light` / `THEMES.dark`**: Customize any background, dot, or 3D arrow colour (`main`, `side`, and Dark Mode `glow`).

---

## 3. Testing & Rebuilding Both Editions

After making any edits:

1. Run the automated verification suite to verify 100% solvability, full-square coverage, and offline purity:
   ```bash
   node scripts/test-engine.js
   ```
2. Rebuild both **`dist/Dart-HTML5/`** and **`dist/Dart.app`**:
   ```bash
   ./scripts/build-macos.sh
   ```
