# DART — Modern 3D Arrow Puzzle

A standalone, 100% offline 3D arrow-clearing puzzle game delivered in two independent formats powered by the same core engine:

1. **Standalone macOS Application (`Dart.app`)** — Native Apple Silicon Swift/AppKit wrapper with custom Retina app icon, native macOS menu bar & shortcuts, and local save storage.
2. **Offline HTML5 Edition (`Dart-HTML5`)** — Self-contained web edition playable directly in any modern browser with zero internet connection required.

## Downloads
Download the ready-to-play **macOS `Dart.app`** or **HTML5** package from the [Releases](https://github.com/avdezign/dart-game/releases) page, or play straight from source by opening [`web/index.html`](web/index.html) in any browser.

## Highlights
- **Tactile 3D Open Chevron Arrows:** Solid bevelled glass/plastic appearance with soft shadows and glossy upper-edge highlights on a perfectly square Soft Small dot grid.
- **Classic Gallery Light Mode & Cyber Neon Dark Mode:** Rich dark colours on porcelain white (default) or luminous futuristic arrows on obsidian black, saved automatically.
- **100% Full-Square Verified Solvable Puzzles:** Every board from **Beginner (10×10)** up through **Master (35×35)** is completely filled with zero empty spaces and mathematically verified solvable before play.
- **Progressive Stages & Promotion:** All 6 difficulty stages unlocked from the start (10×10, 15×15, 20×20, 25×25, 30×30, 35×35) with automatic promotion after winning 10 levels in a stage.
- **Full-Travel Bump & Bounce:** Blocked arrows glide all the way to the blocking obstacle before bumping and rebounding.
- **Complete Features:** Scaling hearts (5/5/4/4/3/3), live Session Arrows Cleared score, always-available Return to Menu button, Undo, Hints, Restart, Zoom & Pan, Level Select, Lifetime Statistics, and offline synthesized sound effects.

## Building & Testing Locally
```bash
# Run automated puzzle solvability, coverage & offline tests
node scripts/test-engine.js

# Build dist/Dart-HTML5/ and native dist/Dart.app
./scripts/build-macos.sh
```

## Documentation
- [Installation Instructions](docs/INSTALLATION.md)
- [User Guide](docs/USER_GUIDE.md)
- [Adding Levels & Updating the Game](docs/ADDING_LEVELS.md)
