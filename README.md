# FTTH – Fiber To The Home

A Three.js WebGL starter project for an interactive FTTH network walkthrough.

## Included
- Dark FTTH project welcome screen
- Three separate GLB asset slots
- First-person WASD movement and mouse look
- Click-to-select mesh interaction and emissive highlight
- Selected-object information panel and camera focus
- Reset camera, help panel, loading progress and responsive layout
- Local GLB upload button for testing before committing assets

## Add your GLB files
Place your optimized GLB files in `Assets/` using these exact names:

1. `Environment.glb`
2. `CentralOffice.glb`
3. `House.glb`

If you prefer different filenames, update the `file` values in `ASSETS` near the top of `app.js`, and the matching paths in `walkthrough.json`.

The Load GLB button also allows you to load files manually from your computer. The app tries to classify uploaded filenames containing `central`, `office`, `olt`, `house`, `home`, or `residential`; other files are treated as the Environment.

## Run locally
Because browsers restrict local GLB fetches, use a local web server. For example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## GitHub / Vercel
Upload the folder contents to your GitHub repository. For Vercel, use the project root as the deployment root and no build command is required for this static starter.

## Important next integration step
This is the initial FTTH shell. It is ready for your three GLB assets, but object-specific labels, procedures, hotspots, and network flow animations need to be mapped to the actual mesh names after the models are added.
