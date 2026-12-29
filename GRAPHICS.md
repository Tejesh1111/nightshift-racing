# Nightshift GT graphics guide

This folder is a full project copied from the original Nightshift release, with a new race renderer. You can run it separately with `npm ci` and `npm start`. If the original game is already on port 3000, use `PORT=3001 npm start` on macOS, then visit http://localhost:3001.

## Apply the graphics to your existing project

1. Back up your existing dist/scene.js and dist/ui.css or commit the project in Git.
2. Copy dist/assets/gt.png and dist/assets/harbour.png into your project's dist/assets folder. Retain bay.png for the original home menu.
3. Replace dist/scene.js with the GT version. If you edited this file yourself, compare the two files in VS Code first. In the Explorer, right-click the original file, choose **Select for Compare**, then right-click the GT file and choose **Compare with Selected**. The archive also includes renderer.diff for a line-by-line comparison against the original release.
4. Append the text from race-look.css to the end of your own dist/ui.css. The complete project in this ZIP already includes the block. The old styles remain available for the menu and lobby.
5. In your running site, reload the page with Command + Shift + R on Mac. Pick Solo race. No changes to the server or extra npm packages are needed.

To undo the change, restore the two backed-up source files. The two unused images can stay in the assets folder.

## What to change and why

| Function or selector | What to look for |
| --- | --- |
| resize() | The original game capped the canvas at 520 pixels high and disabled smoothing. The new renderer uses the display size, capped at 1920 × 1080. It lowers resolution if frames repeatedly take too long. |
| carSprite() | The original 104 × 56 drawing is replaced by two transparent rear views in gt.png. The second angle is mirrored when turning the other way. The body tint is cached per paint choice. |
| drawCar() | Positions both the car and its shadow from the bottom of the tyres. Brake lights brighten and reflect on the road. |
| skyLine() | A separate photo-style panorama follows the course heading. The original pixel-art menu is unchanged. |
| road() and gate() | The road uses continuous projected shapes, asphalt grain and markings. The finish banner is shallower and higher so the bend stays visible. |
| render() | The camera follows steering gradually. Its field of view widens during a boost. The server still decides position, speed and results. |
| #track, #timer, #speed, #power | These CSS rules control smoothing, timing text, speed and turbo. The game still reads the same HTML elements. |

## Tune one value at a time

- Start with carWidth = 3.35. Try 3.65 for a closer view or 3.05 for a wider view. This setting affects the apparent size of all cars. It does not alter handling. Cars start a little smaller to fit the grid.
- In drawCar(), lower the steering threshold from 5.8 to 4.5 if you want the angled view to appear sooner.
- For slower devices try maxWidth = 1280 and maxHeight = 720.
- To move the finish sign, find top = y - 7.55 * p in gate(). A larger multiplier raises the sign.
- For custom car art, update the two source rectangles in carSprite() and reposition the light and exhaust offsets in drawCar(). The four numbers in a rectangle are left, top, width and height in source pixels.

## Scope

The GT upgrade uses 2D Canvas perspective and pre-rendered car views. It retains arcade handling and non-blocking rivals. The two viewing angles cannot show continuous rotation or independently moving wheels. A fully rotating car would require a different renderer and a 3D model.
