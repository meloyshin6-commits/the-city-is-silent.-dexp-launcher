# Test engine dependencies
- SAT.js 0.9.0 (80a36322e678cdd87ea4410db2c496bbc67a94a1), MIT: https://github.com/jriecken/sat-js
- RBush 4.0.1 (7a23e51ff45931420b95426c5b9f6f75e0cea2c0), MIT: https://github.com/mourner/rbush
- Quickselect 3.0.0 (64b48249cfa80409c165b35dd80007e85104efc4), ISC: https://github.com/mourner/quickselect
Source licenses included in vendor.js; RBush and Quickselect wrapped as browser globals. No CDN.
Tiled finite orthogonal object-layer subset: https://doc.mapeditor.org/en/stable/reference/json-map-format/
Supported: rectangles, convex polygons, point markers, rotations, group offsets. Concave shapes must be decomposed; tile/ellipse/polyline geometry is rejected. The fixture is a geometry test, not a campaign level.
