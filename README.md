# FrameSnap — Screenshot, Privacy Blur & Beautifier Studio

> Capture the visible page into a non-destructive offline canvas studio—pixelate private info, crop, draw arrows/boxes/text/steps, toggle gradient backdrops, and export PNG.

**Manifest V3 (`v1.0.0`)** · Local-First · Zero Login · Zero Tracking

![FrameSnap Preview](docs/preview.png)

## What It Can Do (Screenshots)

| 1. Capture Studio | 2. Redact, Highlight & Callouts |
| :---: | :---: |
| ![1. Capture Studio](docs/01-overview.png)<br>_Loads captured viewport or region directly onto an editable canvas._ | ![2. Redact, Highlight & Callouts](docs/02-action.png)<br>_Draw rectangles, blur boxes, arrows, and numbered step callouts._ |

| 3. Gradient Beautify Frame | 4. Reset & Export PNG |
| :---: | :---: |
| ![3. Gradient Beautify Frame](docs/03-controls.png)<br>_One-click rounded gradient framing ready for docs and release notes._ | ![4. Reset & Export PNG](docs/04-result.png)<br>_Reset annotations cleanly or copy/download crisp PNG files._ |

## Overview
Capture screenshots, irreversibly pixelate sensitive info, add numbered steps, beautify, and copy PNG. Built using `Background Service Worker` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- 1-click Visible Viewport capture with zero uploads or watermarks (shows clear error badge/banner on restricted `chrome://` or Web Store tabs)
- Irreversible Privacy Pixelate/Blur tool with bounds clamping and block-averaged RGB pixels
- Crop, Arrow, Highlight Box, Text Label, and Numbered Step Badge (`1, 2, 3`) tools with color picker
- 100% Non-Destructive Beautify Backdrop toggle (Aurora, Sunset, Midnight gradients) — preserves all annotations, crops, and Undo history
- Full Undo & Reset (restores original image and clears Beautify backdrop) + 1-click Copy PNG / Save PNG

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Undo`
- `Reset`

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `activeTab, storage, clipboardWrite`

- **`activeTab`**: Grants temporary access to the currently active tab solely upon explicit toolbar or shortcut invocation.
- **`storage`**: Persists user preferences, rules, and local data inside `chrome.storage` without external servers.
- **`clipboardWrite`**: Copies formatted text, citations, markdown, or images cleanly to the system clipboard.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/framesnap.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `framesnap` folder.

## Project Structure
```text
framesnap/
.gitignore
LICENSE.md
PRIVACY.md
README.md
background.js
manifest.json
docs/
  preview.png
  01-overview.png
  02-action.png
  03-controls.png
  04-result.png
editor/
  editor.html
  editor.js
icons/
  icon128.png
  icon16.png
  icon48.png
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
