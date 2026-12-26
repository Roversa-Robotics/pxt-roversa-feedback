# Phase 0 spike — gyro straight-drive in the MakeCode extension

Throwaway branch (`research/phase0-native-spike`). Goal: decide **with
data on a real Roversa** which way to bring the firmware's gyro
straight-drive correction into the extension, before committing to the
`roversa-core` refactor.

Two arms are provided so they can be compared field by field:

| Arm | Where the 50 Hz loop runs | Files | How it's delivered |
|---|---|---|---|
| **A — Native C++** | In C++ (`uBit.i2c`), like the firmware | `spike-native.cpp`, `spike-native.ts`, `spike-native-test.ts` (root) | Built as part of this extension branch |
| **B — TypeScript I2C** | In TypeScript (`pins.i2c*`) | `fase1-giroscopio-i2c.ts` (root) | Same imported project, `ROLE = 2` |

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
2. In <https://makecode.microbit.org> → **Import → Import URL**:
   ```
   https://github.com/Roversa-Robotics/pxt-roversa-feedback
   ```
   MakeCode's Import URL does not open branches, so the spike lives on
   `main` of this fork (no release tag is cut for it).
   MakeCode compiles the C++ on its build service (first build is slower).
3. Download the `.hex`, flash, open serial at 115200.
4. On start the display shows **42** → Spike 1 (native C++ runs) PASS.
   - **B** → stationary suite (T1–T4, T6, T7).
   - **Logo (hold)** → cable-free drive suite; unplug during the
     countdown. **Plugging the cable back in resets the micro:bit and
     wipes the result**, so at the end the robot sends the numbers over
     radio (group 42) to a second micro:bit running
     `radio-receiver.ts` (`ROLE = 3`, cable plugged into the computer),
     and scrolls the gyro heading ("H" + degrees). If the receiver says
     `FALTAN`, press **B** on the robot *without* the cable to resend.
5. Native lines are tagged `F1C|...`.

## Run arm B — TypeScript

Same imported project. MakeCode only sees files in the repo root and
compiles every test file into one program, so the three spike programs
(`spike-native-test.ts`, `fase1-giroscopio-i2c.ts`, `radio-receiver.ts`)
live together as `testFiles` and **`ROLE` at the top of
`spike-native-test.ts`** picks which one a micro:bit runs:
`1` = robot, C++ arm; `2` = robot, TS arm; `3` = radio receiver. Change
`ROLE`, download, flash; repeat per micro:bit. Edit `BOARD`/`ROBOT` at the
top of `fase1-giroscopio-i2c.ts` for the TS arm. TS lines are tagged
`F1|...`, receiver lines `F1R|...` (same radio names and units for both
arms). Because they are `testFiles`, none of this is compiled for people
who add the extension to their own projects.

Use **one** serial reader per micro:bit (either MakeCode's console or
`screen`, not both, and close other tabs paired over WebUSB): lines from
TS code were garbled too on 25 Dec, so the dropped characters are on the
computer side, not in the C++ arm.

## Findings (fill in — one row per board)

| Board | Arm | T1 whoami | T4 period mean/jitter (us) | T3 bias sd | Drive deviation (mm) | Notes |
|---|---|---|---|---|---|---|
| 2.1.4 (robot A) | C++ | 0x6A @ 0x6B ✅ | 22 540 – 23 996 (`sleep(20)`) | ≈3.8 LSB | spun left (not measured; drive data lost on reset) | 42 ✅, T2 ✅. Logs labelled R1. Battery ran flat afterwards: likely low during these runs, so re-run when charged |
| 2.1.4 (robot B) | C++ | 0x6A @ 0x6B ✅ | still 20 000 (19 961–20 264); driving 19 999 (19 973–20 027) | 15 LSB still (probably touched), 2.9 LSB before drive | T5a (reads): 18 mm left, gyro +10.9°. T5b (no reads): ~13 mm left | read 0.57 ms, 0 I2C errors with motors on. Logs also labelled R1 |
| 2.1.4 (robot B) | TS | 0x6A @ 0x6B ✅ | still 24 000 (all 23.6–24.0 ms, `pause(20)`); driving 23 619 (115 of 127 at ~24 ms) | 2.4 LSB still, 2.6 LSB before drive | T5a (reads): ~30 mm left, gyro +10.9° (dt measured) / +9.3° (dt nominal) | read 0.59 ms, 0 I2C errors |
| 2.1.6 | C++ | | | | | |
| 2.1.6 | TS  | | | | | |

