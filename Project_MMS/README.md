# Zhuldyz Tashbolat — MMS102 Multimedia Portfolio

**Individual Project — Zhuldyz Tashbolat**

A multi-page personal multimedia portfolio built with HTML, CSS and JavaScript. The three base colours are cherry (`#640011`), olive (`#5b5e28`) and pale yellow (`#f5f3ce`). Pale yellow text is used on cherry or olive surfaces, and cherry text on pale yellow. The 3D lighting produces natural variations of the palette. Project images and videos keep their own colours.

## Project structure

- `index.html`: introduction and interactive Canvas 2D garden
- `about.html`, `contact.html`, `portfolio.html`: author, contacts and work index
- `image-editing.html`: image works with before/after comparison and full-window viewing
- `video-editing.html`: seven videos with playback controls
- `audio-editing.html`: three labelled audio tracks
- `3d-graphics.html`: Samal Essence, La Famiglia and Adeni (film and interactive 3D) and the willow
- `branding.html`: additional identity projects
- `emotion-in-bloom.html`: 3D garden
- `assets/`: styles, scripts, images, videos, audio and models

## Run locally

Use a local web server so the 3D model and media files load consistently. From this folder run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in a browser. Stop the server with `Ctrl+C`.

## Background music

[Under the Willow](assets/audio/under-the-willow.mp3) is an original 80-second instrumental loop made for this site with AI assistance. Its synthesized keys, sustained chords, leaf sounds and bird calls were rendered in Python with NumPy and SciPy, then encoded as a stereo MP3 with FFmpeg. It is separate from the student projects on the Audio Editing page. The file is stored directly in Git and does not require Git LFS.

Use the Sound button on any page or click the Home tree to start the music. The switch and playback position are saved in the current tab. If a browser requires another gesture after navigation, press Resume. Playback pauses when the tab is hidden or a project starts playing. The 3D garden has its own Sound FX switch.

### Mouse fluid blur

Zhuldyz Tashbolat created the original mouse-fluid-blur demo. In the portfolio, `willow-light.js` measures pointer travel and runs the flow in fixed 15 ms steps. On Home, `crystal-lens.js` applies her WebGL 2 velocity field, 15-sample grainy blur and highlight to the live willow and 260 drifting particles. `crystal-backdrop.js` adapts the same flow to HTML with a Canvas 2D displacement map and SVG backdrop filter. The trail fades at rest and switches off for reduced motion. The gallery dialog and media controls stay clear.

## Accessibility

Separate pages with shared navigation, keyboard controls for the 3D models, user-controlled video and audio, and `prefers-reduced-motion` support.

## Dependencies and credits

- Three.js 0.187.0 and its loaders (jsDelivr)
- Space Mono (Google Fonts)
- Chicago field recording by [vartian](https://freesound.org/people/vartian/sounds/372084/), CC0
