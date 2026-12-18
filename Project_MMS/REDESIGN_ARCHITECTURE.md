# Portfolio Redesign — Technical Architecture

**Status:** Stage 2 — architecture and technical preparation  
**Working branch:** `portfolio-redesign`  
**Project directory:** `Project_MMS/MMS102_Portfolio_Redesign/`  
**Baseline source:** `Project_MMS/MMS102_Portfolio_Final/MMS102_Portfolio_Final/`  
**Baseline commit:** `bd8213742375b4af75bb0818d42fc39fd75c7847`

## 1. Safety and version-control rules

- The original `MMS102_Portfolio_Final/MMS102_Portfolio_Final` directory is the protected reference and must not be edited during the redesign.
- All redesign work happens only inside `MMS102_Portfolio_Redesign` and on branch `portfolio-redesign`.
- Do not merge the redesign branch into `main` or change the existing published URL until the new version has passed the acceptance checks and the user explicitly approves publication.
- Preserve the existing flower cursor SVG. Enhancements may change its movement, easing, trail, or hover response, but must not redraw or replace the SVG artwork.
- Keep the agreed palette: burgundy `#460007`, cherry `#640011`, cream `#f5f3ce`, yellow `#f5d84e`, olive `#5b5e28`. Do not introduce unrelated colors without approval.
- Preserve existing page content, actual project assets, and working interactions. Replace placeholders only when verified source content is available.
- Make small, reviewable commits. Do not claim browser visual testing unless it was actually performed.

## 2. Current application baseline

The site is a static multi-page HTML/CSS/JavaScript project with no package manager or build step currently in use.

### Pages
- `index.html` — Home, the current short About introduction, and the current Canvas Emotion in Bloom garden.
- `image-editing.html` — image gallery and lightbox.
- `video-editing.html` — native video players.
- `audio-editing.html` — native audio players.
- `3d-graphics.html` — `model-viewer`-based GLB model viewer.
- `branding.html` — additional branding project gallery.
- `contributions.html` — contribution report page.

### Existing JavaScript
| File | Current responsibility | Redesign treatment |
|---|---|---|
| `assets/js/site.js` | Menu, reveal-on-scroll, page transition overlay, custom flower cursor | Retain and extend carefully; no duplicate event listeners |
| `assets/js/canvas-art.js` | Canvas 2D flower garden | Keep as stable fallback until the new garden is fully tested |
| `assets/js/gallery.js` | Image lightbox and gallery controls | Retain |
| `assets/js/viewer.js` | Existing 3D model viewer controls | Retain until a replacement scene is approved |

### Existing assets
- `assets/images/flower-cursor.svg` — protected cursor artwork.
- `assets/images/flower.svg`, `cross.png`, current portfolio images and video poster.
- `assets/models/portfolio-model.glb` and `plinth-texture.png`.
- Audio and video folders currently contain instructions/placeholders rather than confirmed finished media.

### Important current limitations found during source audit
- The Emotion in Bloom flower collection is currently held only in JavaScript memory; a refresh clears it.
- The current Canvas artwork uses extra shades outside the agreed five-color palette.
- Image/video/audio and branding pages include some incomplete content or references to assets that are not present in the assets folder.
- The About content is currently a section inside `index.html`, not a separate page.
- The current 3D page uses the external `model-viewer` component and a demo GLB; it is not yet the shared Three.js scene system described in the approved specification.
- The CSS contains appended override blocks. New rules should be scoped and added deliberately, not followed by a broad stylesheet rewrite.

## 3. Target architecture

Keep the current static HTML page model initially. Build a shared visual runtime that each page can opt into progressively. This avoids a risky full SPA conversion and preserves direct links, reloads, GitHub Pages hosting, and the current page structure.

### Proposed JavaScript layout

```text
assets/js/
  site.js                       # existing menu, page navigation and cursor
  canvas-art.js                 # existing 2D garden fallback
  gallery.js                    # existing image gallery
  viewer.js                     # existing model-viewer controls
  portfolio/
    core/
      scene-runtime.js          # renderer lifecycle, resize, render loop
      scene-registry.js         # register and activate page scenes
      transition-manager.js     # cross-page transition intent and overlay
      interaction-manager.js    # pointer, keyboard and touch input
      asset-loader.js           # loading progress and graceful failures
    state/
      app-state.js              # shared site state
      persistence.js            # versioned localStorage/sessionStorage
    systems/
      cursor-system.js          # enhancement layer; preserves cursor SVG
      sound-system.js           # opt-in audio, sound state and cues
      particle-system.js        # shared particles
      performance-system.js     # quality tiers and reduced-motion handling
    scenes/
      loading-scene.js
      home-scene.js
      about-scene.js
      bloom-scene.js
      portfolio-scene.js
      contact-scene.js
```

