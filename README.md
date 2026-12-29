# Nightshift

A browser racing website with live private races for 2–6 drivers and a solo race against five computer cars. The included Node.js process serves both the website and its WebSocket endpoint. One process is all you need for a group of friends.

## Run locally

Install Node.js 22.15 or newer with npm. Extract the ZIP. Open the folder containing package.json in Terminal and run these commands.

```sh
npm ci
npm start
```

Visit http://localhost:3000 in a browser. Keep the Terminal running until you are done. Control-C stops it. Opening the HTML file directly skips the server and will not work.

## Play

- Click the helmet to change your name or colour. If another player picked the same colour or name, the room assigns a distinct one.
- Choose **Create room**. Send the five-character room code or the invite link to your friends. They open the same site and choose **Join room**. Guests select **Ready up**, then the host selects **Start race**.
- For testing, use two browser windows on the same Mac. For other devices on your Wi-Fi, open the site on the host Mac's local IP address and port 3000, for example http://192.168.1.24:3000. The address in this example must be replaced with your own. A localhost invite only works on your computer. Open the LAN address before copying the link.
- On a phone, landscape mode gives a wider view. Hold GAS, tap left/right and hold the lightning bolt to boost. Release to recharge.
- On a keyboard, use the arrows or WASD, Space for turbo, and P or Escape for the race menu. Opening the menu pauses solo play only.
- Stay between the kerbs. The road follows your heading automatically. Steer into bends to counter outward drift, brake on tight turns, and use turbo on straight sections. Rivals are non-blocking. There are three laps of 1.44 km.
- Live races end when all drivers have finished or left, 25 seconds after the first finisher, or after 210 seconds, whichever happens first. DNF means did not finish. Choose **Back to room** for another race. The next connected driver becomes host if the host leaves. A dropped connection leaves the race and can rejoin in the lobby.
- Driver preferences and best lap are saved in the current browser when storage is available. No sign-in, database, analytics, paid API or remote font service is used.

## Host later

Deploy the complete folder to a Node.js web service or a container host that supports persistent WebSockets. Static file hosting by itself cannot run the race server.

| Setting | Value |
| --- | --- |
| Runtime | Node.js 22.15+ |
| Root | Directory containing package.json |
| Install command | npm ci --omit=dev |
| Start command | npm start |
| Port | PORT from the host, defaults to 3000 |
| Health check | GET / |
| WebSocket route | /play |
| Instances | One |

Serve the app at the root of a single HTTPS domain. The browser selects secure WebSockets on HTTPS. A reverse proxy needs to pass WebSocket upgrades and preserve the original Host or X-Forwarded-Host. Share the public HTTPS URL or an invite copied from that URL. No URL changes in the source are necessary.

An optional Dockerfile is included. Run `docker build -t nightshift .`, then `docker run --rm -p 3000:3000 nightshift` to try the container locally.

Rooms are in memory. A restart clears them. Disable automatic scale-out and sleeping for uninterrupted matches. Codes are invitations, not passwords. This version is designed for friends. For an open public launch, add hosting-level traffic controls and load-test your expected player count. Hosting costs depend on your provider.

## Source and tests

- server.js serves the front end, manages rooms, and simulates races at 60 steps per second. It broadcasts 20 updates per second.
- dist/index.html and dist/ui.css contain the responsive menu, lobby and HUD.
- dist/main.js handles driver preferences, invites and room events.
- dist/physics.js holds the shared track, handling, rankings and computer drivers.
- dist/race.js handles keyboard and touch input, engine effects and network smoothing.
- dist/scene.js draws the GT chase camera, vehicles and environment.
- dist/assets contains original artwork, the title graphic and local fonts with license files.

With the server already running locally, run `npm test` from a second Terminal window in this folder. For a full two-client race, run `LONG_TEST=1 npm test` on macOS or Linux. Tests create temporary rooms. Set TEST_WS if using a different local WebSocket URL.
