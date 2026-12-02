# kOS bridge

`TowerAcarsKosBridge` writes JSON files into the kOS Archive
(`Ships/Script/` by default) so a KerboScript program can read tower
messages and queue replies. Two scripts (`acars.ks` and `acars_lib.ks`) are
auto-installed once on first run if `kosBridgeAutoInstallScript=True`. Run
`RUN ACARS.` from a kOS terminal to start the interactive monitor.

To fully suppress kOS reads/writes: `kosBridgeEnabled = False`.

# kOS screen mirror

`TowerKosScreenAutoCapture` mirrors **all** kOS terminal output to the web
Tower desk's `KosScreenPanel` with zero script-side opt-in — install kOS,
the panel starts filling. It is **one-way only** (kOS -> web). Chat / ACARS
continue to flow through `TowerAcarsKosBridge` so screen spam never
pollutes the controller's clearance feed.

Flow:

1. The component is `[KSPAddon(Flight, false)]` and starts a single capture
   coroutine on flight scene entry.
2. On the first tick after flight loads, it locates `kOS.Module.kOSProcessor`
   reflectively across all loaded assemblies (no compile-time dependency on
   `kOS.dll` — the rest of the plugin loads cleanly when the player has no
   kOS install). On API drift it logs once and disables itself for the
   session.
3. Every ~500 ms, while the player is signed in (or `skipTowerLogin`) and
   the cockpit **KOS** toggle is on, it `FindObjectsOfType`s every active
   `kOSProcessor` part and walks each one's `shared.Screen.GetBuffer()`.
4. For each row in the buffer it compares `IScreenBufferLine.LastChangeTick`
   against the previously-cached value. Changed rows have their text
   extracted via `ToArray()`, right-trimmed (kOS pads to `ColumnCount` with
   spaces), and shipped to `POST /v1/session/{sessionId}/kos-screen` with
   the same bearer token the ACARS bridge uses.
5. The web `KosScreenPanel` polls
   `GET /v1/session/{sessionId}/kos-screen?since=<iso>` every ~2 s and
   appends new lines into a CRT-styled monospace block.

**Scroll dedupe.** kOS rewrites the entire visible buffer when a single
PRINT scrolls the screen, which would naively re-ship every visible row.
To collapse those, each processor keeps a 3-second TTL ring of
recently-shipped lines; any line seen again within that window is silently
swallowed. A genuine "PRINT same status string every 5 seconds" still goes
through.

**First-tick seeding.** When the capture sees a brand-new `kOSProcessor`
for the first time it seeds the per-row `LastChangeTick` cache from the
current buffer state without shipping anything, so the kOS welcome banner
/ pre-existing buffer doesn't flood the web on scene entry.

**Safety valves.** Per-tick cap is `MaxLinesPerProcessorPerTick = 8` (a
wide reflow / `CLEARSCREEN` won't fire 36 POSTs back-to-back), and the
per-line hard truncate is `MaxLineLength = 1000` chars. Both are
const-only — the whole point of this rewrite is "no settings to read, it
just works".

**Player-facing toggle.** The cockpit radio panel has a **KOS** switch
next to **BCN** and **CAM**. Clicking it flips
`TowerModSettings.KosScreenStreamActive` and persists to `auth.cfg`, so
the choice survives scene changes and game restarts. There is no separate
`settings.cfg` knob in the typical install (legacy `kosScreenEnabled` is
still read as a fallback for older configs).

## Future work: interactive remote terminal (Phase 2)

The auto-capture only mirrors output. A follow-up could add a keystroke
uplink so the web panel drives kOS too — likely either via reflection on
`SafeSharedObjects.Cpu`'s input queue, or by proxying through kOS's
built-in `127.0.0.1:5410` telnet server. The uplink would be hard-gated
to controller-role sessions only.
