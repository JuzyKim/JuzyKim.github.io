# Asset and Content Audit

**Branch:** `portfolio-redesign`  
**Audit date:** 2026-12-16  
**Scope:** static references in the copied redesign project; no original files changed.

## 1. Existing local assets

| Location | Found | Notes |
|---|---|---|
| `assets/images/cross.png` | Yes | Existing decorative cross motif |
| `assets/images/flower-cursor.svg` | Yes | Protected cursor artwork; keep exact file |
| `assets/images/flower.svg` | Yes | Existing decorative flower |
| `assets/images/image-01.png` | Yes | Existing gallery image |
| `assets/images/image-02.png` | Yes | Existing gallery image |
| `assets/images/image-03.png` | Yes | Existing gallery image |
| `assets/images/video-poster.svg` | Yes | Video placeholder/poster artwork |
| `assets/models/portfolio-model.glb` | Yes | Demo flower model, not a final student project |
| `assets/models/plinth-texture.png` | Yes | Texture used by the demo model |
| `assets/audio/` | Folder only | Contains an instruction file; no confirmed audio tracks |
| `assets/videos/` | Folder only | Contains an instruction file; no confirmed video clips |

## 2. Referenced but missing media

The following local URLs are referenced by HTML but do not exist in the copied assets inventory at the time of this audit:

### Audio
- `assets/audio/audio-01.mp3`
- `assets/audio/audio-02.mp3`
- `assets/audio/audio-03.mp3`

### Video
- `assets/videos/video-01.mp4`
- `assets/videos/video-02.mp4`
- `assets/videos/video-03.mp4`

### Branding gallery
- `assets/images/branding-01.jpg` through `assets/images/branding-08.jpg`

These must be supplied by the project owner or replaced with confirmed project assets. Do not create fake portfolio media or claim that placeholder assets are real work.

## 3. Current page and content map

| Page | Existing content | Follow-up |
|---|---|---|
| `index.html` | Hero, About text, Canvas garden, portfolio index, footer links | Evolve into the shared scene-based experience while preserving working content |
| `image-editing.html` | Three image cards and lightbox | Verify actual artwork titles, descriptions, tools, authorship and alt text |
| `video-editing.html` | Three native player cards | Add actual videos and verified case-study details |
| `audio-editing.html` | Three native audio track cards | Add actual audio and verified case-study details |
| `3d-graphics.html` | Demo GLB viewer and demo description | Replace demo with the owner's real 3D work only when supplied |
| `branding.html` | Eight named branding project cards | Verify media and descriptions; avoid placeholder images |
| `contributions.html` | Contribution report template | Fill only verified personal/team responsibilities |

## 4. Existing behaviours to preserve during migration

- Shared menu opens/closes, restores keyboard focus, handles Escape and traps focus while open.
- Reveal-on-scroll animation honours reduced-motion preference.
- Page links use an animated overlay transition.
- Custom cursor is a separate DOM element using the current flower SVG.
- Image gallery supports opening, closing and previous/next navigation.
- Video and audio elements use native controls and do not autoplay.
- 3D viewer supports orbit, zoom, auto-rotation and reset.
- Canvas garden adds a sequence of different flower types and supports Reset.

## 5. Known gaps to address in redesign

- Garden state is not persisted after refresh.
- Garden uses non-approved color shades in its current flower palette and stem/center rendering.
- The current design does not yet have the requested dedicated Loading experience.
- About is currently a section within Home rather than a fully distinct visual scene.
- Contact is currently a compact footer, not the requested full-screen final composition.
- There is no shared Three.js renderer/runtime for the page scenes.
- Sound controls and opt-in sound system are not implemented.
- Several project descriptions still contain generic placeholders or incomplete required fields.
- Some media URLs are missing as listed above.

## 6. Content validation rules

Every published project must contain:
1. Title
2. Concept or purpose
3. Tools and techniques
4. Work performed
5. Author and contributions

All project details and credits must be factual. If a detail is not confirmed, leave it marked for review rather than inventing it.
