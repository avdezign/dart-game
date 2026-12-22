# Installing Dart

**Dart** comes in two independent, 100% offline editions that share the exact same game engine, visuals, and features.

---

## Option 1: Standalone Macintosh Application (`Dart.app`)

1. Open the **`dist/`** folder inside your `Dart-Game` project folder.
2. Locate **`Dart.app`**.
3. Drag **`Dart.app`** into your Mac's **`Applications`** folder (or double-click it right where it is).
4. Double-click **Dart** to launch it independently — no web browser and no internet connection required!

### Where Your Progress Is Saved (macOS)
Your theme preference, sound setting, completed levels, personal bests, and lifetime statistics are saved automatically to:

```text
~/Library/Application Support/Dart/save.json
```

---

## Option 2: HTML5 Web Edition

1. Open the **`dist/Dart-HTML5/`** folder (or copy the entire `Dart-HTML5` folder anywhere on your computer or USB drive).
2. Double-click **`index.html`** to open it in Safari, Chrome, Firefox, or Edge.
3. Play immediately — **no internet connection or web server is needed**.

### Where Your Progress Is Saved (HTML5)
Progress and preferences are saved automatically in your browser's local storage (`localStorage`), so closing and reopening `index.html` in the same browser preserves your progress.

---

## Rebuilding Both Editions After Updates

If you edit any game files in `web/` (such as adding custom levels or tweaking colours), run this single command in Terminal from the `Dart-Game` folder to rebuild both `dist/Dart-HTML5/` and `dist/Dart.app`:

```bash
./scripts/build-macos.sh
```
