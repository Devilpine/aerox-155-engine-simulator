# Aerox 155 | Engine & CVT Lab — V9

An interactive educational engine and CVT simulator for a Yamaha Aerox 155 VVA (Gen 2 reference model).

## Open online

[Launch the simulator](https://devilpine.github.io/aerox-155-engine-simulator/) in a desktop or mobile browser.

## Run locally

Clone this repository and serve its root with any static HTTP server. No package installation, build step, API key or backend is required.

```bash
git clone https://github.com/Devilpine/aerox-155-engine-simulator.git
cd aerox-155-engine-simulator
python -m http.server 8000
```

Open http://localhost:8000 in a modern browser. Using an HTTP server rather than opening index.html directly is recommended so the tuning advisor's Web Worker can load correctly. Enable sound with the sound toggle; 3D requires WebGL, with 2D fallback available.

## Features

- Original motorsport-inspired Aerox Lab logo with matching browser favicon and mobile home-screen icons.

- Responsive phone layout with bottom navigation, synchronized hold-to-accelerate and brake controls, compact live gauges and stacked tuning and comparison cards.

- Interactive four-stroke engine and CVT cutaways, RPM and speed gauges, synthesized RPM-dependent engine sound, and live telemetry.
- Uniform and balanced hybrid roller configurations; clutch and center spring classes including 1200 RPM.
- Model-based CVT geometry, belt fit, torque-drive cam response, and two-stage gearing.
- Source-aware aftermarket catalog: 10 presets and 21 part choices, including JVT, HIRC, TSMP, UMA Racing, RS8, Malossi and 4S1M.
- 60-second full-throttle performance predictions, rider-weight tuning search, and fuel consumption/economy estimates.
- Local browser settings and test CSV export.

## Source map

| File | Purpose |
| --- | --- |
| index.html | Application layout |
| style.css | Interface styling and responsive layout |
| app.js | UI, controls, gauges, charts and simulation loop |
| physics.js | Engine/CVT/fuel dynamics and test model |
| parts-catalog.js | Curated aftermarket parts, tuning presets and source links |
| advisor-model.js | Rider-weight optimization and candidate evaluation |
| advisor-worker.js | Background performance analysis |
| visual3d.js | Interactive 3D engine and CVT visualization |
| engine-audio.js | Synthesized engine sound |

## Model limitations

Published specifications, retailer listings and owner-reported values are distinguished in the workshop. Unknown geometry uses a reference calibration; spring classes are estimates, not literal RPM increases. Model outputs do not guarantee physical compatibility, actual top speed, safety, fuel economy or dyno performance. Verify actual parts and measurements with a qualified mechanic. Test only in lawful, controlled conditions.

This independent educational project is not affiliated with Yamaha or the aftermarket brands. The repository is public and no open-source license has been selected.

The source is exported from the V9 deployment; hosting-specific ChatGPT configuration is intentionally omitted.
