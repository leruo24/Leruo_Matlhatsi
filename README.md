# Leruo Matlhatsi · Personal Portfolio

An interactive look into my world: the projects I build, the problems I solve, and how I bring software, hardware and business thinking together.

A photograph-based portfolio: enter a busy grayscale office, put on the VR headset, then explore a golden-hour workshop with three dogs, a Land Cruiser, two cars in the garage, a pond and a farmhouse. Open the desk computer to use LeruOS for projects, experience and contact details.
### How it works
- **Intro:** you start in a busy, black-and-white office. Click **Put on headset**: hands lift the headset to your eyes, the padding closes the view, and my golden-hour workshop fades in through the lenses. The office sounds crossfade into birds, breeze and the pond. Takes about 4.6 seconds. There's **Skip intro** (or press Esc), a **mute** button, and a simple fade for anyone with reduced motion turned on.
- **The workshop:** a photoreal scene with depth parallax (Depth Anything V2). It has my three dogs, the Land Cruiser, both sports cars in the garage, a pond, the farmhouse, the drone and the Johannesburg skyline. The real UCT and Jeppe Boys emblems are on the caps, and a readable to-do list is on the whiteboard.
- **Click the dogs:** each one barks in its own voice and reacts.
- **Sound:** a drone buzz that grows when your mouse is near it, farm sounds, wind chimes and rustling leaves.
- **Gentle motion:**
  - The dogs breathe, blink and flick their ears, each on its own clock.
  - The pond ripples, the leaves and grass sway in the same wind, the clouds drift and the drone hovers.
  - The lamp sways a touch, and birds cross now and then.
- **Moving through it:** click the computer to **take a seat** at the desk, then click the screen to log in to LeruOS. Esc steps back. The **?** on the desk, and **Help** on the computer, explain everything.
- **LeruOS:** a Windows XP-style computer with My Computer, My Documents, a Recycle Bin and original XP-style sounds.
  - **Showcase** is a captioned photo gallery.
  - **Portfolio** has projects, experience and contact.
  - Apps: Resume, **Paint**, **Solitaire**, **LeruAmp** (three original generated tunes), **Command Prompt** (type `help`), Overland Run and Minesweeper.

No build step. It runs on GitHub Pages as static files. Generated imagery is included in the repository.

## Put it online (GitHub Pages)
Repo: `leruo24/Leruo_Matlhatsi` → **https://leruo24.github.io/Leruo_Matlhatsi/**

Before committing a change, run `python3 tools/stamp.py`. It adds a version (`?v=...`) to every script and stylesheet in the pages, so a visitor's browser can't mix old cached files with new ones in the 10 minutes GitHub Pages lets it cache them.

The repository is public and ready to serve as it is: plain static files, relative paths only (so it works under `/Leruo_Matlhatsi/`), three.js vendored in `vendor/` (no CDN), a `.nojekyll` file so GitHub serves every folder untouched, and a `404.html`. Asset paths are checked for exact upper/lower case, because GitHub Pages is case-sensitive and Windows is not.

1. Push to `main` (already done for the current version).
2. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder `/ (root)` → Save.** Done: Pages was switched on 24 Nov 2026 and the site is live at the address above.
3. After a minute or two the site is live at the address above. The 3D page is at `…/Leruo_Matlhatsi/look-around.html`. Each later push to `main` republishes it automatically.

The first visit downloads about 6–9 MB for the 3D page (one time-of-day panorama set, the depth map and the animal sprites). Browsers cache it afterwards.

## Run it locally (VS Code terminal)
The site uses JavaScript modules, so it has to be served over http, not opened as a file. From the repo folder, run either:
```bash
npm start                    # needs Node.js; serves on http://localhost:8000
python -m http.server 8000   # or this, if you have Python
```
Then open http://localhost:8000. Click once to turn on the sound (browsers block audio until you interact).

## Edit content
Everything you read on the computer lives in **`os/content.js`**: bio, experience, projects, awards, links, the help text, and the **Showcase gallery**.

**Adding gallery photos:** put them in `assets/gallery/`, then add a line for each one to `gallery:` in `os/content.js`:
```js
{ src: "../assets/gallery/bpm-prizegiving.jpg", title: "2nd place, UCT BPM", date: "2026", text: "What happened and why it mattered." },
```
Add your CV as `assets/Leruo-Matlhatsi-CV.pdf`, then set `resumeUrl` to `"../assets/Leruo-Matlhatsi-CV.pdf"`. Until then, Resume offers the portfolio and contact options without a broken download. Entries containing TODO are hidden from the public gallery.

The clickable screens are defined at the top of `js/world.js` under `HOTSPOTS`. The whiteboard's to-do list is in `drawBoard()` in the same file.

## Changing the scene image
The scene is `assets/workshop.jpg`. It comes with:
- a matching depth map (`workshop-depth.png`),
- an animation mask (`workshop-masks.png`: red = water, green = leaves, blue = sky),
- a second mask (`workshop-masks2.png`: blue = grass and reeds that sway).

A new image needs new maps, new monitor-corner coordinates (`SCREEN` in `js/world.js`, and `MONITOR`/`TABLET` in `js/photo-layer.js` for the 3D preview), a new outpainted `assets/room/photo-wide.jpg`, and new positions for the dogs' eyes and ears (in the photo shader).

The intro headline is `intro.headline` in `os/content.js`, and the intro images are `assets/intro-office.jpg` and `assets/intro-headset.jpg`.

