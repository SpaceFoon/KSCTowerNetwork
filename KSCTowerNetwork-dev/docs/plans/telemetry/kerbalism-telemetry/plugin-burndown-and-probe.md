# 1. Plugin: stock burn-down (Phase 2, no Kerbalism dependency)

Extend [TowerTelemetryPublisher.cs](../../../../PluginSrc/TowerTelemetryPublisher.cs):

```csharp
private static double? ResourceSecondsRemaining(Vessel v, string resourceName)
{
    if (v == null || v.parts == null) return null;
    double amount = 0d, drain = 0d;
    var def = PartResourceLibrary.Instance.GetDefinition(resourceName);
    if (def == null) return null;
    v.GetConnectedResourceTotals(def.id, out amount, out double maxAmount);
    // Drain = sum of negative resource changes per second across active modules.
    // Use the same pattern KSP's stock burn-time UI uses (see ModuleEngines / KSP RuntimeResources).
    drain = ComputeNetDrainPerSecond(v, def.id);
    if (drain <= 1e-6) return null; // Stable or charging — no useful "remaining" number.
    return amount / drain;
}
```

Two new top-level fields on the telemetry frame:

- `fuelSecondsRemaining: number | null` - LiquidFuel seconds at current burn. Null when not burning.
- `ecSecondsRemaining: number | null` - ElectricCharge seconds at current draw. Null when net-positive (charging or stable).

Both null-friendly: nothing renders the field when null. No Kerbalism dependency. Backend zod and TypeScript type updated to match.

# 2. Plugin: Kerbalism namespace migration (Phase 3 prerequisite)

Move existing radiation field. Wire shape change:

```jsonc
// Before
{ "radiation": 0.0042, "radiationAvailable": true }

// After
{ "kerbalismAvailable": true, "kerbalism": { "radiation": 0.0042 } }
```

Backend keeps reading the legacy fields for one release (set both, prefer the new shape on read), then drops them. `TowerWorldInventory.cs` already detects Kerbalism by name (line 206); plumb that detection into the telemetry frame so `kerbalismAvailable` is true from the very first frame (not gated on the radiation probe finding the API).

# 3. Plugin: Kerbalism failure event probe (Phase 3, the headline feature)

Kerbalism exposes part failures via `KERBALISM.API`:

- Static event `OnPartFailure(Part p, string failureKind, string description)` (subscribe with `+=`).
- Polling helper: `KERBALISM.API.GetFailures(Vessel v)` returns `IList<KerbalismFailureRecord>` for currently-failed parts (varies by Kerbalism version — probe defensively).

Probe reflection lives next to the radiation probe in `TowerTelemetryPublisher.cs`. Subscribe once per flight scene; unsubscribe on `OnDestroy`. On callback:

```csharp
private void OnKerbalismPartFailure(object kerbalismFailureArg)
{
    // Reflect the (Part, kind, description) tuple defensively.
    var v = FlightGlobals.ActiveVessel;
    if (v == null || string.IsNullOrEmpty(TowerModSettings.SessionId)) return;

    StartCoroutine(PostFailureAlert(new {
        sessionId = TowerModSettings.SessionId,
        kind,                                   // "engine" | "rcs" | "controlsurface" | "reactionwheel" | …
        partTitle = part != null ? part.partInfo.title : "",
        description,
        flightTimeSec = v.missionTime,
        atRadarAlt = v.radarAltitude,
        atSurfaceSpeed = v.srfSpeed,
        crewOnBoard = v.GetCrewCount(),
    }));
}
```

POSTed to a new endpoint (Component 4). Falls back to a queued retry on network error so a failure during a 1-second backend hiccup still surfaces.