This is a target layout. Create a module only when the relevant stage is ready; avoid empty modules or code that is not connected to a real page.

## 4. Runtime principles

Reference links: [Three.js installation guide](https://threejs.org/manual/pages/installation.html) · [Three.js npm releases](https://www.npmjs.com/package/three?activeTab=versions)

### Progressive enhancement
1. HTML content and navigation remain usable without WebGL.
2. Existing CSS and JavaScript behaviours continue to work while the new runtime is introduced.
3. Three.js scenes mount only in a declared scene container on pages that use them.
4. If WebGL, a model, or a shader fails, show a stable fallback rather than a blank page or frozen navigation.
5. A scene must clean up animation frames, event listeners, observers, geometries, materials, textures, and renderer resources when it is removed.

### Three.js integration
- Pin Three.js to **0.187.0** for the first implementation. The npm package version history identifies it as the current latest release in the 16 December 2026 audit; verify again before any future upgrade.
- Load it through an import map from jsDelivr: `https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js`. The official Three.js installation guide documents import maps/CDN use for static sites and warns to load the core and addons from the same version and CDN.
- Keep the project static-host friendly; no bundler is required for the current small module system. Reconsider npm + Vite only if the dependency graph grows enough to justify a build step.
- Avoid duplicate renderers and duplicated Three.js copies across modules.
- Use a common renderer/runtime and page-specific scene modules.
- Keep shader code isolated by effect and provide a non-shader fallback.
- Reuse existing image/model assets where appropriate and confirm licenses/ownership before adding external media.

### Page transitions
- Keep direct navigation between individual HTML pages.
- The outgoing page writes a short-lived transition descriptor to `sessionStorage`, then runs the existing overlay/transition.
- The destination reads and clears that descriptor and runs the matching entrance animation.
- Transition descriptors must be optional: direct URL visits, refreshes, browser back/forward and reduced-motion mode must work.
- Navigation must never be locked behind a long animation.

### Shared state and persistence
- Use a small, documented state layer rather than creating a large framework.
- Persist only necessary user preferences and garden content.
- Version storage keys and validate stored data before use.
- Suggested keys: `portfolio:garden:v1`, `portfolio:sound:v1`, `portfolio:preferences:v1`.
- Store garden flower type, normalized position, size, rotation and any user-adjustable properties; do not store transient particles or animation frame values.
- Handle corrupt or unavailable storage gracefully and preserve the ability to reset/export.

### Sound
- Sound is off by default.
- Start audio only after an explicit user gesture.
- Save the sound preference and preserve it across pages.
- Keep original or licensed audio only; never block core navigation on audio loading.

### Accessibility and input
- Support keyboard navigation and visible focus.
- Respect `prefers-reduced-motion`.
- Provide touch alternatives for mouse-only interactions.
- Request device-orientation permission only from an explicit user action where required; provide a fallback when permission is denied.

## 5. CSS organization

- Preserve the existing design tokens and current stylesheet until the new structure is tested.
- Add scoped scene classes, for example `.scene-home`, `.scene-about`, `.scene-bloom`, rather than global selectors with unintended effects.
- Keep responsive rules adjacent to the component or in a clearly labelled section.
- Maintain contrast and readable project descriptions while allowing expressive overlap in decorative layers.
- Do not change the flower cursor's SVG artwork or the five approved palette values.

## 6. Implementation sequence

1. Complete source and asset audit; keep this document updated.
2. Add shared runtime and error-safe WebGL lifecycle.
3. Create one polished reference scene (Loading + Home) to validate renderer, lighting, materials, camera and input.
4. Apply the shared scene system to About, Emotion in Bloom, Portfolio and Contact progressively.
5. Keep the existing Canvas garden available until the 3D garden has matched or exceeded its working features and passed persistence testing.
6. Add sound, page-transition handoff and mobile input in controlled steps.
7. Run functional, responsive, performance and accessibility checks before proposing publication.

The approved requirement to develop pages progressively and in parallel is implemented as a shared runtime plus page-by-page scene modules. The first fully finished scene is the quality reference, not a reason to postpone the other page structures.

## 7. Verification checklist

- [ ] Original project directory has no redesign edits.
- [ ] Redesign branch contains all work.
- [ ] Every page loads directly by URL and after refresh.
- [ ] Existing menu, gallery, native media and 3D viewer still function.
- [ ] Flower cursor SVG hash remains unchanged.
- [ ] No unapproved palette colors are introduced in redesigned visual elements.
- [ ] WebGL failure does not break text, links or navigation.
- [ ] Reduced-motion and keyboard access work.
- [ ] Garden persistence survives reload and malformed storage.
- [ ] No console errors, broken paths or blocked navigation.
- [ ] Desktop and mobile layouts are checked in real browsers.

---
Architecture baseline recorded after the initial repository audit. Update this document only when an architecture decision changes.