### Notes — 2.1.4, C++ arm, 21 Dec 2026

- **Both Phase 0 gates pass on 2.1.4:** the native block returns 42, and
  extension C++ reaches the LSM6 on `uBit.i2c` (WHO_AM_I 0x6A at 0x6B,
  CTRL3_C/CTRL2_G read back).
- **The ~24 ms loop is not a TypeScript problem.** `uBit.sleep(20)` in
  C++ also gives ~24 ms. The T6 sweep shows sleeps land on a 4 ms grid
  (pause 1 → 4 ms, 6–7 → 8, 11–12 → 12, 13 → 16, 17–19 → 20, 20 → 24):
  pause + I2C read (~0.6 ms) rounded up to the next scheduler tick.
  `sleep(18)` gives 20 ms; `sleep(12)` + `target_wait_us` gives
  19.8–19.9 ms with ~0.1 ms spread. `target_wait_us` alone runs ~0.6 ms
  short (19.4 ms). The TS arm's T6/T7 will show whether `basic.pause(18)`
  gets the same 20 ms.
- Serial logs dropped characters. First seen only on C++ lines, but on
  25 Dec TS lines (receiver) were garbled too, so the cause is most likely
  on the computer side (two readers on one port). The C++ now sends like
  `serial.writeLine` anyway.
- Drive suite result lost on reconnect (reset) → radio added.

### Notes — 2.1.4 robot B, C++ arm, 25 Dec 2026

- **`sleep(20)` sits right on the edge of the 4 ms sleep grid.** On
  robot B it gave 20.0 ms both still (T4, 499 of 500 ≤ 21 ms) and
  driving. On robot A the same code gave ~24 ms (and a 20/24 mix on its
  second run). So it is not the motors: 20 ms of sleep + 0.57 ms of read
  lands on a tick boundary, and which tick wins changes from run to run.
  `sleep(18)` gave ~20 ms on both robots (with a rare 18.2 ms period).
  **Pacing must not rely on `sleep(20)`:** use a deadline (sleep to just
  before the next 20 ms mark, then a short precise wait). `sleep(12)` +
  wait gave 19.80 ms (19.72–19.89) on both robots. `target_wait_us` alone
  runs ~3 % short on both robots (19.42 ms for 20).
- I2C read 566 us mean, 581 max, 0 errors with the servos running.
- Bias 55.6 LSB (≈0.97 dps), sd 2.9 LSB, not moved.
- Rate during the drive: mean +3.6 dps, sd 2.7 dps, range −14.1…+10.5 dps
  (vibration). Integrated heading +10.9° over 3 s (measured dt and nominal
  dt agree). **On the floor it curved left, ~18 mm off the line**, so
  + = counter-clockwise = left on 2.1.4. The two agree: a steady curve of
  0.19 rad over ~190 mm (3 s at 50 %, scaled from 150 mm in 1.5 s at
  80 %) ends ≈ 190 × 0.19 / 2 ≈ 18 mm off. The gyro heading is good
  enough to steer on.
- T5a with reads drifted 18 mm, T5b without reads ~13 mm, both left.
  One run each, by eye, so 5 mm is within run-to-run spread (start
  placement, caster). No sign yet that the I2C reads disturb the servos;
  three runs of each would settle it.
- Robot A's battery went flat after its runs, which fits its spin.
  Battery should not change sleep timing, so its ~24 ms is still most
  likely the grid edge; re-running A charged will tell.
