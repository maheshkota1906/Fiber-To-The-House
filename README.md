# FTTH – Fiber To The Home

A browser-based Three.js walkthrough using the same first-person exploration architecture as the Optical Transmission project.

## Room selection

The landing page opens a room-selection screen with three FTTH environments:

- **Central Office** — `Assets/CentralOffice.glb`
- **Outdoor Network** — `Assets/Environment.glb`
- **Customer Premises** — `Assets/House.glb`

Only CentralOffice.glb is currently present in the repository. Add the other two files when they are ready.

## Walkthrough controls

- **W / A / S / D** or arrow keys — walk
- **Shift** — run
- **Mouse** — look around (click the scene to use pointer lock; drag-to-look is also supported by the reference controls)
- **Click** — inspect a selectable component
- **Reset View** — return to the room's calculated spawn point
- **Escape** — release pointer lock / close the active inspection state

The Central Office GLB is the same server-room GLB used by the Optical Transmission project. Its first-person spawn uses the reference project's interior floor-probing routine, rather than placing the camera at the model's bounding-box centre.

## Asset paths

Keep these exact paths and capitalization:

```text
Assets/
├── CentralOffice.glb
├── Environment.glb
└── House.glb
```

The room selector loads each asset from jsDelivr, then GitHub Raw, and finally the deployed project path. If an asset is missing, its room will show a load error and remain available for retry.

## Run locally

From the project root:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Deployment

This is a static project. Deploy the repository root on Vercel with no build command.
