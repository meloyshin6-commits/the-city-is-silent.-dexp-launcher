# Test engine dependencies
- SAT.js 0.9.0 (80a36322e678cdd87ea4410db2c496bbc67a94a1), MIT: https://github.com/jriecken/sat-js
- RBush 4.0.1 (7a23e51ff45931420b95426c5b9f6f75e0cea2c0), MIT: https://github.com/mourner/rbush
- Quickselect 3.0.0 (64b48249cfa80409c165b35dd80007e85104efc4), ISC: https://github.com/mourner/quickselect
Source licenses included in vendor.js; RBush and Quickselect wrapped as browser globals. No CDN.
Tiled finite orthogonal object-layer subset: https://doc.mapeditor.org/en/stable/reference/json-map-format/
Supported: rectangles, convex polygons, point markers, rotations, group offsets. Concave shapes must be decomposed; tile/ellipse/polyline geometry is rejected. The fixture is a geometry test, not a campaign level.

- PixiJS 8.16.0 (MIT), experimental weather rendering only. Installed locally by the pixi-weather CI job; its distribution and license are uploaded as a build artifact. Not yet vendored into the published preview. Enable with `?renderer=pixi` after placing `pixi.min.js` beside `pixi-effects.js`. Default renderer and automatic failure fallback remain Canvas2D. No claim of performance improvement until measured; the first bridge showed substantial slowdown in software-rendered CI. The replacement uses a direct transparent WebGL overlay without copying frames into Canvas2D; it also passed functional checks but did not demonstrate an improvement in software-rendered CI. Keep Canvas2D as the default; Pixi remains opt-in only. Real-device performance is unverified.

- Canvas2D lighting cache: room layers and street lamp glows are reused; original rendering is available as fallback. New street cache browser checks pending.
- Room navigation: radius-aware visibility graph, tested routes and pursuit steps. Runtime animation and bounded Web Audio effects passed Chromium and WebKit smoke checks.
- Rapier 2D compat 0.19.2, experimental corpse motion only, enabled with `?physics=rapier` and local `rapier.mjs`. Actual impulse and boundary tests plus both browser smoke jobs passed on run 48979446950, before the street lighting change. The published preview does not yet contain this bundle. No claims of real mobile FPS, live enemy physics, or destructible scenery.
