portfolio-model.glb is a small neutral demo model included to test the interactive 3D viewer. Replace it with your own portfolio model before submission. Export as .glb and keep the filename, or update the model-viewer src in 3d-graphics.html.


Home page willow
----------------
Willow_01.FBX is the original upload. Willow_01.glb is a web export of the
willow_tree mesh from that file, converted from centimetres to metres with
Y up. It keeps the trunk, trunk2, stem and leaf_willow material groups and
leaf UVs. The source FBX references external Corona textures which are not
in this repository. The web version uses the portfolio palette instead.

The GLB uses KHR_draco_mesh_compression (14-bit positions). A viewer needs
a Draco decoder. Both the FBX and GLB are regular Git files and come with
a normal clone. No Git LFS download or build step is needed.

Willow_01-preview.webp is a transparent render of the same GLB used while
the interactive model loads, or when WebGL is unavailable. Home applies
a golden material palette and a simple tapered leaf opacity mask because
the referenced original texture images were not included.

Willow_01-scene.webp and Willow_01-scene-mobile.webp are renders of the
opening scene for desktop and mobile. They display during the 3D load
and when WebGL is not available. The Home camera responds to pointer
movement and approaches the willow as the page scrolls into the title.
