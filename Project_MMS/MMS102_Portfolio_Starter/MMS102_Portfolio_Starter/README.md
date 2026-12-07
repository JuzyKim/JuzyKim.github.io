# MMS102 Final Project — Multimedia Portfolio Website

**Project owner:** Zhuldyz Tashbolat  
**Status:** Technical starter package — NOT ready for final submission until all real media, project descriptions, contributor credits and GitHub evidence are added and tested.

## Project structure

- `index.html` — portfolio introduction and interactive Canvas 2D composition.
- `image-editing.html` — image editing gallery with full-screen viewing.
- `video-editing.html` — video editing projects with native playback controls.
- `audio-editing.html` — audio tracks with native playback controls.
- `3d-graphics.html` — interactive 3D model viewer with orbit and zoom controls.
- `animation.html` — optional animation projects.
- `branding.html` — additional branding projects.
- `contributions.html` — creator and team-contribution information.
- `assets/css/styles.css` — shared visual system and responsive styles.
- `assets/js/` — navigation, media loading/lightbox and Canvas 2D interaction.
- `assets/images/`, `assets/videos/`, `assets/audio/`, `assets/models/` — place the actual project media in these folders.

## Run locally

Use a local web server so the browser can check whether media files exist and load the GLB model correctly.

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in a browser.

## Media files to add

Replace the placeholders with the actual works you created. Keep the relative paths below, or update the matching `data-*` paths in the HTML.

### Image Editing
- `assets/images/image-01.jpg`
- `assets/images/image-02.jpg`
- `assets/images/image-03.jpg`

### Branding
- `assets/images/branding-01.jpg` through `branding-08.jpg`

### Video Editing
- `assets/videos/video-01.mp4`
- `assets/videos/video-02.mp4`
- `assets/videos/video-03.mp4`

### Audio Editing
- `assets/audio/audio-01.mp3`
- `assets/audio/audio-02.mp3`
- `assets/audio/audio-03.mp3`

### 3D Graphics
- Export your own model as `assets/models/portfolio-model.glb`.
- Include the materials and textures in the GLB, or keep referenced textures in the correct relative paths.
- The viewer uses Google's `<model-viewer>` web component from its CDN and supports orbit rotation and zoom.

### Animation (optional)
- `assets/videos/animation-01.mp4`
- `assets/videos/animation-02.mp4`

## Required project descriptions

For EVERY work, complete all five fields in its project card:
1. Title.
2. Concept or purpose.
3. Tools and techniques.
4. Specific work performed (what you created, edited or improved).
5. Author and contributors, including each person's responsibility where relevant.

Do not leave generic placeholder text in the submitted version. Do not claim tools, techniques or contributions that were not actually used/performed.

## Libraries, fonts and source credits

- HTML, CSS and JavaScript are authored for this project.
- Google Fonts: Anton and Space Mono, loaded from Google Fonts.
- Google `<model-viewer>` web component, loaded from Google's CDN on `3d-graphics.html`.
- Add credits and licences for any third-party images, video, audio, 3D models, textures, fonts or code used. Do not use media without permission.

## Canvas 2D feature

The homepage includes an interactive animated composition rendered with the Canvas 2D API (`getContext('2d')`). Pointer/touch movement influences the composition; clicking adds a ripple; the controls regenerate and pause motion. The feature respects `prefers-reduced-motion` by starting paused.

## Accessibility and responsive behaviour

- Responsive layouts for desktop and mobile.
- Native video and audio controls; media does not autoplay.
- Full-screen image dialog with close control and Escape support.
- Visible keyboard focus styles and reduced-motion support.
- Add meaningful alt text to every project image before submission.

## Git and GitHub checklist

The assignment requires a public GitHub repository with the full development history. This cannot be recreated honestly after the fact by inventing old commits. If Git was not used from the beginning, keep the real history you have and ask your instructor how to document the situation.

Example workflow for ongoing changes:

```bash
git init
git add .
git commit -m "Create multi-page portfolio structure"
git remote add origin YOUR_REPOSITORY_URL
git branch -M main
git push -u origin main
```

Continue with focused commits for real changes (for example, `Add image gallery with fullscreen viewing`, `Implement audio playback controls`, `Add GLB model viewer`, `Document team contributions`). Use Git LFS for large media when needed. The repository must be public and the submitted commit hash must match the final archive.

## Before submission

- [ ] Replace every placeholder with actual work and media files.
- [ ] Confirm all four required sections: Image Editing, Video Editing, Audio Editing, 3D Graphics.
- [ ] Confirm the 3D viewer loads the student's own model and allows orbit/zoom.
- [ ] Complete title, concept, tools/techniques, work performed and authorship for every project.
- [ ] Confirm navigation between separate HTML pages.
- [ ] Test image full-screen, video controls, audio controls and Canvas 2D feature.
- [ ] Test on desktop, tablet and mobile; check for overflow and broken assets.
- [ ] Complete `contributions.html` and the contribution report if this is a group project.
- [ ] Keep README, dependencies, source credits and launch instructions accurate.
- [ ] Verify the public GitHub repository, full commit history, Git LFS assets and final commit hash.
- [ ] Zip the complete project folder only after testing the extracted copy.