## Credits
- Scene and intro images, the Jeppe Boys and UCT emblems, and the dog photos: supplied by Leruo
- Depth map generated offline with [Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2) (small model, Apache-2.0). Image clean-up (badges, the intro's baked-in text) was done with [LaMa](https://github.com/advimman/lama) (Apache-2.0). Neither model is shipped.
- Whiteboard handwriting fonts: Permanent Marker (Apache-2.0) and Caveat (OFL), baked into the image
- Sound recordings: CC0 clips from freesound.org, taken from the [ESC-50 dataset](https://github.com/karolpiczak/ESC-50): cows by felix.blume and others, birdsong, crickets, "Dog Snores", mouse clicks and typing. Per-clip credits are in that repo's LICENSE file. The supercar rev, river, PC and sprinkler sounds are synthesised.
- Logo and loading screen: the LM. signature animation was designed with Google Gemini for Leruo and adapted here (`js/boot-logo.js`, `assets/logo/`). Its tagline uses the Chewy font by Sideshow, self-hosted from [Fontsource](https://fontsource.org/fonts/chewy) under the Apache License 2.0 (`assets/fonts/CHEWY-LICENSE.txt`).
- [Three.js](https://threejs.org) (MIT). Concept inspired by [Henry Heffernan's portfolio](https://henryheffernan.com).

## 3D preview room (`look-around.html`)

A preview of the workshop that you can turn all the way round in. It's linked from the main experience as "3D preview" and labelled "in production".

Since 22 November 2026 the page shows a 360° render of the Blender scene in `blender/`, instead of the photo stitched onto a modelled three.js room. That approach left a visible seam where the photo met the model. Now the whole view comes from one scene, with one light and one camera height. The look comes from the render, not from the approved photo: it is CG, and the dogs in particular still read as soft toys (see `blender/README.md`).

**Pass 6 (23 November 2026): a modern farm office, the farm around it, and the time of day.**
- **The intro is back in front of it.** `look-around.html` opens with the main experience's intro (`js/vr-intro.js`, reusing `js/office.js` and the same images): click to enter, the black-and-white office with the headset, Put on headset, the lean-in, dark, then the workshop comes into focus inside the lenses. Skip intro or Esc crossfades; reduced motion skips the animation; `?nointro` skips it all. The office murmur crossfades to the farm's ambience (the main page's `js/sound.js`), and Sound off on the main page still mutes it.
- **Header.** Only a "3D look around" label and the time chip are left at the top.
- **Time of day.** There are four renders of the same scene: sunrise, afternoon, sunset and night (`blender/timeofday.py`, in `assets/workshop-3d/<time>/`). The page picks the one that matches the viewer's clock: sunrise 05:00–07:59, afternoon 08:00–16:29, sunset 16:30–19:29, night otherwise. It re-checks every minute. The chip at the top cycles through them and back to "your time", and `?time=sunrise|day|sunset|night` pins one. At night the room's pendants, floor lamp and desk lamp are on, the farmhouse and the city are lit, there are stars and a moon, and the live drone, birds, hens and cows are lit to match.
- **The room.** It is now a clean, modern farm-style office:
  - painted white board walls, a limed timber ceiling and oak beams;
  - big black-framed picture windows in the back and left walls, so you see the farm all round;
  - black enamel pendants over the desk and bench, and a jute rug;
  - three framed photos of Leruo (his own photos from `assets/`), books, a window seat with cushions, a tripod floor lamp and a large corner plant.
  - The rusty barrel, cans, crowbar and cardboard boxes are gone.
- **The ESP32 bench** is now plainly an ESP32 build. It has a DevKit (shielded module, antenna, pin headers, LEDs) on a breadboard with a DHT22 and a glowing OLED readout, and a second board in a printed case wired to soil probes in a seedling tray. A relay drives a little pump in a jar, and there are a USB lead and power bank, a magnifier lamp, a DevKit pinout card and a folded "ESP32 · soil + climate node" card. These are plain text and shapes, with no logos. Selecting the bench opens a short note on what's on it.
- **The farm.** You can see more of it now:
  - crop fields (maize, wheat, young rows, ploughed ground) on four sides;
  - a classic windpump with a round concrete dam;
  - a barn twice the size, with galvanised silos;
  - an implement shed and a chicken coop behind the office, and two tractors;
  - a cow pen right outside the left window, with a post-and-rail fence, a trough, round bales, a hay ring and a lean-to shelter;
  - mountain ranges all the way round, nearer and taller than before, with rock and veld shading and haze that changes with the time of day;
  - a generic city skyline 5.5–7.5 km off to the right, seen through the open door in a low gap in the range. Its windows light up at night.
- **Hens and birds.** Six hens peck around the coop behind the office (in view of the back window) and trot about (`js/chickens.js`, sprites from `blender/chicken_sprites.py`). They walk on the same floor grid as the dogs, which now covers the rising yard. A small flock of birds wheels over the farm, except at night.
- **The drone** is a small 3D quadcopter (body, arms, motors, spinning props with blur discs, a camera gimbal, and navigation lights at night and dawn) instead of a flat picture. It is lit by a sun and sky light that match each render.
- **The tablet** stands upright on the desk, and its view on the page is portrait on every screen, so it is easy to use on a phone. Its home screen fits without scrolling, and no scrollbars show (long app pages still swipe).
- **24 November, after the first look:**
  - The cows moved into the new pen by the left window, re-rendered at 256 px a frame to suit the closer view.
  - The coop moved from the front yard (where it hid the truck and the garage) to behind the office.
  - The city moved to the far right and further out.
  - The Poly Haven steel shelf, whose boards didn't line up with its frame, is replaced by an oak and black-pipe farmhouse shelf of baskets, preserve jars, an egg basket, books and herbs. There is also a peg rail with a straw hat, a milk churn, and herbs on the window sill.
  - The crates moved clear of the floor lamp.
  - The framed photos faced the wall (they showed as black squares) and now face the room.
- **Checked** on 24 November 2026 in headless Chrome with software WebGL (SwiftShader, no GPU), at 1400 × 800 and on a 390 × 844 touch viewport:
  - The intro plays through to the 3D view.
  - All four time sets load at 8K, and the chip switches between them.
  - The hens walk by the coop, the bench note opens, and the 3D drone and birds draw.
  - On the phone the tablet opens portrait (374 × 565).
  - There were no page errors or failed requests, and the 40 unit tests pass.
  - Not yet checked on a real GPU or a real phone. Each time set is about 2.4–2.9 MB at 8K, and only one set loads per visit.

**24 November 2026, second round:**
- **Longboards.** The flat teal plank is replaced by two proper longboards leaning by the glass (`farm_office.longboards()`): a stained pintail and a maple drop-through, each with a shaped deck, grip tape, a printed bottom graphic (plain shapes, no brands), reverse-kingpin trucks and 70 mm wheels.
- **Afternoon.** It was washed out. Now it has a lower sun and sky strength, much less haze, a bluer haze colour, softer cloud highlights, darker veld on the mountains and a little less exposure.
- **City.** A denser, generic skyline 4.8–7 km off to the right:
  - glass, concrete and stone towers with setbacks;
  - round and tapered towers, crowns and spires;
  - mid-rise blocks around the core;
  - a telecom tower with a pod and a beacon.
- **Farmhouse.** A modern farmhouse, moved out from behind the shade tree so it shows through the right of the glass wall (`farm_office.farmhouse()`):
  - white board-and-batten walls, steep standing-seam roofs, and a gable wing with a glazed A-frame end;
  - tall black-framed windows that glow at night, and a deep porch on black posts;
  - a stone plinth and chimney, solar panels, a water tank and shrubs.
- **Cows.** A smoother spine, so the body reads as one barrel instead of lumps, plus slimmer lower legs, darker and less shiny coats, and outdoor daylight in the sprite renders.
- **Phones.**
  - The header is the label with the time chip under it, and the back link is a small "← Home".
  - The look pad is hidden (drag to look).
  - Narrow screens also get **Open tablet**, and the tablet fills the whole phone screen.
  - On desktop it is a little taller (97% of the window).
  - Fixed a slip from the previous round: the tablet's home screen showed through its lock screen.
- **Content.** The tablet and the computer were updated from the CV:
  - experience: Business Analyst Consultant with dates and clients, Faculty Orientation Leader, Brand Promoter, Bartender, Residence Mentor;
  - education: dates, plus matric at Jeppe High School for Boys;
  - awards: Top 13 finalist, Discovery GradHack 2026;
  - skills: Node.js, REST APIs, bpmn.io, Draw.io, EER modelling, Git/GitHub, plus spoken languages.
  - Phone numbers, the home address, ID and referee contacts are left out on purpose, because the site is public.
- **Hosting.** `.nojekyll` and `404.html` were added, and asset paths were checked for exact case (see "Put it online").
- **Checked** after the re-render, in headless Chrome with software WebGL:
  - All four sets load at 8K with no page errors.
  - The 393 × 852 phone layout shows Open tablet, and the tablet opens full screen (393 × 852).
  - The tablet home screen fits at 330 × 505 to 800 × 500 without scrolling.
  - The 40 unit tests pass.
  - Not yet checked on a real phone or GPU.

**24 November 2026, third round:**
- **Time chip.** It now shows the viewer's own clock and the matching scene (for example "13:30 · Afternoon"), updated every 15 seconds (24-hour clock). A pinned time reads "Sunset · preview".
- **City.** A denser, taller and darker skyline:
  - about 115 core towers and 280 lower blocks;
  - three supertall towers with crowns and spires;
  - blue-grey glass that reflects less sky, and more haze at distance.

  Only the band of the panorama the city sits in (latitude 0–11.25°) was re-rendered for each time of day.
- **Cows.** The body is now a smooth lofted barrel fused with the skin-modifier legs, neck, head and tail by a voxel remesh. That gets rid of the lumps, the creases and the boxy rump. Patches are a smooth noise field with ragged edges instead of hard per-vertex steps.
- **Dogs.**
  - Each dog now has a lower jaw. Standing, it pants with its mouth open and its tongue out.
  - There is a new carry walk: head up, mouth open round the tennis ball. While a dog holds the ball the page switches to that atlas (`dog-<name>-carry.webp`) and hides the separate 3D ball.
  - The walk has more head nod, shoulder and hip roll, ear bounce and tail wag.
  - The sprites are framed 12% wider, so noses and the ball stay inside the frame.
  - They keep 30 cm (was 22 cm) clear of walls and furniture.
  - They mostly wander inside. When they go out to the yard, they stay more than 1.5 m from the glass.
  - A thrown ball now always lands inside the room. It used to fly through the glass, sending the dogs out of the door and round the outside to fetch it.
- **Sound** on the 3D page:
  - There are no sprinklers here, so their hiss is off.
  - Crickets follow the time of day: loud at night, faint by day.
  - No birdsong or rooster at night, and a dawn chorus at sunrise.
  - The drone's motor is only heard when the drone is in view, panned to where it is.

How it's built (`js/pano-view.js`, `js/look-around.js`):
- **One eye, turning only.** The 360° image is rendered in Blender from the same eye as the photo-matched camera. The page shows it on a sphere around the camera. The camera only turns, so anything placed at its real position in the scene lines up with the render exactly.
- **Loading.** A 2048 × 1024 preview appears first. Then the sharp version loads: 8192 × 4096 in four 2048 × 4096 quarters on desktops, or 4096 × 2048 in two halves on touch devices and GPUs limited to 4096 px textures.
- **The office.** Since 23 November the front of the workshop is a black steel-framed glass wall (six bays, a transom at door height), so the office has its four walls and corners. You still see out over the yard. The glass is a thin-sheet shader: see-through, with a Fresnel reflection and no refraction. The right-hand sliding door stays open. The steel shelf moved to the left wall, so the whiteboard and the two caps (UCT, Jeppe) are in clear view.
- **Monitor, laptop and tablet.** Each screen's lock screen is drawn live on a flat panel at the screen's real position, from `assets/workshop-3d/screens.json`. A Blender-rendered visibility mask (`mask-<screen>.png`) keeps the chair and anything else in front of them; `blender/export_screens.py` writes both.
  - The monitor and the open laptop show LeruOS's lock screen (live time and date). Select either, or press Enter computer, to turn and zoom to it and open LeruOS.
  - The tablet is an old 10-inch Android-style tablet (thick black bezel, silver rim, front camera, folio cover) showing its lock screen. On a phone the main button reads **Open tablet**. Selecting the tablet zooms in and opens `tablet/`, a 2012-style tablet home screen (Holo look, system bar with back, home and recents keys, no logos) inside a tablet bezel. Its apps (About me, Projects, Experience, Skills, Education, Interests, Contact) are built from `os/content.js`, the same file the computer uses, and empty sections are left out.
- **Depth.** The panorama also writes depth. `assets/workshop-3d/depth.webp` (lossless WebP, converted from the PNG) comes from `blender/render_depth.py`: a Cycles render from the same eye, with every surface replaced by a shader that writes its distance (16 bits, logarithmic between 0.2 m and 30 km). The sky sphere sets each pixel's depth from it. Live objects (the drone, the dogs, the ball) are then hidden by nearer walls, furniture and tree trunks. Leaf cards and grass are left out of the map because they're mostly holes, so the drone is not hidden by foliage.
- **Walking dogs.** The three dogs are no longer in the render; they walk about live (`js/dogs.js`).
  - Each is a set of sprite frames rendered in Blender (`blender/dog_sprites.py`): 8 headings × an 8-frame walk cycle (a four-beat walk), plus a 4-frame idle with a wagging tail.
  - They are the scene's skin-modifier dogs rebuilt standing. Every frame moves the skeleton, skins the body to it, and carries each fur strand with the triangle it grows from.
  - On the page, each dog stands on the floor facing the eye. The frame comes from the dog's heading relative to the line of sight and from how far it has walked.
  - Each dog has one depth, just in front of it, so the desk, chair and walls hide it and other dogs overlap correctly. Its brightness follows the floor under it in the panorama, so it darkens out of the sun.
  - They find their way on a 10 cm floor grid (`assets/workshop-3d/nav.json`, from `blender/nav_grid.py`, which ray-casts down over the floor and yard). The grid is grown by the dog's radius, and A* finds the paths, shortened wherever the way is clear.
  - They wander the workshop and the yard in front of it, stop, wag, and keep a little room between each other.
- **Things to do.**
  - Select a dog and a small card offers **Call over** (it trots up in front of you, turns to face you and barks, with a "Woof!" bubble; sound is off if it's switched off on the main page) or **Walk this dog**.
  - **Walk a dog** opens a panel with a choice of dog and a stick, like the drone remote: up walks it away from you along the view, down brings it toward you, left and right go across, and further means faster. Arrow keys / WASD work too, Space barks, and Esc lets it go. It slides along walls and furniture, picks up the ball if you walk it there, and the view turns to keep it in sight.
  - **Throw ball** (or B, or double-click a spot on the floor) throws a tennis ball. The dogs race for it, and the first one there carries it back to you.
- **The cows** graze in their pen right outside the left window (15–25 m out) and amble a few metres to fresh grass now and then, keeping clear of each other and the fence (`js/cows.js`). Like the dogs, they're Blender sprite frames (`blender/cow_sprites.py`, three coats, a walk cycle and a grazing loop with the head down and the tail swishing). They're no longer in the render, and their ground heights come from `pen.json`.
- **Controls.** A dock holds Walk a dog, Throw ball, Fly drone and Pause, next to the main button. Messages appear as a short toast above it, and **?** explains everything. On touch screens the look pad is hidden, because dragging does the same.
- **The drone** uses the same autopilot and two-stick remote as the main experience, but in the 360 view the remote can fly it all the way round the workshop, 12 m out and between 3° and 31° up, at 2.2 times the main page's speed. While you fly it, the view turns to keep it in sight, and the walls and roof hide it when it goes behind them (you can see it through the back window). The autopilot keeps to the sky in front. Pause scenery and reduced motion stop it, and the dogs as well.
- **Unchanged:** dragging, the arrow keys and on-screen pad, Home to re-centre, `?perf` and `?debug`. Without WebGL the page pans the 2048-px panorama as a still image.
- **Rendering cost.** One sphere, one screen panel, one drone sprite, three dog sprites and the ball. The dogs are always doing something, so frames are drawn continuously unless scenery is paused, reduced motion is on, the tab is hidden or the PC is open. Then the page only wakes every 30 s to keep the clock current.
- **Rebuilding the files** (`blender/`):
  - The scene: `python build_scene.py` (the bench's printed textures come from `python3 gen_textures.py`).
  - The 360 renders, one per time of day: `TIME=<time> NODOGS=1 NOCOWS=1 python render.py pano renders/<time>_<i>.png 8192 6 <i>/16` for i = 0–15. Each strip is a narrow band of latitude, because a full 8192-wide frame ran out of memory on the 7 GB build machine. Then run `TIME=<time> python3 make_pano_assets.py renders/<time>_{0..15}.png`. On the build machine (2 CPU cores) a time of day took about 28 minutes at 6 samples (denoised).
  - The screens and their masks: `python export_screens.py ../assets/workshop-3d`.
  - The depth map: `python render_depth.py /tmp/depth.png 4096 40`, then save it as lossless WebP: `python3 -c "from PIL import Image; Image.open('/tmp/depth.png').save('assets/workshop-3d/depth.webp', lossless=True, method=6)"`.
  - The floor grid (workshop, yard and coop) and the cow pen heights: `python nav_grid.py ../assets/workshop-3d/nav.json`.
  - The dogs: `python dog_sprites.py <dir> 320 24`. The cows: `python cow_sprites.py <dir> 256 16`. The hens: `python chicken_sprites.py <dir> 192 16`. Then run `python3 make_dog_atlases.py <dir>` for each folder.

Checked on 22 November 2026 in headless Chrome with **software** WebGL (SwiftShader, 2 CPU cores, no GPU):
- The 8K tiles loaded on desktop and the 4K halves on a 390 × 844 touch viewport.
- Turning left, right and to the back works.
- Hovering the monitor shows a pointer, and clicking it opens LeruOS. Back to look-around returns.
- The drone remote flies the drone.
- `?nowebgl` shows the still fallback.
- There were no console errors and no failed requests.
- `?perf` at 1600 × 900: 3 draw calls and 9,028 triangles, 12.7–16.9 fps with the pixel ratio adapting down to 0.6–0.9. That is software rendering; real-GPU numbers are unmeasured.

The old room modules (`js/room.js`, `js/room-seam.js`, `js/room-detail.js` and their tests) are still in the repository, but the page no longer loads them. The notes further down about the seam, room revisions and measured frame rates describe that earlier version.

### Phones, LeruOS and icons (24 November 2026)
- **Sharper on phones.** Phones now get the 8K panorama (4K only if the GPU can't take 4096 px textures), the full-size dog sprites, and a pixel ratio of up to 2 that never drops below 1:1. Before, phones got the 4K set, half-size dogs and at most 1.25, falling to 0.6 when the frame rate dipped. In a 393 × 852 touch viewport at 3× the 3D canvas went from 491 × 1065 to 786 × 1704 pixels. This costs more download and GPU memory on phones; it has not been tried on a real phone yet.
- **Headset intro on portrait phones.** The office photo is no longer cover-cropped to its middle quarter: the headset fills about 80% of the width, the photo's edges fade into a soft copy of itself, and the hands-and-headset photo is shown wide enough for both lenses and hands.
- **LeruOS** opens straight to the desktop (no boot or log-on screen; Log Off still shows it). Showcase is removed. The title is "Business Analyst · Software Developer".
- **Icons.** Emoji in LeruOS (contact links, interests, awards, Paint tools, Minesweeper, the tray and Overland Run) are replaced with SVG icons drawn for the site in `os/icons.js`. LinkedIn and GitHub use generic profile-card and code icons, not their logos.

### Faster start, sharper room (24 November 2026)
- **Start-up.** The intro photos are WebP now (the office photo went from 2.0 MB to 120 KB, the walker from 1.2 MB to 29 KB), the main page's cow sprite from 1.2 MB to 25 KB, and the room's depth map is lossless WebP (1.2 MB to 565 KB, pixel-identical). The look-around page fetches the panorama first, then the dogs; the cows and hens wait until the room is sharp (or 6 s) and the ball-carrying sheets come 3 s after the dogs. Measured locally: the main page downloads 2.8 MB instead of 6.9 MB, the look-around page 16.3 MB instead of 19.2 MB.
- **Sharpness.** The room never renders below 1:1 any more (it used to drop to 0.6 when the frame rate dipped) and goes up to 2x on high-DPI screens, desktop included. The panorama is sampled with a bicubic (Catmull-Rom) filter instead of plain bilinear, and the tiles are re-made from the renders with a light unsharp mask at JPEG quality 90 (was 84). An 8K set is now about 2.5-3 MB instead of 1.6-2.2 MB.
- On Leruo's laptop (AMD Radeon integrated graphics, 2x screen, Chrome) the room ran at about 114 fps, but loading hitches had pushed the resolution down to 1.1x; the fallback now judges the mean frame time over 3-second windows, skips single frames over 100 ms, steps down only under about 35 fps and back up over 50 fps.
- The panorama is still 8192 px around; on a large high-DPI screen it is magnified about 2x, so it cannot be pin-sharp without a bigger render.

### Walk and Fly views; the 3D farm is the home page (25 November 2026)
- **Home page.** `index.html` is now the 3D farm. The earlier photo workshop moved to `photo.html` (linked as "Photo version" at the bottom left), and `look-around.html` forwards to the home page so old links keep working.
- **Three views**, switched with the 360 view / Walk / Fly buttons at the top:
  - *360 view* is the rendered panorama, as before (dogs, cows, hens, drone, fetch, the computer and tablet).
  - *Walk* is first person at eye height through the office and out into the yard. The dogs' walk map (`assets/workshop-3d/nav.json`) keeps you out of walls and furniture. Mouse look with pointer lock (click the view; Esc frees the mouse), WASD or arrows, Shift to run; on touch, a stick on the left and drag to look. Walking up to the desk offers "Use the computer" (or the tablet on a phone).
  - *Fly* is superhero flight over the whole farm: move where you look, Space up, Q down, Shift for speed, the view widens as you speed up. Switching from Walk takes off from where you stand; switching back lands you at the nearest walkable spot.
- **The model** is `assets/world/farm.glb` (11.4 MB; window openings cut, leaves cut out by their alpha), exported from `blender/workshop.blend` by `blender/export_web.py` and compressed with glTF-Transform (meshopt geometry, WebP textures at up to 1024 px). About 700,000 triangles and 200 draw calls. It loads only when Walk or Fly is first chosen, with a progress bar. It is lit live (sun, sky light, sky from three.js's Sky, the office lamps from sunset to sunrise) for the same time of day as the 360 view.
- **Live details in Walk and Fly:** the three dogs wander the office, the cows graze in their pen and the hens peck round the coop (the same sprite sheets as the 360 view, now drawn facing wherever you stand). The monitor, laptop and tablet show the same live lock screens as the 360 view; look at one (a ring appears at the aim dot) and click, or tap it on a phone, to open LeruOS or the tablet. In Fly the office and garage roofs and the office ceiling lift off, so you can look down into the rooms.
- **Not in Walk and Fly (yet):** the drone, the birds and fetch. Procedural Blender materials (wood grain, soil noise) become flat colours, so these views look like a clean game, not like the rendered 360 view.
- Not yet tried on a real phone.

### Photo version: the tablet opens (25 November 2026)
- On `photo.html` the tablet on the desk is now a hotspot ("Open the tablet"): it opens the same tablet tour as the 3D farm, full height over the workshop. Back to the workshop, a click outside it, or Esc puts it down.

### Walk and Fly: real 3D dogs, hens, vehicles and a drone (19 December 2026)
- The dogs and hens in Walk and Fly are now real 3D models instead of flat cut-outs: a pug and a golden retriever stand at the front of the office and turn to look at you when you walk up; four hens wander round the coop, stop and peck (animated through the hen model's own skeleton). The cows are still cut-outs.
- A pickup (Hilux-style double cab) is parked side by side with the Land Cruiser on the gravel. A drone flies a slow figure of eight over the yard with its propellers turning.
- The garage now holds the single-seater (in our own green, cream and carbon livery) and a red fastback (the Mustang model, badge and number plate removed). The two earlier code-built cars are gone from the scene.
- Quality first: every model has a full version (vehicles not simplified at all, dogs barely, 2048 px textures) drawn close up, and a light version that loads first and is drawn further away (dogs 14 m, pickup 12 m, garage cars 20 m). The models load after the farm (`js/props3d.js`), so the farm shows first.
- Cost, measured in headless Chrome with software WebGL (shadows included): about 600,000 more triangles and 50 to 60 more draw calls a frame from the office or the front yard (1.27 M to 1.87 M triangles, 327 to 386 calls in the office). The page's resolution budget steps down on slow GPUs as before.
- Their footprints are blocked on the walk map, so you walk round them. With reduced motion on, they hold still.
- The desk laptop is redrawn (separate keycaps in a recessed well, speaker grilles, a bigger trackpad, a barrel hinge, a webcam, a power light). Its screen stays exactly where it was, so the live lock screen and "Use the computer" still line up.
- The 360 view is unchanged: it's a pre-rendered image and these models aren't in it.

### The drone: real 3D flight, a remote with a camera screen, and flying from the drone (19 December 2026)
- The drone in the 360 view is the quadcopter model now (it replaces the small hand-built one), and it flies in real 3D over the farm (`js/drone-flight.js`): forward, back, sideways, up, down and turning, with momentum, braking to a hover when you let go. It keeps above the ground and the office roof, under 35 m, and within 45 m of the office. The autopilot wanders over the front yard; Home flies it back.
- Fly drone opens a new remote (`#rc`, `js/fpv-remote.js`): two sticks laid out like a camera drone's remote (left: climb and turn; right: fly), Home and Autopilot buttons, and a phone screen on a clamp that shows the drone's camera live, with its height, distance and speed. Keys: W A S D fly, arrow keys climb and turn, Q and E turn, Shift goes faster, Esc closes.
- Select the screen to fly from the drone full screen; the sticks stay at the bottom, and Esc or Back to the remote returns.
- The camera feed is the Walk/Fly farm (the same Blender scene as the 360 view) drawn from where the drone is, into the remote's screen. The farm loads the first time the remote opens (with a progress figure on the screen), or when Walk or Fly does; they share it.
- The photo version keeps its own remote (`js/drone-remote.js`), unchanged.

### Asset sources and licences

- `assets/workshop-3d/`: rendered from the Blender scene in `blender/`. The models and textures in that scene, with their sources and licences, are listed in `blender/README.md`.
- `assets/models/*.glb`: Poly Haven models, CC0, from the `ezEngine/store-sample` mirror. Converted to GLB and decimated with glTF-Transform. Sources: `steel_frame_shelves_01` (scaled 0.1, the mirror's copy is in decimetres), `wooden_stool_01`, `wooden_crate_01`, `cardboard_box_01`, `jug_01`, `Lantern_01`.
- `assets/room/photo-wide.jpg`: the workshop photo plus a thin LaMa-outpainted margin (cropped from the earlier wide version).
- `assets/room/grass.jpg`: patch-synthesised from the photo's meadow.
- Moved out of the runtime folders (unused): `backdrop.jpg`, `wood-planks.jpg`, `wooden_table_03.glb`. They're now in `reference-archive/unused-room-assets/`.
- `vendor/three/addons/`: GLTFLoader and BufferGeometryUtils from three.js r170 (MIT).
- `assets/world/props/*.glb` (Walk and Fly): free models from CGTrader and Free3D, used with their creators' permission (December 2026). Listing titles are as they appear on each site. The listings Leruo downloaded from did not show the creators' names in the browser history, so only names given in the files themselves are credited. Changes: name badges and sponsor logos removed, meshes simplified and textures resized for the web with glTF-Transform.
  - `pug.glb`: CGTrader, "Pug Dog Low Poly 3D Model Wildlife Game Asset".
  - `retriever.glb`: CGTrader, "Retriever Dog Low Poly 3D Model Wildlife Game Asset".
  - `hen.glb`: CGTrader, "Free low-poly Hen" (rigged, exported from Character Creator 4); the walk and peck are animated in the page.
  - `hilux.glb`: CGTrader, "Totoya 4x4 Offroad Pick-up Car Vehicle Game Ready SUV Low Poly", with its spoof tailgate badge and the cab interior removed.
  - `drone.glb`: CGTrader, "Drone free 3D model", with hidden internal parts removed and plain materials.
  - `f1.glb`: Free3D, "Formula 1" (the file is named "Formula 1 mesh" by **Dil Afroze Ahmad**, who asks to be credited). The original livery (team and sponsor logos) is replaced with our own colours, made by filtering the logos out of the texture.
  - `mustang.glb`: Free3D download "Mustang 13.04.2021" (Blender), with its number plate and studio set removed, its panel-gap cuts and smoothing baked in, and its paint and glass rebuilt as standard materials so they survive the export.
  - Looked at but not used (no credit needed unless added later): TurboSquid's grass and FPV remote models, and Free3D's notebook and sports cars. The drone remote and the laptop are our own designs.
- `*_hi.glb` are the full versions of the same models, drawn close up.
- `pug_rig.glb` and `retriever_rig.glb` are the full dogs with a skeleton added (`blender/rig_dogs.py`: 15 bones fitted to each body by measuring it, weights worked out on a watertight copy and carried over). `js/dog3d.js` moves them by hand-made motion (a trot that keeps pace with the ground covered, a wagging tail, a head that turns to you). They are the dogs in both the 360 view (walking, fetching the ball, coming when called; they replaced the Blender-rendered sprite dogs in December 2026) and Walk/Fly.
- The parked vehicles are also in the 360 view: the panorama strips around eye level and the depth map were re-rendered with them (`blender/parked.py`). Where they park is set once, in `js/parked.js`, which also keeps the dogs and hens off them.
- From Sketchfab, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (credit required), changed with glTF-Transform and meshoptimizer:
  - `landcruiser.glb`: ["Toyota Land Cruiser J79 Pickup Off- Road"](https://sketchfab.com/3d-models/toyota-land-cruiser-j79-pickup-off-road-353616b065af4059b6a3cb84f964a270) by [DR1KING100K](https://sketchfab.com/DR1KING100K). Replaces the code-built Land Cruiser in Walk and Fly and in the 360 view (re-rendered with it, December 2026). Changes: every maker's badge and lettering removed (grille and steering-wheel emblems, the tailgate and side lettering, the dash marks), the rear plate holder removed, the rim maker's emblem pressed flat out of the wheel caps, the UV test grid on the mirrors replaced by plain mirror glass, mirrored to right-hand drive, scaled to 5.22 m, painted cream with real materials (the source is flat grey), and simplified from 2.37 million triangles to about 267,000 (`_hi`, within about 1 mm) and 82,000.
  - `grass_tuft.glb`: ["Grass"](https://sketchfab.com/3d-models/grass-6367d6fa23ca4db3baffd69eecbbfda5) by [Asia Matusik](https://sketchfab.com/asiam). Changes: converted from specular-glossiness to metal-roughness, a stray line removed, textures as WebP.
  - `grass_patch.glb`: a 32-card patch cut from ["Realtime Grass"](https://sketchfab.com/3d-models/realtime-grass-07d38555cae844f7abdeace9d19c4777) by [mfhscoobydoo](https://sketchfab.com/mfhscoobydoo), without its ground disc and sample plates.
  - `stones_grass.glb`: ["Stones And Grass"](https://sketchfab.com/3d-models/stones-and-grass-e73544a280c6418f918402d3e131e05b) by [grewe.juergen](https://sketchfab.com/grewe.juergen). Changes: the scanned stones' split edges merged and the stones decimated in Blender (727,000 triangles in all down to about 6,200 for the stones), the 41,600 separate grass blades thinned to one in 30 (`_hi`, 22,200 triangles in all) or left out (the light version, 6,200), the grass tinted toward the farm's late-summer colour, textures as WebP.
  - The boards, sensors and motors on the desks: ["Electronics Components"](https://sketchfab.com/3d-models/electronics-components-2d438fc3577a46f3ab7ad0bf88ab9f32) by [Aficionado](https://sketchfab.com/TECH_AR). Ten modules kept (an ESP32 dev board, ultrasonic sensor, IMU, L298N and DRV8825 and TB6612 drivers, joystick, servo, geared motor, IR sensor), cleaned up by `blender/make_electronics_kit.py` into `blender/models/electronics_kit.glb` and placed by `blender/electronics.py`. Changes: the Arduino board left out (it carries the real "ARDUINO UNO" mark), the maker's lettering on the ESP32's metal shield removed, the loose parts and the display mat left out, scaled to real size (4 mm per model unit), the ultrasonic sensor's mesh grilles simplified. They are part of the farm model and the 360 render, not separate files.
  - The grass and stones are scattered with instancing (`js/scatter3d.js`) at the places in `assets/world/scatter.json`, baked once from the farm model: grass along the fences, the dam and the yard's edges, stones only at the dam's edge, all clear of the parked vehicles.
  - Looked at and not used: "landscape forest & mountains" by dasy444 (CC BY 4.0) is a sky dome with a pink-sunset alpine sky and snowy peaks painted in, which fights the four times of day and the Highveld setting; the existing mountains stay. "Low Poly Tree Scene Free" by Nicholas-3D (CC BY 4.0) is stylised low-poly, which doesn't match the farm's realistic trees.
- The laptop is our own design, modelled in code (`blender/props.py`).

## Scene motion and verification

- `js/farm.js`: two photo cutout cows placed behind the paddock fence, with small independent grazing/chewing movements. Two bounded GPU particle emitters animate rotating sprinkler spray. Placement uses coordinates in the 1670 × 942 photo.
- `js/office.js`: a clean office plate, slight local colleague movement and an occasional aisle walker. Walking intervals vary; the foreground masks the walker.
- Birds share geometry, arrive at variable intervals and alternate flapping with smooth glides. At most two flocks are active.
- Pause scenery freezes workshop motion. Reduced-motion preferences are respected. The workshop does not render behind the full-screen PC, and hidden tabs suspend ambience.
- `js/boot.js` loads a static workshop/PC fallback if WebGL initialization fails. This keeps the portfolio usable on unsupported devices.
- No added sharpening, grain or gravel/concrete texture overlay.

Validation: `npm test` checks bounded farm allocation over ten simulated minutes, pause behavior and parallax. JavaScript syntax checks and browser checks of the fallback/PC flows. The available QA browser has WebGL disabled, so 3D shader rendering, visual alignment and frame rate still require a GPU-enabled browser. Motion uses photo warping and sprites; it is not a fully rigged 3D environment.

### Smooth camera motion

`js/motion.js` provides frame-rate-independent camera/drone springs and a resolution controller with separate overload/recovery delays. The view follows a small elliptical depth-parallax path when idle, while birds bank gently. Reused vectors avoid camera allocations every frame. Run `npm test` for the six motion and allocation checks. Full orbit rotation is intentionally unsupported: the background is a single photograph, not a complete 3D model.

### GPU browser check (integration)

Checked in a WebGL-enabled browser after merging. Fixes made:
- The sprinkler spray shader used mismatched precision between its two halves, which ANGLE (Chrome on Windows) rejects. It now uses `highp` in both, so the spray renders.
- Manual drone flight now answers the sliders in about 1.5 s; autopilot keeps its slow drift.
- The drone passes behind the tree's leaves instead of drawing over them.
- The look-around and tablet pages now have a tab icon (this removes a 404).

Concept images (scene keyframes, tablet-zoom concepts and the old panorama) live in `reference-archive/`. The site doesn't load them.

## Drone remote update

Both pages use the same two-stick remote. Drag the left stick for horizontal flight and altitude; drag the right stick horizontally for banking. Keyboard: arrows or WASD to fly, Q/E to bank, Escape to close. Release to hover; Centre drone resets its target and Resume autopilot restores automatic flight. The existing distant-sky bounds remain enforced. Banking rotates the existing photo-layer drone; this update does not add a 3D drone model or a drone camera feed.

Input resets on pointer cancellation, focus loss, panel closure, and hidden tabs. The input animation loop runs only while a stick or key is held. Paused scenery must be resumed for visible flight. Field Notes, its button, and its tablet click target have been removed.

## Room interior revision

The modelled sides and rear now use individual timber boards, skirting, posts and ceiling boards. A fitted 0.9 m high maker bench replaces the isolated rear cabinet, with drawers, a slatted tool panel, hand tools, component bins, a breadboard and a small radio board. Storage cases sit at the measured shelf heights of the existing shelf asset. Ceiling fixtures and an under-shelf strip accompany revised, less orange lighting. Concrete uses low-amplitude procedural variation rather than the old floor image.

Repeated details are instanced. Static rear views stop requesting frames once camera movement settles; moving the camera wakes rendering, and visible farm scenery keeps animating. This is an implementation optimisation, not a measured device-FPS claim.

Validation: 25 Node tests pass, including clear door aperture, fixed photo projection, PC hit target, finite bounds and batched joinery. An offline geometry render was used to check the rear layout; it is not a browser screenshot and uses different lighting. WebGL visual verification and device speed remain unconfirmed. The photo-to-room boundary still uses the existing feathered projection and can remain visible.

### WebGL check of the remote and room revision

Checked in headless Chrome with software WebGL (SwiftShader):
- The two-stick remote flies the drone on both pages: stick drag, bank, A/D keys and Escape all work.
- The PC transition opens LeruOS. There were no console errors and no missing files.
- The revised room renders the maker bench, tool board, stocked shelves and ceiling boards.

Fixed during the check: the room kept rendering the off-screen photo when you faced the back wall, so it never went idle. The visible-photo test now returns nothing when no part of the photo is in view (`photoInView` in `js/room.js`, covered by a test). After settling, the rear view now draws 0 frames, and the photo view keeps animating.

The neutral grey floor now meets the warmer photo floor with a visible colour change at the seam. Real-GPU frame rates are still unmeasured; use `?perf`.

## Seam pass: where the photo meets the modelled room (20 November 2026)

**How it was checked.** I rendered the room in headless Chrome with software WebGL and measured each edge: the mean colour of the photo just inside its opaque core against the modelled room just outside it, at 25 points along each edge. I also checked by eye, and every prop and detail went through a downward-raycast contact check.

**What the renders showed:**
- The generated margins were the main problem. Beyond about 40–60 px from the real photo, LaMa smeared: blotchy foliage on the right, smeared shelving on the left, a streaky beam at the top, and the electronics bench turned into a floor slab at the bottom right.
- Objects that cross the photo's edge stopped dead at the seam: the ESP32 bench, the shade tree's trunk and the pond.
- The modelled floor was grey-green against the photo's warm concrete. The hemisphere light's sky colour was a cool neutral.
- The left wall was much darker than the photo's warmly lit front wall. The ceiling was dark and red.
- The first rafter sat inside the photo's feathered edge and showed through it as a second beam.
- A wall strip at the front right sat inside the feathered edge, where the photo shows open outdoors.
- The outdoor view was a mirrored, repeating strip of the photo.
- The stacked crate floated 16 cm above the lower crate.

**What changed:**
- The margin is cut to a thin band, 40–60 px depending on the side, with per-side feathering. The home view fits itself to the opaque area at any aspect ratio.
- New `js/room-seam.js` continues three objects in 3D from measured photo pixels, so they line up from the eye by construction:
  - **ESP32 bench.** Top at 0.76 m, 0.58 m deep, 4 cm thick, with legs under the corners where the photo draws them. It leaves 1.1 m of walking space to the sliding door.
  - **Shade tree's trunk.** About 7.5 m out, 0.56 m across, with procedural bark (no stretched image).
  - **Pond.** Continued to the right in colours sampled from the photo's pond.
- The sliding-door opening starts at the front corner, so the photo's open outdoors continues into the open door.
- **Light:** the hemisphere sky colour is warm-neutral, with a brighter bounce from the floor. A small warm bounce light at the open front lifts the front wall, as the photo shows.
- **Materials:**
  - The floor is tinted to the measured photo floor.
  - The ceiling and the bench keep the oak grain but lose most of its orange.
  - The lawn is brightened by the measured ratio and has large-scale patches so its tiling doesn't show.
- The outdoor view is procedural: hazy ridges, hills and an irregular tree line in colours sampled from the photo. It doesn't repeat.
- The first rafter moved just past the photo's top edge.
- The stacked crate now sits on the lower crate's lid. A test caught the trunk's root flare sinking 2.5 cm, and that's fixed.
- Unused runtime assets moved to `reference-archive/unused-room-assets/`.

**Measured result** (photo against model mean RGB, 0–255, at the final edges):

| Edge | Photo | Model |
| --- | --- | --- |
| Left | 94, 67, 46 | 106, 68, 42 |
| Bottom | 120, 92, 73 | 114, 84, 63 |
| Top | 76, 58, 29 | 57, 36, 25 |
| Bench top | 85, 59, 39 | 91, 62, 43 |

The mean absolute difference per point is still 32–41. Detail doesn't match point for point: the photo's boards, caps and grass sit next to plainer modelled surfaces. These figures aren't comparable with the earlier ones, because those sampled the generated margin, not the photo's real edge. The right-edge number isn't meaningful because its samples straddle the trunk.

**Verification:**
- 27 Node tests pass. New tests cover:
  - the home view staying on the opaque core at five aspect ratios
  - bench edges projecting onto the measured photo rows
  - the trunk leaving the frame at the photo's edge
  - legs and root flare resting on the ground
  - walking space to the door
  - the visible-photo check
- **Browser checks (software WebGL, desktop and phone):**
  - looking around, and the PC transition with its return
  - the two-stick remote on both pages, including that drone keys don't turn the room
  - pause and resume, reduced motion, and the no-WebGL fallback
  - the rear view going idle once settled
  - no console errors and no missing files
- **Performance, same machine, software rendering:**
  - Main experience: 5.0 fps desktop, 40 fps phone.
  - Room home view: 4.8 fps desktop, 43 fps phone.
  - These aren't real-device numbers.
- **Asset path check:** 31 asset references found in the site's code. All exist with matching case, except `assets/Leruo-Matlhatsi-CV.pdf`, which LeruOS links to and which hasn't been supplied yet.

**Still not right:**
- The seams remain visible, mostly as a change of detail.
- The photo's yellow-and-black toolbox shelf, the hanging lamp and the pen cup are cut where the left and right edges fade.
- The photo's top right is foliage, while the modelled side above it is the ceiling.
- The chair base stops at the bottom edge.
- The modelled bench is a simple slab and frame, and the trunk ends where the lintel hides it.
- Real-GPU appearance and frame rates are unverified.
