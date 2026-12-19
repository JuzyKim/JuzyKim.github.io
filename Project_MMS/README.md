# Zhuldyz Tashbolat — MMS102 Multimedia Portfolio

A multi-page personal multimedia portfolio built with HTML, CSS and JavaScript. The three base colours are cherry (`#640011`), olive (`#5b5e28`) and pale yellow (`#f5f3ce`). Pale yellow text is used on cherry or olive surfaces, and cherry text on pale yellow. The 3D lighting produces natural variations of the palette. Project images and videos keep their own colours.

## Project structure

- `index.html` — home page, short introduction, navigation and interactive Canvas 2D artwork
- `image-editing.html` — image gallery with full-window viewing
- `video-editing.html` — native video players with playback and fullscreen controls
- `audio-editing.html` — labelled audio tracks with playback controls
- `3d-graphics.html` — interactive 3D model viewer with orbit and zoom controls
- `branding.html` — optional additional portfolio section
- `contributions.html` and `CONTRIBUTION_REPORT.md` — contribution report template
- `assets/css/styles.css` — shared visual design and responsive layout
- `assets/js/` — navigation, gallery, Canvas 2D and 3D viewer controls
- `assets/images/`, `assets/videos/`, `assets/audio/`, `assets/models/` — media assets

## Run locally

Use a local web server so the 3D model and media files load consistently. From this folder run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in a browser. Stop the server with `Ctrl+C`.

## Background music

[Under the Willow](assets/audio/under-the-willow.mp3) is an original 80-second instrumental loop made for this site with AI assistance. Its synthesized keys, sustained chords, leaf sounds and bird calls were rendered in Python with NumPy and SciPy, then encoded as a stereo MP3 with FFmpeg. It is separate from the student projects on the Audio Editing page. The file is stored directly in Git and does not require Git LFS.

Use the Sound button on any page or click the Home tree to start the music. The switch and playback position are saved in the current tab. If a browser requires another gesture after navigation, press Resume. Playback pauses when the tab is hidden or a project starts playing. The 3D garden has its own Sound FX switch.

## Add your portfolio media

The image, video and audio cards are prepared as placeholders. Add your own files using these names, or update the relative paths in the relevant HTML page.

### Image Editing

Place these files in `assets/images/`:

- `image-01.jpg`
- `image-02.jpg`
- `image-03.jpg`

Each image opens in a full-window gallery. The displayed image uses `object-fit: contain` in the dialog so the original aspect ratio is preserved. Update the `alt` text for each image.

### Video Editing

Place these files in `assets/videos/`:

- `video-01.mp4`
- `video-02.mp4`
- `video-03.mp4`

The page uses native HTML video controls. The visitor controls playback; the browser's native controls provide fullscreen where supported. No video starts automatically.

### Audio Editing

Place these files in `assets/audio/`:

- `audio-01.mp3`
- `audio-02.mp3`
- `audio-03.mp3`

Update the track names and metadata in `audio-editing.html`. Audio does not autoplay.

### 3D Graphics

The viewer currently loads `assets/models/portfolio-model.glb`, a small demo flower model included only to verify the interactive viewer. It supports orbit/rotation, zoom, auto-rotate toggle and camera reset. The demo uses PBR materials and an embedded plinth texture; the viewer can also display materials and textures embedded in your own glTF/GLB export. **Replace the demo model with your own 3D project before submission**, then update its alt text, title, concept, tools, techniques and author information in `3d-graphics.html`.

Export your model as `.glb` and keep the filename `portfolio-model.glb`, or change the `src` attribute on the `<model-viewer>` element.

### Optional Branding section

Add `branding-01.jpg` through `branding-08.jpg` to `assets/images/` and complete the project descriptions. This page is additional; the four required MMS102 sections are Image Editing, Video Editing, Audio Editing and 3D Graphics.

## Project descriptions — required for every work

For each portfolio work, complete all of the following fields:

1. Title
2. Concept / purpose
3. Tools and techniques
4. Work performed (what you personally did)
5. Author / contributors

Do not leave the instructional placeholder text in the final submission. Use accurate details only.

## Canvas 2D and interface animation

The home page includes a functional Canvas 2D composition (`assets/js/canvas-art.js`). Visitors can move the pointer, tap to add a flower, regenerate the composition and pause/resume motion. The menu, cards, buttons and reveal transitions use CSS/JavaScript animation. Reduced-motion preferences are respected.

### Mouse fluid blur

Zhuldyz Tashbolat created the original mouse-fluid-blur demo. In the portfolio, `willow-light.js` measures pointer travel and runs the flow in fixed 15 ms steps. On Home, `crystal-lens.js` applies her WebGL 2 velocity field, 15-sample grainy blur and highlight to the live willow and 260 drifting particles. `crystal-backdrop.js` adapts the same flow to HTML with a Canvas 2D displacement map and SVG backdrop filter. The trail fades at rest and switches off for reduced motion. The gallery dialog and media controls stay clear.

## Accessibility and responsive behaviour

- Separate pages for each main section, with a shared menu and a clear link back to the home page
- Current page is identified in the menu using `aria-current="page"`
- Keyboard focus styles and Escape-to-close menu/gallery
- Meaningful alt text placeholders that must be updated for real images
- Native video/audio controls and user-controlled playback
- Responsive grids for desktop, tablet and mobile
- `prefers-reduced-motion` support

## External dependencies and credits

- Google Fonts: Anton and Space Mono (loaded from Google Fonts; fallback fonts are provided)
- Three.js 0.187.0 and its loaders, served by jsDelivr for the live 3D scenes
- Google `<model-viewer>` 4.0.0 (loaded from Google's CDN on the 3D page)
- Decorative cross motif retained from the original portfolio HTML supplied for this project
- The demo GLB model is generated as a technical viewer test asset and is not a substitute for the student's own 3D portfolio work

The Canvas artwork and site scripts are local and do not require a JavaScript framework.

## Contribution report

Complete `CONTRIBUTION_REPORT.md` and the table on `contributions.html`. If this is an individual project, remove the unused teammate row. If it is a group project, include every student and accurately describe their individual tasks. Do not claim work that was not completed by that student.

## Git / GitHub submission checklist

GitHub version control is a required part of the project. Create one repository for the site and push the source files (not only a ZIP). Make meaningful commits as you work; do not fabricate or backdate commits.

Example setup (run in this project folder):

```bash
git init
git config user.name "Zhuldyz Tashbolat"
git config user.email "YOUR_GITHUB_EMAIL"
git add index.html image-editing.html video-editing.html audio-editing.html 3d-graphics.html branding.html contributions.html assets README.md CONTRIBUTION_REPORT.md
git commit -m "Create portfolio structure and homepage"
git branch -M main
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```

Continue committing meaningful changes with focused messages. Use Git LFS for large media if needed. Keep the full commit history and submit the final commit hash as requested by the instructor.

## Before submission

- [ ] Replace the demo 3D flower with your own 3D project model
- [ ] Add your real images, videos and audio files
- [ ] Replace every project placeholder with the required five details
- [ ] Update all image alt text
- [ ] Complete the contribution report accurately
- [ ] Test every page and every media control
- [ ] Test desktop, tablet and mobile layouts
- [ ] Test keyboard navigation and reduced-motion behaviour
- [ ] Push the project to GitHub with a genuine commit history
- [ ] Submit the repository URL and final commit hash

**This package is a developed website foundation, not a final media-complete submission until the checklist above is completed.**
