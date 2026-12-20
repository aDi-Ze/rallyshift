# Rallyshift

Created by [aDi_Ez](https://github.com/Huzaifa23-cop) · [Report an issue](https://github.com/Huzaifa23-cop/rallyshift/issues/new) · [Browse issues](https://github.com/Huzaifa23-cop/rallyshift/issues)

A browser table tennis game for one PC and a phone, or two PC/phone pairs. A mouse works in all modes. The game runs in the browser. No native app or account is needed.

## Play on this PC

Use Node.js 24 or 26, npm, and a WebGL 2 browser. Run these commands in PowerShell from the project directory.

```powershell
npm.cmd ci
npm.cmd run dev
```

Keep that process running. It starts Vite, local HTTPS and the WebSocket service together on TCP 5173. If another copy is running, use that instance or stop it before restarting. The dev script uses the npm mkcert package and creates a private development CA once. Nothing is automatically added to your trusted certificate store.

1. Complete the one-time trust steps below. Then open [the PC game](https://localhost:5173/).
2. Choose **Play Solo → Practice vs AI → Play with mouse** to try the bot. Move the pointer to aim and click to serve. A fast movement or click before contact adds power. Space also triggers a serve. Esc pauses.
3. Choose **Ball Machine** for repeated feeds instead of a scored match. Its counter tracks paddle contacts per feed.
4. In **Settings**, choose Realistic or Neon / Holo, graphics quality and FPS display. Medium is the default. High adds screen-space table reflections, ambient occlusion and depth of field. Low cuts render resolution, bloom, anti-aliasing and dynamic shadows.

## Trust HTTPS once for same-Wi-Fi testing

Use a private network you control. Connect the phone and both PCs to the same network. Allow Node on private networks if Windows Firewall prompts. Guest Wi-Fi isolation, VPN routing and some corporate networks can block peer traffic.

The only certificate to copy to other devices is **`.certs/rootCA.crt`**. Transfer this public file directly from your own checkout using a trusted method such as USB. Keep `.certs/ca.json` private. It contains the CA signing key. Trusting a CA lets it certify other sites on your device. Remove the test CA when finished and do not expose Vite to the public Internet.

- **Windows PC** — In a second PowerShell window at the project root, run the following to trust the locally generated root for your user. Save the printed thumbprint for removal. Restart your browser. Repeat with the same public file on the second PC if playing over LAN.

```powershell
$root = Import-Certificate -FilePath (Resolve-Path .certs/rootCA.crt).Path -CertStoreLocation Cert:\CurrentUser\Root
$root.Thumbprint
```

- **iPhone** — Open the transferred certificate, allow the profile, then install it in Settings → General → VPN & Device Management. Under General → About → Certificate Trust Settings, enable full trust for **Rallyshift local development**. See [Apple’s trust instructions](https://support.apple.com/en-us/102390). Use Safari.
- **Android** — Under Settings → Security & privacy → More security settings → Encryption & credentials → Install a certificate, choose **CA certificate** and pick the transferred file. Some devices use different menu names. See [Google’s certificate guide](https://support.google.com/pixelphone/answer/2844832?hl=en). Use Chrome.
- **Removal** — Delete the matching profile on iOS or the individual user CA in Android credential settings. On Windows, open `certmgr.msc`, find Trusted Root Certification Authorities → Certificates and remove only the matching Rallyshift certificate after confirming its thumbprint. The CA lasts a year. Each dev startup issues a new 90-day server certificate.

If the wrong adapter is selected, use `ipconfig` to find the PC’s Wi-Fi IPv4 address, stop the dev process with Ctrl+C and restart as follows, substituting the current address.

```powershell
$env:LAN_IP = '10.190.235.162'
npm.cmd run dev
```

Open the printed Wi-Fi HTTPS address on the PC to force that address in the QR and share link. The phone must be able to load it without a certificate warning. A QR containing localhost on a phone would point back to the phone.

## Use a phone

1. Choose either solo mode, or go to **Multiplayer → Create Room**. Scan the large QR with the phone's camera. It opens a separate `/controller/` page. Use the browser directly if a QR app opens an embedded viewer.
2. Tap **Enable Motion** and allow the sensor prompts. With the phone in portrait, screen facing up and top edge toward the PC, hold still and tap **Calibrate**. Keep a firm grip and clear the space around you. Small movements suffice.
3. Turn left or right to move sideways. Tilt the top edge up or down to raise or lower the paddle. Roll changes the face. A short forward flick serves. Intercept returns after the first bounce. A faster stroke adds reach and power. Adjust sensitivity and handedness on the phone. Tap **Recalibrate** to recenter.
4. Leave the controller visible. The page requests wake lock where available. If the sensors stop, return to the tab. If the page reloads, enable motion and recalibrate. The PC pauses on loss and shows the same QR. Reopening the QR can replace the previous phone connection.
5. The phone displays sensor frequency and round-trip ping. If it reports a low sensor rate, bring the tab forward and disable battery saving for the test. For denied motion access, restore the browser’s sensor permission and reload. A device lacking sensors can use the PC mouse option.

### Optional 5-point calibration

After **Enable Motion**, choose **5-point calibration** on the phone. You can also run it from the paddle screen during play. The match pauses while you calibrate. **Cancel calibration** restores your previous settings.

1. Hold the phone flat, screen up, top edge pointing at the PC. Once the position locks, tap **Set straight**.
2. Keeping the screen up, turn the top edge 90° to your right.
3. Turn back through center to 90° left of the original direction.
4. Face the PC again and lower the top edge 45° below level.
5. Lift the top edge 45° above level.

The PC and phone show the same live paddle preview. Hold the target position for about half a second to save automatically, or tap **Save** at a comfortable angle. If turns do not register, choose **Use side tilt** on the right-turn step, set straight again, and lower the right and left edges instead. The PC confirms the direction before each position is saved.

At **Try your paddle**, test a short 30 cm sweep. With the screen level, slide about 15 cm either side of center. Pause briefly at the ends. Accelerometer readings estimate travel over short strokes. The estimate can drift and very slow movement may go undetected. Turn to aim independently, or use turning alone if your phone cannot report acceleration. Tip the top edge down for a lower shot or up to lift the ball. The paddle face can turn and tilt up to 45° each way. Center your phone and tap **Start playing**. Use **Recalibrate** to reset drift during play.

The pre-game **Movement guide** is available on the phone after enabling motion and in the PC lobby. In the main menu, **How to Play → ITTF rules** covers the seven rule topics and links to the [2026 ITTF Laws of Table Tennis](https://db.ittf.com/sites/default/files/public/2026-02/2026_Statutes_v1_consolidated_clean.pdf#page=39). The game supports singles with an assisted serve. Doubles and expedite are reference material.

At default sensitivity, the four measured limits map to the paddle's existing movement and rotation limits. Forward tilt lowers the shot and backward tilt lifts it. Gyroscope rotation rates, when available, add wrist speed and spin to the accelerometer input. A sharp forward wrist flick can also serve. **Recalibrate** resets just the center. The measured ranges last until the controller page is reloaded.

## Two players

Send **Copy link** to the other player. They open `/r/XXXXXX` on their PC, or use **Multiplayer** and enter the six-character code on the same site. Each player scans their own PC's QR or selects mouse. The game starts when both players have input. A LAN link only works on that network. Use the deployment below for different networks.

First to 11 with a two-point lead wins a game. Service changes every two points and on every point from 10–10. The first server alternates between games. Best of 3 or 5 is chosen by the host. A legal net serve is replayed. The last rally of the match plays in slow motion.

The host PC owns the match. Keep its tab open. A guest can rejoin using the room link while the host remains connected. Refreshing the host discards the match. Rooms are temporary and intended for friends. Anyone with a free room code can join. Keep controller QR links private.

## Deployment

### Vercel

Deploy the repository root with the Vite preset and Fluid compute enabled. [vercel.json](vercel.json) routes room links to the game and connects `/signal` to the [WebSocket function](api/signal.js). Check `/health`, open a room in two browsers and pair a phone over HTTPS.

Room membership lives in memory. Pairs routed to different function instances cannot see each other. Vercel [closes connections at the function duration limit](https://vercel.com/docs/functions/websockets), so a match can briefly pause while clients reconnect. For longer sessions, set `VITE_SIGNAL` at build time to the full `wss://` address of a single always-on Rallyshift server including `/signal`.

### Render

Use [Render Blueprints](https://dashboard.render.com/blueprints) with this repository and its [render.yaml](render.yaml). Select the branch containing the blueprint and grant Render access to this repository. The blueprint requests one free Singapore web service running Node 24. It installs the locked dependencies, runs the unit tests, builds both pages, and serves HTTP and WebSockets from one process. Open the assigned HTTPS address and check `/health` for `ok`. Pair phones from that same address. The [free service](https://render.com/docs/free) can sleep when idle, so the first request may take longer. A restart ends active rooms.

### Other Node hosts

The static game and controller build to `dist/`. The Node service provides static routing, signaling and fallback relay. Use a small always-on Node host with a public domain and a TLS reverse proxy. No database is required.

```sh
npm ci
npm run build
npm start
```

By default Node listens on 127.0.0.1:8080 over plain HTTP behind the proxy. For a managed platform set HOST=0.0.0.0 and use its PORT. Configure the service to restart on failure. Use one instance because room membership lives in memory. Health checks use `/health`.

### Single host with Caddy

Point your hostname's DNS to the host. Allow TCP 80 and 443. Run Node as above and run Caddy with the bundled [Caddyfile](deploy/Caddyfile) from the project root in another process. Replace the example domain.

```sh
GAME_DOMAIN=play.example.com caddy run --config deploy/Caddyfile --adapter caddyfile
```

Open the public HTTPS hostname. Caddy terminates TLS and forwards HTTP and WebSocket upgrades, including `/signal`. No local development root is needed on clients using a publicly trusted HTTPS deployment. Do not upload `.certs/`.

### Separate static origin

Set `VITE_SIGNAL=wss://signal.example.com/signal` at build time, then run `npm run build` and publish the contents of `dist/` at the root of the static domain. Rewrite `/r/*` to `/index.html`. Serve `/controller/` from `/controller/index.html` before the SPA fallback. Forward WebSocket upgrades to the Node host and keep its idle timeout longer than 30 seconds. Both sites need trusted TLS. Use a single Node process or introduce shared room state before scaling.

WebRTC uses a reliable control channel and an unordered channel for time-sensitive packets. The default STUN service is stun.l.google.com:19302. Set `VITE_ICE` at build time to a JSON array of RTCIceServer objects to override it. Browser build variables are public. Do not embed permanent TURN secrets. If direct negotiation fails, the WebSocket relay keeps the game running. Plan bandwidth accordingly. Add origin restrictions, rate limits and authentication appropriate to your audience before a large public rollout.

## Architecture and assets

- `client/` contains the desktop game, WebGL court, menu, HUD, spatial Web Audio, effects and replay. The generated hall backdrop sits behind real 3D play geometry. A procedural HDR studio environment supplies image-based light. The hand was removed per the updated brief. See [artwork and generation prompts](ART.md).
- `controller/` requests motion and orientation only after a user gesture. Unsupported vibration falls back to light and sound. The page imports only vector, Euler and quaternion math from Three.js.
- `shared/` contains the 240 Hz simulation, pose mapping and WebRTC transport. The default 40-byte Float32 packet expands to 68 bytes for guided calibration, adding four angular spans, two gyro rates and a connection check ID. Both include estimated lateral travel. The PC also accepts the earlier 36 and 64 byte packets without travel. The calibration quaternion is inverted on the phone. The PC smooths incoming orientation and maps yaw and pitch to a bounded position. Linear acceleration adds a short decaying reach. Packets are scheduled at 75 Hz. Actual sensor and browser rates vary.
- `server/` provides dev certificates, WebSocket signaling, binary relay and the production server. No external game service is required.
- Physics uses gravity, drag, Magnus force and swept time-of-impact checks against a finite tabletop, net and moving disc. Paddles use a slightly forgiving contact radius and an assisted return trajectory. Spin, power, face and swipe affect the shot. Handle contacts, edge grazing and exact tournament toss enforcement are approximations. Raw phone position cannot be measured.
- All sound is synthesized in `client/audio.ts` and `controller/main.ts`. No sampled recordings or third-party sound licenses are involved. Inter and Barlow Condensed are distributed through Fontsource under the SIL Open Font License. Lucide icons are ISC licensed with MIT attribution for inherited Feather icons. Retain the packaged notices when redistributing.

## Verification

Run the first two commands from the project root. For browser tests, use the installed Brave on Windows, set BROWSER_PATH to your Chromium executable, or install Playwright Chromium. Keep the dev server running for the last seven commands.

```powershell
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
node tests/production.mjs
node tests/ui.mjs
node tests/pair.mjs
node tests/phone-ui.mjs
node tests/calibration.mjs
node tests/movement.mjs
node tests/online.mjs
node tests/four-devices.mjs
```

The production test starts a temporary loopback server. The pairing tests simulate granted motion permission and sensor events. The online test accelerates the host simulation through complete matches in isolated browser contexts, first with WebRTC and then with WebRTC disabled. The four-device test uses the actual room link and both controller URLs, renders both courts and checks that both sides agree on the first point. All four contexts run on one PC. Browser tests ignore the local certificate warning in their own browser instance.

For hardware acceptance, time QR scan to first paddle motion after setup on both phone OSes. Film the phone and PC display together at high speed to measure motion-to-photon delay. The ping badge only measures round trip. Check the 60 FPS target in Settings → FPS counter during a long rally. Repeat a full match over separate networks with a publicly hosted room. These physical-device and performance targets require real hardware validation.
