# Part C — Why dialing in KSP doesn’t join a room created on the web

## How “tune to frequency” is supposed to work

The in-game radio does **not** magically know web UUIDs. Flow:

1. **`GET /v1/lobby/rooms`** (with the same Bearer as login) fills `_sessionIdToRoom` with each room’s `roomId` and `frequencyMhz`.
2. Dial commit, paste and presets all go through **`TuneToTypedFrequency`** → **`POST /v1/session/claim-pilot`** with the frequency and an optional cached hint id.
3. The server matches the frequency to a provisioned session (`findOpenSessionByFrequency`) and the plugin adopts it.
4. If no session has that frequency the server returns **404 `frequency_not_provisioned`** ("clients cannot create ad-hoc rooms"); no room is created.

So “nothing happens” or a `frequency_not_provisioned` failure usually means **step 1 or 2 failed**.

## Checklist

1. **Same API as the web**  
   Plugin `ApiBaseUrl` (from `settings.cfg`: host + port + `/v1`) must hit the **same backend** where the web created the room. If the web uses `http://127.0.0.1:45173` (Vite) and the plugin points at the wrong port, the lobby list is empty or wrong.

2. **Logged in**  
   If `SkipTowerLogin` is false and there is no token, **`/lobby/rooms` returns 401** and the radio won’t populate the frequency map (see `TowerRadioGui` — it skips fetch without a token).

3. **Exact frequency match**  
   Matching is **string equality** on `frequencyMhz` vs the dial’s `NNN.NNN` format. If the server stores `118.30` vs `118.300`, or different rounding, **no match** → the tune fails with `frequency_not_provisioned`. Compare the room’s frequency in the web UI to what the dial commits.

4. **`FREQUENCY_CHANNEL_MAP` in `settings.cfg`**  
   Example placeholders like `121.50 = ksc-tower` are **not** live server session ids. Real ids are UUID-like strings from the API. For IVA radio hardware sync, map a MHz value to the **actual `sessionId`** you care about, or rely on the lobby fetch + dial (no manual map needed if lobby works).

5. **Auto-call vs manual tune**  
   Auto-call joins the tower frequency session for your location. A **controller-created** web room is a different session unless you **tune to that room’s frequency** after lobby refresh or **paste/adopt** the correct id via supported UI flows. Creating a room from the web and a room from KSP are two sessions unless you join by frequency/UUID.

## Quick debug sequence

1. Confirm backend: open browser to same base as plugin `ApiBaseUrl`, verify health/login.  
2. In KSP, open tower login, log in, confirm `auth.cfg` updated.  
3. Watch `KSP.log` for `Auto-call: joined tower frequency session <id>` or errors.  
4. Open the in-game radio panel long enough for lobby refresh; then tune to the **exact** MHz shown on the web card for the target room.  
5. If the tune still fails, log `GET /v1/lobby/rooms` response (browser or curl with Bearer) and compare `frequencyMhz` strings to the dial.
