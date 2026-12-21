# Rally XR · Table Tennis

Created by [aDi_Ez](https://github.com/Huzaifa23-cop) · [Play on Vercel](https://rallyshift.vercel.app) · [Play on Cloudflare](https://rallyshift.izzadiz07.workers.dev) · [Report an issue](https://github.com/Huzaifa23-cop/rallyshift/issues/new)

## Hosted game

Both sites use the same Cloudflare Worker for signaling and fallback relay. Each phone or game code maps to a separate SQLite-backed Durable Object. No home server or tunnel is required. Keep phone links private. Open a room link on your second computer, then pair each phone with its own computer.

Run `npm ci`, `npm test`, `npm run build`, then `npx wrangler deploy` to update the Worker and its static assets. Deploy the repository root to the existing Vercel project with the Vite preset. For another deployment, set `VITE_SIGNAL` to your Worker WebSocket URL ending in `/signal` and update the allowed origins in `worker/index.js`. Use a public HTTPS site to access phone sensors.

With Playwright Chromium installed, set `TEST_URL` to either site and run `node tests/pair.mjs` to check pairing, reconnect and synchronized scoring using simulated motion. Set `BROWSER_PATH` to use an installed Chromium browser.

A PC renders the game; a phone sends calibrated orientation and upward strokes. For two players, each player opens the game on their own PC and pairs their own phone. A mouse is available for testing. Use a recent WebGL2 browser on the PC and Safari on iOS or Chrome on Android.

## Same Wi-Fi development — HTTPS required

1. Install Node.js 22.12+ and [FiloSottile/mkcert](https://github.com/FiloSottile/mkcert). Windows: `choco install mkcert` in an elevated PowerShell, then reopen a normal terminal. macOS: `brew install mkcert`. Debian/Ubuntu: `sudo apt install mkcert libnss3-tools`. Use the mkcert binary, not the similarly named npm package.
2. In the project root run:

   ```sh
   npm ci
   mkcert -install
   mkcert -CAROOT
   node server/index.mjs --dev
   ```

   **The last command is the HTTPS dev script.** It generates `server/cert.pem` and `server/key.pem` for localhost and all current LAN IPv4 addresses, then runs Vite middleware and signaling on the same port. Restart if the IP changes. `npm run dev` alone runs the original Vite-only preview without TLS or signaling. Allow inbound TCP 5173 on your private network. Both devices must be on the same non-isolated Wi-Fi network; guest networks may prevent this.
3. Install **only `rootCA.pem`** from the directory printed by `mkcert -CAROOT` on your own test phone using a trusted transfer, such as USB or AirDrop. **Never copy or publish `rootCA-key.pem` or `server/key.pem`.** A trusted development CA can authenticate arbitrary sites; remove it from your phone after testing.
   * iOS: open the certificate on the phone, then Settings → General → VPN & Device Management → downloaded profile → Install. Next go to General → About → Certificate Trust Settings and enable full trust for the mkcert root.
   * Android: rename the public `rootCA.pem` copy to `rootCA.crt` if needed. Settings → Security & privacy → More security settings → Encryption & credentials → Install a certificate → CA certificate. Select the file. Paths vary by vendor. Restart Chrome.
4. On the **PC**, open the printed Wi-Fi URL, e.g. `https://192.168.1.25:5173`, **not localhost**. The QR embeds this exact origin. Verify the same URL opens on the phone with no certificate warning before pairing. Do not bypass a warning.
5. Choose **Practice vs AI** (or **Connect Phone**). Scan using the phone camera, open in Safari/Chrome, tap **Enable Motion** and grant motion access. Hold the phone securely in portrait, flat, screen up, top edge toward the PC. Tap **Calibrate** and wait for **Paddle connected**. Start practice. Keep the browser foregrounded. The sensitivity slider changes reach; the hand toggle mirrors lateral control. Recalibrate in neutral position if the paddle drifts.
6. Turn clockwise to slide right, counterclockwise to slide left. Tilt the top edge up/down to change height. A short, deliberate **upward lift** serves or opens a brief hit window. Return after the first bounce as the ball approaches the paddle. Do not throw the phone. Clear space and use a strap if available. Mouse alternative: move to aim, click or Space to hit. Esc pauses; the pause screen also allows pairing. If a phone drops, reload the same controller URL or scan the pause QR, then enable and calibrate again.

### Online play

Choose **Play Online → Create Room**. Copy the `/r/CODE` link to the other **PC**, not the phone. Alternatively the other player enters the code under Play Online on the same server. Each player scans the QR on **their own PC**. The guest selects Ready, then the host selects Start Match. The host's best-of-3/5 setting applies. Score to 11 with a two-point lead. Serve alternates in pairs until 10–10, then on every point. Practice also offers a ball machine that serves every feed. Keep both PC tabs visible. The host owns the live state; reloading the host ends that simulation. LAN addresses are not internet-accessible; use deployment below for separate networks.

## Production

Run `npm ci`, `npm run build`, then `node server/index.mjs` on a small Node host. Default port is 5173 (`PORT` overrides it). The Node process serves `dist/index.html` for SPA routes and `dist/arena.jpg`, and upgrades `/signal` to WebSocket. For direct TLS set `CERT` and `KEY` to paths to a publicly trusted full certificate chain and private key. Alternatively, keep the port private and use Caddy with a DNS name pointing at the host and ports 80/443 available:

```caddy
ping.example.com {
  reverse_proxy 127.0.0.1:5173
}
```

For split static hosting, publish **all of `dist/`** and rewrite missing paths including `/controller` and `/r/*` to `/index.html`. Route `/signal` with WebSocket upgrade and query string to the Node host **on the same public origin**, before the SPA rewrite. No insecure iframe. A static site without this proxy supports local mouse practice but not pairing. Use one signaling process (rooms are in memory). Room codes are invitations, not authentication. Limit access and connection rates at the proxy for public deployments. Do not expose the development server publicly.

## Architecture and verification

- `src/App.tsx`: React menu, settings, lobby, PC pairing and route selection. `controller/Phone.tsx`: separate controller route and sensor, wake lock and vibration handling. The single-file Vite configuration packages both routes together; the phone does not create a renderer.
- `shared/motion.ts`: 36-byte Float32 packet: monotonic timestamp in ms, calibrated quaternion xyzw, lateral/world-up/device-z acceleration, signed gain. Sent on motion events at the hardware/browser rate rather than inventing duplicate readings. Quaternion slerp plus clamped angle-to-position mapping, leaky upward velocity integration, swing threshold and cooldown. The device cannot measure absolute position. Low-rate warnings below 45 Hz; aim for 60–120 Hz. RTT is **not** motion-to-photon latency.
- `shared/link.ts`, `server/index.mjs`: WebSocket rendezvous, direct unordered WebRTC data channels with public Google STUN, relay while connecting or if direct connectivity fails. `WS relay` means no direct channel; check UDP/network policy if it persists. Relay traffic transits the Node server. No TURN credentials required. Reconnect attempts are automatic.
- `client/game.ts`: host 240 Hz fixed step, SI units, gravity, quadratic drag, Magnus lift, spin decay, swept plane crossings and bounded paddle contact window. Gameplay uses assisted outgoing angles and a forgiving contact radius, not a rigid-body solver. `client/online.ts` mirrors host coordinates for the guest. `client/view.ts`, `Match.tsx`, `replay.ts`: Three.js lighting, procedural room environment, soft shadows, net, trails and postprocessing. Low disables shadows and postprocessing. Settings → FPS counter for frame rate.
- Run `npx tsc --noEmit`, `npx tsx client/test.ts`, `npm run build`. The tests cover an AI serve return, deuce and fast table/net/paddle contacts. For manual verification, check both rotation directions, upward-only hit, both server turns, pause/reconnect, a full game and winning replay. Test iOS and Android separately. A physical device test and high-speed camera are needed to validate the 15-second pairing and sub-50 ms motion-to-photon goals. Browser simulation does not establish those targets or sustained GPU frame rate.
- Visual compromises: procedural image-based lighting rather than a photographic HDRI, geometric shadows and material highlights rather than full SSAO/SSR/DOF, stylized grip without a hand model. Collision tests do not prove every possible edge/glancing case. Rules are simplified for automatic serving and do not adjudicate human toss faults.

## Assets and sound

All sounds are synthesized at runtime with Web Audio (`client/audio.ts` and the controller fallback). No sampled recordings or third-party audio licenses are involved. Haptics use the Vibration API where supported; otherwise the controller flashes and synthesizes a tone after the user gesture. Menu artwork is generated for this project. Barlow and Barlow Condensed via Fontsource: SIL Open Font License 1.1. Lucide icons: ISC. Dependency licenses are distributed in their npm packages.
