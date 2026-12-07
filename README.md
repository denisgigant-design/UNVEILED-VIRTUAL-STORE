# UNVEILED — Virtual Store / Collection 001

An original interactive showroom inspired by the supplied KALLE reference. This is a static, dependency-free demo, not a copy of KALLE's source.

## Run
Open `index.html` in a browser, or upload the four website files directly into the root of a GitHub Pages repository. No build step, external CDN, or server required. The separate single-file HTML version embeds the same code and styles.

## Controls
- Enter the showroom, then choose Outerwear or Essentials using the bottom navigation.
- Drag the rail or use its left/right buttons. Arrow keys move the rail; 1 and 2 change walls.
- Click a garment to inspect it. Drag the garment to rotate it; arrow keys rotate it too.
- Choose a size, set quantity, and add to bag. The demo bag persists locally where browser storage is available.
- Escape closes a product or drawer; INDEX opens the complete catalogue.
- The motion button and system reduced-motion preference disable automatic movement and transitions.

## Files
- `index.html` — interface and store structure
- `style.css` — responsive visual identity
- `catalogue.js` — ten demo products, colours, descriptions and EUR prices
- `store.js` — original procedural garment geometry, camera navigation, WebGL renderer, Canvas 2D software 3D renderer, and bag logic

The garments are stylised, procedurally modelled meshes, not scanned fabric or photorealistic GLB assets. The renderer is native WebGL (not Three.js); it uses a CPU projection renderer when WebGL is unavailable and a plain catalogue if neither graphics context is available. The included checkout is a demo placeholder and must be connected to an actual commerce service before taking payments. All catalogue details and prices are invented for the demo.

Desktop and mobile browser interactions were tested using the software renderer because WebGL context creation was unavailable in the test browser. Native WebGL rendering was not visually verified there.
