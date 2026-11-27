# Campus Run

A single-player third-person browser game set around the Technical University of Munich’s main campus. In **Late for the Lecture**, you have four minutes to reach the Audimax from Arcisstraße. You can run through the main entrance or ride to campus and park outside the lecture hall. Free roam removes the countdown and lets you keep exploring.

## Play locally on a Mac

1. Keep the contents of the **Campus Run** folder together. If you downloaded the ZIP, unzip it first.
2. Double-click **Play Campus Run.command** in Finder. It starts a local server and opens the game in your default browser. Keep the Terminal window open while playing.
3. Stop the game server with **Control-C** in Terminal.

The launcher needs Python 3. For a manual launch, open Terminal in the **Campus Run** folder and run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open [127.0.0.1:8000](http://127.0.0.1:8000/) in a browser with WebGL 2. The Three.js library, campus map, fonts, and textures are included in the folder. Once unzipped, the game can run offline.

## Controls

| Input | Action |
| --- | --- |
| **W A S D** | Move. On the bicycle, **W** pedals, **A/D** steer, and **S** brakes. |
| **Trackpad or mouse drag** | Rotate the camera. Two-finger scroll adjusts pitch vertically and turns horizontally. **Arrow keys** also work. |
| **R** or hold **Option** | Switch between walking and running with **R**, or walk while holding **Option**. |
| **Shift** | Sprint or pedal harder. |
| **Space** | Jump on foot or brake on the bicycle. |
| **C / Z** | Toggle crouch or crawl. Press the same key again to stand up. |
| **E** | Open or close the main entrance doors. Enter or leave the Audimax. |
| **F** | Mount a nearby bicycle or dismount. |
| **B** | Ring the bicycle bell. |
| **M / H / Esc** | Open the map, show controls, or pause. |

The field guide responds to your actions. The timer begins with your first movement or interaction. The pause, controls, and map panels stop the countdown. Use the top-bar icon for fullscreen, or **Esc → Graphics quality** to switch between Low, Balanced, and High. Low disables directional shadows and reduces resolution and draw distance.

## The route

Follow the gold marker to the Arcisstraße doors and press **E**. Walk through the central passage to the inner courtyard. Turn toward the curved Audimax building and follow the sign to the glazed doorway. Park the bicycle outside, press **E** to enter, follow the corridor, and head down the center aisle. After the result screen, choose **Keep exploring** or **Restart mission**.

## Technical design

Three.js r169 renders the world through WebGL 2. The exterior uses projected OpenStreetMap footprints and street geometry. A separate indoor scene keeps the detailed Audimax inexpensive to render. A fixed 90 Hz movement step handles gravity, floor heights, and collision. The camera shortens its follow distance in tight spaces. Merged surfaces, instanced furnishings, phototextures, and baked tree views keep draw calls and asset size down. Web Audio generates ambience, footsteps, and bicycle sounds locally.

The gameplay has been tested in the browser at a MacBook-sized viewport, including the timed route to the Audimax, cycling and braking, and switching to free roam. A sustained 30–60 FPS on a MacBook Air M4 is a performance target. Frame rate varies with browser, window size, and graphics settings.

## Demo features and limits

- The streets, building footprints, and route use real map data. The modeled elevations, façade details, furnishings, and accessible interiors are approximate.
- The playable area covers the main campus block and its immediate surroundings. You can enter the main passage and Audimax. Other buildings serve as exterior landmarks.
- The Audimax is a compressed interpretation with tiered seating and a walkable stage. Planting uses baked tree images, and the student’s movement is procedurally articulated.
- City ambience is synthesized. Pedestrians walk along Arcisstraße, around the courtyard, and through the Audimax foyer. They yield to the player and other pedestrians. Graphics and audio preferences persist in the browser. Mission progress resets when you refresh.
- This is an independent campus game.

## Sources and licenses

- The packaged campus extract is © OpenStreetMap contributors, available under the Open Database License. [Attribution and ODbL](https://www.openstreetmap.org/copyright)
- The architecture, campus route, and auditorium layout were checked against TUM’s campus references and seating plan. [Campus map](https://www.tum.de/fileadmin/w00bfo/www/Studium/Vor_dem_Studium/TUM_Open_Campus/Lageplan_Muenchen.pdf) · [Main entrance photo](https://www.tum.de/en/about-tum/facts-and-figures/history) · [Audimax room record](https://nav.tum.de/room/0509.EG.980) · [Seating plan](https://www.nat.tum.de/fileadmin/w00bzl/nat/wir/orga/pv/seating/corona/0509.EG.980.pdf)
- Aerial and satellite imagery were used as reference during development. Data source Bayerische Vermessungsverwaltung, DOP20, CC BY 4.0. Satellite reference © EOX IT Services GmbH and contains modified Copernicus Sentinel data. [Bavarian DOP20](https://geodatenonline.bayern.de/geodatenonline/seiten/wms_dop20cm) · [Sentinel-2 mosaic](https://cloudless.eox.at/preview)
- The sky photo, surface phototextures, and source for the baked tree images are from Poly Haven under CC0. [License](https://polyhaven.com/license) · [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky) · [Tree Small 02](https://polyhaven.com/a/tree_small_02)
- Three.js is MIT-licensed. DM Sans and Barlow Condensed use the SIL Open Font License. License files are included in `vendor` and `assets`.
