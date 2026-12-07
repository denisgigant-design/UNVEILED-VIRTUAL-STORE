# UNVEILED Virtual Store
Serve this directory using any static HTTP server, or deploy it at the root of a GitHub Pages site. For a local preview run `python3 -m http.server 8000` and open http://localhost:8000. Three.js r169 and the GLTF loader are bundled under vendor.

Collection 001 includes ten independent binary glTF garments with embedded front/back studio colour, tangent-space textile normals, roughness, sheen, two fabric morph targets and a short settle animation. The geometry is reconstructed from paired AI-generated product photographs. Side profiles and hidden folds are inferred. Independent front and back photographs are in photos. The site drives the baked morph targets with damped springs in response to rail movement and garment rotation.

Use the bottom navigation for the two walls. Drag or use the arrow buttons to move along a rail. Select a piece to rotate or tilt it, switch between the studio photographs, choose a size and add it to the persistent demo bag. The checkout does not collect payment.

## Limestone showroom revision
- Vendored Three.js; serve the directory through any static HTTP host.
- Scroll or use arrows to move one garment at a time across both racks.
- Select a garment to lift it forward. Genesis and Light use transparent photo meshes with animated morph targets, not full volumetric rotation; front/back stills remain selectable.
- Other garments retain GLBs with reduced depth and existing morph targets. The GLBs are approximations, not photogrammetry.
- Bag opens after adding a sized garment. Checkout remains a demo.
- Browser visual validation was restricted in the build environment.