- Still: rate sd 0.05 dps, heading drift 0.2° in 10 s after bias
  correction. The still-run bias sd (15 LSB, range −170…62) is far higher
  than before the drive (2.9): the robot was probably still settling after
  pressing B. Worth adding a ~2 s wait before T3.

### Notes — 2.1.4 robot B, C++ vs TS side by side, 25 Dec 2026

| Measure (robot B, still unless noted) | C++ | TS |
|---|---|---|
| I2C read of Z (mean) | 566 us | 590 us |
| `pause(20)` loop (T4) | 20.0 ms | 24.0 ms |
| `pause(12)` | 12.0 ms | 16.0 ms |
| `pause(17)` / `pause(18)` | 20.0 ms | 20.0 ms |
| wait only (T7) | 19.42 ms | 19.42 ms |
| `pause(12)` + wait (T7) | 19.80 ms (19.72–19.89) | 19.82 ms (19.74–19.88) |
| Gyro bias sd / rate sd still | 2.9 LSB / 0.05 dps | 2.4 LSB / 0.04 dps |
| Heading over the 3 s drive | +10.9° | +10.9° (measured dt) |

- **Same 4 ms grid in both languages.** TS adds roughly half a
  millisecond per iteration, which pushes `pause(20)` (and `pause(12)`)
  over the edge to the next tick. Below the edge (`pause(17)`/`(18)`) and
  with `pause(12)` + wait, TS matches C++ to within 0.02 ms.
- **The gyro sees the same thing in both.** The integrated heading over
  the drive is the same to 0.04° when the measured dt is used.
- **Nominal dt is wrong whenever the loop slips.** In the TS drive the
  loop ran at ~23.6 ms, and integrating with a fixed 20 ms gave +9.3°
  instead of +10.9° (−15 %). **The firmware does exactly this**
  (`Roversa.cpp`: `dt_ms = 20`, `uBit.sleep(dt_ms)`, `heading += rate *
  dt_s`), so if its loop body pushes it past the edge, its heading and
  integral term read ~17 % low. Worth checking the firmware's real
  loop period with a diag build (separate repo).
- Floor drift: C++ 18 mm, TS ~30 mm, both left, with the same gyro
  heading. A difference the gyro does not see is most likely in the start
  placement and measurement, not the language.

**Provisional recommendation on 2.1.4 (pending 2.1.6):** the data gives
native C++ no timing or sensor advantage. What each option still offers:

- **B, TypeScript:** no native build (no compile service, faster
  downloads, easier for MakeCode to review an extension that is TS
  only), and the simulator works with no shims. It needs deadline pacing
  (`pause` to just before the next 20 ms mark, then `control.waitMicros`)
  and measured dt. The cost is porting the PI heading loop (a few dozen
  lines) instead of sharing `roversa-core` with the firmware.
- **A, native C++:** one shared controller with the firmware, as the plan
  wanted, at the cost of the native build and shim layer.

Leaning B, unless sharing the controller code with the firmware matters
more than the simpler build.

**Decision (Option A native vs Option B TypeScript), and why:**

**Option B, TypeScript, without a shared `roversa-core`** (decided by Mari,
25 Dec 2026). On 2.1.4 the native loop gave no timing or sensor
advantage (see the side-by-side table), and TS avoids the native build.
The heading loop is ported to TS from the firmware's `forwardStraight()`
instead of being shared with it.

Must carry into the TS implementation:
- Deadline pacing for the 20 ms loop (`basic.pause` to just before the
  next mark + `control.waitMicros`), never a bare `basic.pause(20)`.
- Integrate heading with the **measured** dt.
- Yaw sign: **2.1.6 not tested** (no board available). The 2.1.6 mounts
  the gyro upside down; the TS code must detect it like the firmware
  does, and someone with a 2.1.6 must test before release.

## Cleanup

Once the decision is recorded, delete the losing arm and the spike
scaffolding: remove the spike files, revert the `pxt.json` `files` /
`testFiles` changes. Nothing here ships in the real extension.
