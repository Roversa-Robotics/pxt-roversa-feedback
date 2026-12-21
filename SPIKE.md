# Phase 0 spike — gyro straight-drive in the MakeCode extension

Throwaway branch (`research/phase0-native-spike`). Goal: decide **with
data on a real Roversa** which way to bring the firmware's gyro
straight-drive correction into the extension, before committing to the
`roversa-core` refactor.

Two arms are provided so they can be compared field by field:

| Arm | Where the 50 Hz loop runs | Files | How it's delivered |
|---|---|---|---|
| **A — Native C++** | In C++ (`uBit.i2c`), like the firmware | `spike-native.cpp`, `spike-native.ts`, `spike-native-test.ts` (root) | Built as part of this extension branch |
| **B — TypeScript I2C** | In TypeScript (`pins.i2c*`) | `spikes/fase1-giroscopio-i2c.ts` + `spikes/fase1-receptor-radio.ts` | Pasted into a fresh MakeCode project |

Both read the **same** LSM6 registers, use the **same** 416 Hz / ±500 dps
config and the **same** 17.5 mdps/LSB scale (matching firmware `Imu.cpp`),
and run the **same** 50 Hz (20 ms) loop with the **same** tests (T1 probe,
T2 config, T3 bias, T4 10 s loop, T5a/T5b drive, T6/T7 pacing). The only
difference is the language the loop runs in — which is exactly what we
want to measure.

> V2 only: MakeCode also compiles extension C++ for micro:bit V1 (DAL),
> whose I2C and timer API differ. The native code sits behind
> `#if MICROBIT_CODAL`; on V1 the entry points are empty (only `answer()`
> returns 42).

> API note: the TS arm addresses the IMU at its **7-bit** address (`0x6B`)
> because MakeCode's `pins.i2c*` expect 7-bit; the C++ arm shifts to
> **8-bit** (`0x6B << 1`) because CODAL's `uBit.i2c` expects 8-bit. Both
> are correct for their API.

## What we're comparing

- **Loop period & jitter at a 20 ms target.** The TS spike already saw
  ~24 ms per iteration. Does the native loop hold 20 ms tighter? See the
  `period_us mean/min/max` and the histogram in T4 (and T6/T7).
- **I2C read cost** (`read_us`), **gyro noise** (T3 bias sd), and
  **integrated heading drift** over a fixed window.
- **Driving straight** with vs. without live reads (T5a/T5b), measured on
  the floor as line deviation in mm.

Native C++ is expected to give a tighter loop and heading that tracks the
firmware; the cost is a native build and a simulator fallback. TS is
simpler and runs in the simulator for free; the cost is loop jitter. The
numbers decide.

## Run arm A — native C++

1. Edit `BOARD` and `ROBOT` at the top of `spike-native.cpp`.
2. Push this branch, then in <https://makecode.microbit.org> →
   **Import → Import URL**:
   ```
   https://github.com/Roversa-Robotics/pxt-roversa-feedback#research/phase0-native-spike
   ```
   MakeCode compiles the C++ on its build service (first build is slower).
3. Download the `.hex`, flash, open serial at 115200.
4. On start the display shows **42** → Spike 1 (native C++ runs) PASS.
   - **B** → stationary suite (T1–T4, T6, T7).
   - **Logo (hold)** → cable-free drive suite; unplug during the
     countdown, then reconnect and press **B** to dump the saved lines.
5. Native lines are tagged `F1C|...`.

## Run arm B — TypeScript

Follow the headers in `spikes/fase1-giroscopio-i2c.ts` (paste into a fresh
MakeCode JavaScript project; optionally flash
`spikes/fase1-receptor-radio.ts` to a second micro:bit to capture the
cable-free drive over radio). TS lines are tagged `F1|...` (and `F1R|...`
from the receiver). These files were written but **not yet compiled
against MakeCode** — expect to fix a few real-API errors on first import.

## Findings (fill in — one row per board)

| Board | Arm | T1 whoami | T4 period mean/jitter (us) | T3 bias sd | Drive deviation (mm) | Notes |
|---|---|---|---|---|---|---|
| 2.1.4 | C++ | | | | | |
| 2.1.4 | TS  | | | | | |
| 2.1.6 | C++ | | | | | |
| 2.1.6 | TS  | | | | | |

**Decision (Option A native vs Option B TypeScript), and why:**

## Cleanup

Once the decision is recorded, delete the losing arm and the spike
scaffolding: remove the spike files, revert the `pxt.json` `files` /
`testFiles` changes. Nothing here ships in the real extension.
