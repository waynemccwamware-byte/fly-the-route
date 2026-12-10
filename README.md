# Fly the Route — Airspace in 3-D (GeezerGeek Pilot)

Prototype (v0.1, 10-Dec-2026). Enter a route (departure, fixes, arrival) and its altitudes; see it against the FAA's
Class B, C and D airspace and the regulatory special use airspace (Prohibited and Restricted areas, 14 CFR Part 73):
2-D map, vertical profile with where the path is inside each airspace, a 3-D view with the airspace as see-through
volumes, and Fly the route. Advisory only, not for navigation. Not on the Control Panel yet.

- `site/index.html` — the page (Leaflet 1.9.4 from jsDelivr for the 2-D map).
- `site/route.js` — route parsing, FAA ADDS lookups, airspace, terrain, the flown path, the profile crossings.
- `site/route3d.js` — 3-D view and Fly the route (three.js r128). Aircraft, Chase / Orbit / Pilot views, engine sound and
  the attitude display are copied from Mexican Airstrips v1.41 (`airfield-kml-builder/site/view3d.js`).
- `netlify/functions/adds.js` — pass-through to FAA ADDS, used only if the browser can't query it directly.
- `netlify/functions/terrain.js` — AWS Terrain Tiles pass-through (same as Mexican Airstrips).

Data: FAA Aeronautical Data Delivery Service (adds-faa.opendata.arcgis.com): US_Airport, NAVAIDSystem, DesignatedPoints,
Runways, Class_Airspace, Special_Use_Airspace. Terrain: Terrain Tiles on AWS. Imagery: Esri World Imagery.
