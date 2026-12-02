# Voice listen UI (ON AIR, BRIDGE, AUDIO)

The radio panel’s **power** switch label (“ON AIR (LISTENING)”) is driven by
`TowerVoicePlayback.IsListenUiOnAir`, which delegates to
`TowerVoiceListenUiLogic.IsListenUiOnAir` with live ticks from the TCP worker.
Roughly:

- **OFF** if the listen worker is not running or `StopBridgeConnection` has
  cleared the session.
- **ON** during the first **12 seconds** after `StartBridgeConnection` while
  the `TOWER_PCM` header is still negotiating, or once the header is set if
  the last TCP payload was fewer than **10 seconds** ago (stale socket / long
  silence reads as OFF even if the worker thread is still alive in a
  reconnect loop).

The **BRIDGE** lamp still means “voice-bridge control port looks alive”, but it
dims when the player has asked for helmet audio (`WantsHelmetVoiceListen`) and
the TCP thread is up yet the listen path is in that stalled state — see
`TowerVoiceListenUiLogic.BridgeLedLit` and `TowerRadioGui.DrawLedRow`.

**AUDIO** reflects `HasStreamHeader`. Each new TCP attempt clears the header at
the start of `RunTcpClientOnce` so the lamp does not stay latched across a
dead connection during backoff.

Failed `POST /v1/session/claim-pilot` (and `SetActiveChannel` failure in
`AdoptRoomId`) calls `StopBridgeConnection` so the annunciators are not left
green while the status line says the tune failed.

# Automated tests (listen UI logic)

There is still **no** Unity test harness for the full plugin. Pure rules in
`TowerVoiceListenUiLogic.cs` are covered by a tiny **.NET Framework `csc`**
runner that does not reference KSP assemblies:

| Path | Role |
|------|------|
| `plugin-tests/TowerVoiceListenUiLogicTests.cs` | Assertions on `IsListenUiOnAir` and `BridgeLedLit` with fixed UTC clocks. |
| `plugin-tests/run-listen-ui-tests.ps1` | Compiles `TowerVoiceListenUiLogic.dll` + test exe into `plugin-tests/obj/`, runs tests, exits non-zero on failure. |

From `KSCTowerNetwork-dev/`:

```bash
npm run test:plugin-listen-ui
```

Or:

```powershell
.\plugin-tests\run-listen-ui-tests.ps1
```

`build-plugin.ps1` lists `TowerVoiceListenUiLogic.cs` with the rest of
`PluginSrc/`; changing thresholds or grace behavior should update both the
production code and the expectations in `TowerVoiceListenUiLogicTests.cs`.

# Automated tests (IVA COMM radio pure logic)

`TowerCommRadioRxSyncMath` and `TowerCommRadioPersistentValueParsing` in
`TowerCommRadioIvaPure.cs` are covered the same way (no KSP assemblies). This
does **not** replace an in-game IVA test pass; it locks the numeric and parsing
contracts used by `TowerCommRadioRxSync` and `KSCTowerCommRadioPtt`.

| Path | Role |
|------|------|
| `plugin-tests/TowerCommRadioIvaPureTests.cs` | Assertions on smoothing, carrier threshold, level clamp, `ShouldWrite`, and `AsBool` edge cases. |
| `plugin-tests/run-comm-radio-pure-tests.ps1` | Compiles `TowerCommRadioIvaPure.dll` + test exe into `plugin-tests/obj/`, runs tests, exits non-zero on failure. |

From `KSCTowerNetwork-dev/`:

```bash
npm run test:plugin-comm-radio-pure
```
