#include "pxt.h"
#include <stdio.h>
#include <math.h>
#include <string.h>

/*
 * Phase 0 spike -- NATIVE C++ counterpart of spikes/fase1-giroscopio-i2c.ts
 * -------------------------------------------------------------------------
 * Same questions, same LSM6 registers, same 50 Hz loop as the TypeScript
 * spike, but the sampling loop runs in native C++ instead of TypeScript.
 * The point of running both is to compare, on real hardware:
 *   - loop period and jitter at a 20 ms (50 Hz) target, and
 *   - whether a native loop holds the period tighter than the TS loop
 *     (the TS spike saw ~24 ms for a 20 ms target).
 *
 * All register values, addresses and the dps/LSB scale match the firmware
 * (roversa-new-firmware/firmware-cpp/source/Imu.cpp, 3.2.x) and the TS
 * spike, so the two logs line up field by field.
 *
 * Output is written straight to USB serial (115200) from C++ so the timing
 * is not distorted by crossing into TypeScript. Lines are tagged "F1C|"
 * (C++) to tell them apart from the TS spike's "F1|" lines.
 *
 * Units note: to avoid floating-point printf on the target, every measured
 * quantity is logged as an INTEGER in an explicit small unit:
 *   period/read durations -> microseconds (us)
 *   gyro rate             -> milli-dps (mdps)   [divide by 1000 for dps]
 *   heading               -> milli-degrees (mdeg)
 *   bias / noise          -> milli-LSB (mLSB)   [divide by 1000 for LSB]
 *
 * This file is throwaway and is only wired into pxt.json on the
 * research/phase0-native-spike branch. See SPIKE.md.
 */

using namespace pxt;

namespace roversaspike {

#if MICROBIT_CODAL
    // Everything below needs CODAL (micro:bit V2). MakeCode also compiles
    // extension C++ for V1 (DAL), whose I2C/timer API differs, so the V1
    // build only gets the empty entry points at the bottom of this file.

    // ---- Edit these before building for each robot ----------------------
    static const char *BOARD = "2.1.4";   // 2.1.2, 2.1.4, 2.1.6W or 2.1.6J
    static const char *ROBOT = "R1";      // robot name or number
    // ---------------------------------------------------------------------

    static const uint8_t ADDR_B        = 0x6B; // SA0 = VDD (Roversa default)
    static const uint8_t ADDR_A        = 0x6A; // SA0 = GND
    static const uint8_t REG_WHO_AM_I  = 0x0F;
    static const uint8_t REG_CTRL2_G   = 0x11;
    static const uint8_t REG_CTRL3_C   = 0x12;
    static const uint8_t REG_OUTZ_L_G  = 0x26; // matches Imu.cpp (OUTX_L_G + 4)
    static const uint8_t CTRL3_C_VALUE = 0x44; // BDU=1, IF_INC=1
    static const uint8_t CTRL2_G_VALUE = 0x64; // 416 Hz, +/-500 dps

    // 17.5 mdps per LSB at +/-500 dps, expressed as micro-dps per LSB so
    // rate*LSB stays in integer milli-dps after dividing by 1000.
    static const int UDPS_PER_LSB = 17500; // micro-dps / LSB

    static const int LOOP_MS       = 20;    // 50 Hz, like the firmware
    static const int BIAS_SAMPLES  = 500;
    static const int BIAS_DELAY_MS = 3;
    static const int LOOP_TEST_MS  = 10000; // T4: 10 s
    static const int DRIVE_MS      = 3000;  // T5: 3 s per run
    static const int DRIVE_SPEED_PCT = 50;
    static const int DRIVE_COUNTDOWN_S = 8;

    static uint8_t gyroAddr = 0;
    static int     gyroBias = 0;     // mean Z offset in LSB (integer)
    static int     i2cErrors = 0;

    // In-memory save for the cable-free drive test (dumped on button B).
    static const int MAX_SAVED = 48;
    static char savedLines[MAX_SAVED][120];
    static int  savedCount = 0;
    static bool saving = false;

    // Numbers of the last 50 Hz loop and bias run, read from TS by index
    // (driveResult) so the drive suite can send them over radio: the
    // micro:bit resets when the USB cable is plugged back in, which wipes
    // savedLines. Order must match RESULT_NAMES in spike-native-test.ts.
    enum {
        R_N, R_PER_MEAN, R_PER_MIN, R_PER_MAX,
        R_H21, R_H22, R_H23, R_H25, R_H30, R_HOVER,
        R_RD_MEAN, R_RD_MAX, R_ERRS,
        R_RATE_MEAN, R_RATE_SD, R_RATE_MIN, R_RATE_MAX,
        R_HEAD_MEAS, R_HEAD_NOM,
        R_BIAS, R_BIAS_SD, R_MOVED,
        R_COUNT
    };
    static int results[R_COUNT];

    // ---- serial + logging ------------------------------------------------

    static void emitLine(const char *tag, const char *body)
    {
        char line[160];
        snprintf(line, sizeof(line), "F1C|%s|%s|%s|%s", BOARD, ROBOT, tag, body);
        // Same call as MakeCode's serial.writeLine (default mode, one
        // send per line): the explicit SYNC_SLEEP sends dropped characters.
        char out[164];
        snprintf(out, sizeof(out), "%s\r\n", line);
        uBit.serial.send(ManagedString(out));
        if (saving && savedCount < MAX_SAVED)
        {
            strncpy(savedLines[savedCount], line, sizeof(savedLines[0]) - 1);
            savedLines[savedCount][sizeof(savedLines[0]) - 1] = 0;
            savedCount++;
        }
    }

    // ---- I2C (identical pattern to Imu.cpp) ------------------------------

    static int readReg(uint8_t address7, uint8_t reg, uint8_t &value)
    {
        uint16_t addr8 = (uint16_t)address7 << 1;
        int rc = uBit.i2c.write(addr8, &reg, 1, /*repeated*/ true);
        if (rc != DEVICE_OK) { i2cErrors++; return rc; }
        rc = uBit.i2c.read(addr8, &value, 1, /*repeated*/ false);
        if (rc != DEVICE_OK) i2cErrors++;
        return rc;
    }

    static int writeReg(uint8_t address7, uint8_t reg, uint8_t value)
    {
        uint16_t addr8 = (uint16_t)address7 << 1;
        uint8_t buf[2] = { reg, value };
        return uBit.i2c.write(addr8, buf, 2, /*repeated*/ false);
    }

    static int16_t readZ()
    {
        uint16_t addr8 = (uint16_t)gyroAddr << 1;
        uint8_t  buf[2] = { 0, 0 };
        uint8_t  reg = REG_OUTZ_L_G;
        int rc = uBit.i2c.write(addr8, &reg, 1, true);
        if (rc != DEVICE_OK) { i2cErrors++; return 0; }
        rc = uBit.i2c.read(addr8, buf, 2, false);
        if (rc != DEVICE_OK) { i2cErrors++; return 0; }
        return (int16_t)((uint16_t)buf[1] << 8 | (uint16_t)buf[0]);
    }

    static bool isGyroId(uint8_t id) { return id == 0x6A || id == 0x6C; }

    // ---- T1: probe -------------------------------------------------------

    static bool testProbe()
    {
        char b[96];
        uint8_t id = 0;
        readReg(ADDR_B, REG_WHO_AM_I, id);
        snprintf(b, sizeof(b), "addr=0x6B whoami=0x%02X", id);
        emitLine("T1", b);
        if (isGyroId(id)) { gyroAddr = ADDR_B; emitLine("T1", "PASS addr=0x6B"); return true; }

        readReg(ADDR_A, REG_WHO_AM_I, id);
        snprintf(b, sizeof(b), "addr=0x6A whoami=0x%02X", id);
        emitLine("T1", b);
        if (isGyroId(id)) { gyroAddr = ADDR_A; emitLine("T1", "PASS addr=0x6A"); return true; }

        gyroAddr = 0;
        emitLine("T1", "FAIL no LSM6 answered");
        return false;
    }

    // ---- T2: configure + read back --------------------------------------

    static bool testConfig()
    {
        int w1 = writeReg(gyroAddr, REG_CTRL3_C, CTRL3_C_VALUE);
        int w2 = writeReg(gyroAddr, REG_CTRL2_G, CTRL2_G_VALUE);
        uBit.sleep(20);
        uint8_t r3 = 0, r2 = 0;
        readReg(gyroAddr, REG_CTRL3_C, r3);
        readReg(gyroAddr, REG_CTRL2_G, r2);
        bool ok = (r3 == CTRL3_C_VALUE) && (r2 == CTRL2_G_VALUE);
        char b[128];
        snprintf(b, sizeof(b), "%s write_rc=%d,%d CTRL3_C=0x%02X(exp 0x%02X) CTRL2_G=0x%02X(exp 0x%02X)",
                 ok ? "PASS" : "FAIL", w1, w2, r3, CTRL3_C_VALUE, r2, CTRL2_G_VALUE);
        emitLine("T2", b);
        return ok;
    }

    // ---- T3: bias (robot held still) ------------------------------------

    static void testBias()
    {
        long sum = 0;
        double sumSq = 0;
        int mn = 100000, mx = -100000;
        int errs0 = i2cErrors;
        uint64_t t0 = system_timer_current_time_us();
        for (int i = 0; i < BIAS_SAMPLES; i++)
        {
            int z = readZ();
            sum += z;
            sumSq += (double)z * z;
            if (z < mn) mn = z;
            if (z > mx) mx = z;
            uBit.sleep(BIAS_DELAY_MS);
        }
        uint64_t dur = system_timer_current_time_us() - t0;
        double mean = (double)sum / BIAS_SAMPLES;
        double var = sumSq / BIAS_SAMPLES - mean * mean;
        if (var < 0) var = 0;
        double sd = sqrt(var);
        gyroBias = (int)(mean + (mean >= 0 ? 0.5 : -0.5));
        bool moved = (mx - mn) > 400;
        results[R_BIAS] = (int)(mean * 1000);
        results[R_BIAS_SD] = (int)(sd * 1000);
        results[R_MOVED] = moved ? 1 : 0;
        char b[160];
        snprintf(b, sizeof(b),
                 "n=%d bias_mLSB=%ld sd_mLSB=%ld min=%d max=%d dur_ms=%ld errs=%d%s",
                 BIAS_SAMPLES, (long)(mean * 1000), (long)(sd * 1000), mn, mx,
                 (long)(dur / 1000), i2cErrors - errs0, moved ? " WARN_MOVED" : "");
        emitLine("T3", b);
    }

    // ---- 50 Hz sampling loop (T4 still, T5 with motors) -----------------

    static void sampleLoop(const char *tag, int durationMs)
    {
        int errs0 = i2cErrors;
        uint64_t start = system_timer_current_time_us();
        uint64_t tPrev = 0;
        int n = 0;
        long dtSum = 0; uint64_t dtMin = 1000000000ULL, dtMax = 0;
        int b21 = 0, b22 = 0, b23 = 0, b25 = 0, b30 = 0, bOver = 0;
        long rdSum = 0; uint64_t rdMax = 0;
        long rateSum = 0; double rateSumSq = 0; int rMin = 1000000, rMax = -1000000;
        double headMeas = 0; // milli-degrees, dt measured
        double headNom = 0;  // milli-degrees, dt nominal (like firmware)

        while (system_timer_current_time_us() - start < (uint64_t)durationMs * 1000)
        {
            uint64_t t0 = system_timer_current_time_us();
            int z = readZ();
            uint64_t t1 = system_timer_current_time_us();
            // milli-dps = (z - bias) * UDPS_PER_LSB / 1000
            int rate_mdps = (int)(((long)(z - gyroBias) * UDPS_PER_LSB) / 1000);
            rateSum += rate_mdps;
            rateSumSq += (double)rate_mdps * rate_mdps;
            if (rate_mdps < rMin) rMin = rate_mdps;
            if (rate_mdps > rMax) rMax = rate_mdps;
            uint64_t rd = t1 - t0;
            rdSum += (long)rd;
            if (rd > rdMax) rdMax = rd;
            if (n > 0)
            {
                uint64_t dt = t0 - tPrev;
                dtSum += (long)dt;
                if (dt < dtMin) dtMin = dt;
                if (dt > dtMax) dtMax = dt;
                if (dt <= 21000) b21++;
                else if (dt <= 22000) b22++;
                else if (dt <= 23000) b23++;
                else if (dt <= 25000) b25++;
                else if (dt <= 30000) b30++;
                else bOver++;
                // heading += rate(dps) * dt(s) ; in milli-deg: mdps * dt_us / 1e6
                headMeas += (double)rate_mdps * (double)dt / 1000000.0;
            }
            headNom += (double)rate_mdps * LOOP_MS / 1000.0;
            tPrev = t0;
            n++;
            uBit.sleep(LOOP_MS);
        }

        int m = n > 1 ? n - 1 : 1;
        long rMean = rateSum / (n > 0 ? n : 1);
        double rVar = rateSumSq / (n > 0 ? n : 1) - (double)rMean * rMean;
        if (rVar < 0) rVar = 0;
        long rSd = (long)sqrt(rVar);
        results[R_N] = n;
        results[R_PER_MEAN] = (int)(dtSum / m);
        results[R_PER_MIN] = (int)dtMin;
        results[R_PER_MAX] = (int)dtMax;
        results[R_H21] = b21; results[R_H22] = b22; results[R_H23] = b23;
        results[R_H25] = b25; results[R_H30] = b30; results[R_HOVER] = bOver;
        results[R_RD_MEAN] = (int)(rdSum / (n > 0 ? n : 1));
        results[R_RD_MAX] = (int)rdMax;
        results[R_ERRS] = i2cErrors - errs0;
        results[R_RATE_MEAN] = (int)rMean;
        results[R_RATE_SD] = (int)rSd;
        results[R_RATE_MIN] = rMin;
        results[R_RATE_MAX] = rMax;
        results[R_HEAD_MEAS] = (int)headMeas;
        results[R_HEAD_NOM] = (int)headNom;
        char b[200];
        snprintf(b, sizeof(b),
                 "n=%d period_us mean=%ld min=%ld max=%ld hist(<=21,22,23,25,30,>30)=%d,%d,%d,%d,%d,%d",
                 n, dtSum / m, (long)dtMin, (long)dtMax, b21, b22, b23, b25, b30, bOver);
        emitLine(tag, b);
        snprintf(b, sizeof(b), "read_us mean=%ld max=%ld errs=%d",
                 rdSum / (n > 0 ? n : 1), (long)rdMax, i2cErrors - errs0);
        emitLine(tag, b);
        snprintf(b, sizeof(b),
                 "rate_mdps mean=%ld sd=%ld min=%d max=%d head_mdeg dt_meas=%ld dt_nom=%ld",
                 rMean, rSd, rMin, rMax, (long)headMeas, (long)headNom);
        emitLine(tag, b);
    }

    // ---- T6/T7: how long does each pause really take? -------------------

    static void measurePause(int pauseMs, int iterations)
    {
        uint64_t tPrev = 0; long sum = 0; uint64_t mn = 1000000000ULL, mx = 0;
        for (int i = 0; i <= iterations; i++)
        {
            uint64_t t0 = system_timer_current_time_us();
            readZ();
            if (i > 0)
            {
                uint64_t dt = t0 - tPrev;
                sum += (long)dt;
                if (dt < mn) mn = dt;
                if (dt > mx) mx = dt;
            }
            tPrev = t0;
            uBit.sleep(pauseMs);
        }
        char b[128];
        snprintf(b, sizeof(b), "pause_ms=%d period_us mean=%ld min=%ld max=%ld",
                 pauseMs, sum / iterations, (long)mn, (long)mx);
        emitLine("T6", b);
    }

    static void measurePaced(bool mixed, int iterations)
    {
        uint64_t targetUs = (uint64_t)LOOP_MS * 1000;
        uint64_t tPrev = 0; long sum = 0; uint64_t mn = 1000000000ULL, mx = 0; int late = 0;
        for (int i = 0; i <= iterations; i++)
        {
            uint64_t t0 = system_timer_current_time_us();
            readZ();
            if (i > 0)
            {
                uint64_t dt = t0 - tPrev;
                sum += (long)dt;
                if (dt < mn) mn = dt;
                if (dt > mx) mx = dt;
            }
            tPrev = t0;
            if (mixed) uBit.sleep(12);
            int64_t remaining = (int64_t)(t0 + targetUs) - (int64_t)system_timer_current_time_us();
            if (remaining > 0) target_wait_us((uint64_t)remaining);
            else late++;
        }
        char b[128];
        snprintf(b, sizeof(b), "%s period_us mean=%ld min=%ld max=%ld late=%d",
                 mixed ? "mixed(sleep12+wait)" : "wait(target_wait_us)",
                 sum / iterations, (long)mn, (long)mx, late);
        emitLine("T7", b);
    }

    static void pauseSweep()
    {
        // Same list as the TS spike so T6 compares line by line.
        int pauses[] = { 1, 5, 6, 7, 11, 12, 13, 17, 18, 19, 20, 24 };
        emitLine("T6", "pause sweep (60 reads each)");
        for (unsigned k = 0; k < sizeof(pauses) / sizeof(pauses[0]); k++)
            measurePause(pauses[k], 60);
        emitLine("T7", "100 reads per method, target 20 ms");
        measurePaced(false, 100);
        measurePaced(true, 100);
    }

    // ---- motors (same convention as roversa.ts: left +, right mirrored) --

    static void motorsForward()
    {
        int delta = 90 * DRIVE_SPEED_PCT / 100;
        uBit.io.P1.setServoValue(90 + delta);
        uBit.io.P2.setServoValue(90 - delta);
    }

    static void motorsStop()
    {
        uBit.io.P1.setAnalogValue(0);
        uBit.io.P2.setAnalogValue(0);
    }

    static bool ensureReady()
    {
        if (!testProbe()) return false;
        if (!testConfig()) return false;
        return true;
    }
#endif // MICROBIT_CODAL

    // ---- exported entry points ------------------------------------------

    /*
     * Spike 1: a trivial native block. If a Roversa shows 42, the native
     * C++ toolchain through MakeCode works end to end.
     */
    //%
    int answer() { return 42; }

    /*
     * Stationary suite (robot flat, still, motors off): T1 probe, T2
     * configure, T3 bias, T4 10 s @ 50 Hz, T6/T7 pacing sweep.
     */
    //%
    void stationarySuite()
    {
#if MICROBIT_CODAL
        i2cErrors = 0;
        emitLine("RUN", "stationary suite: robot flat, still, motors off");
        bool ok = ensureReady();
        if (ok)
        {
            testBias();
            emitLine("T4", "10 s @ 50 Hz, sleep 20 ms");
            sampleLoop("T4", LOOP_TEST_MS);
            pauseSweep();
        }
        emitLine("RUN", ok ? "stationary done (T1 and T2 passed)"
                           : "stationary done (T1 or T2 FAILED)");
#endif
    }

    /*
     * Cable-free drive suite: countdown so the cable can be unplugged,
     * then T3 bias, T5a drive 3 s WITH 50 Hz reads, T5b drive 3 s WITHOUT
     * reads. Lines are saved in memory; reconnect and call dumpSaved().
     */
    //%
    void driveSuite()
    {
#if MICROBIT_CODAL
        savedCount = 0;
        saving = true;
        i2cErrors = 0;
        memset(results, 0, sizeof(results));
        emitLine("RUN", "drive suite, cable-free; result saved in memory");
        if (!ensureReady())
        {
            emitLine("RUN", "cannot continue: T1 or T2 failed");
            saving = false;
            return;
        }
        char b[96];
        snprintf(b, sizeof(b), "countdown %d s: unplug cable and set the robot down", DRIVE_COUNTDOWN_S);
        emitLine("RUN", b);
        for (int s = DRIVE_COUNTDOWN_S; s > 0; s--) uBit.sleep(1000);
        testBias();
        uBit.sleep(1000);

        emitLine("T5a", "drive 3 s WITH 50 Hz reads");
        motorsForward();
        sampleLoop("T5a", DRIVE_MS);
        motorsStop();
        uBit.sleep(3000); // time to bring the robot back to the start line

        emitLine("T5b", "drive 3 s WITHOUT reads");
        motorsForward();
        uBit.sleep(DRIVE_MS);
        motorsStop();
        emitLine("T5b", "done; compare vs T5a (line deviation, mm and side)");
        emitLine("RUN", "drive done; reconnect cable and press B to dump");
        saving = false;
#endif
    }

    /* Dump the saved drive-suite lines over serial. */
    //%
    void dumpSaved()
    {
#if MICROBIT_CODAL
        char b[64];
        snprintf(b, sizeof(b), "dump of %d saved lines", savedCount);
        emitLine("RUN", b);
        for (int i = 0; i < savedCount; i++)
        {
            char out[164];
            snprintf(out, sizeof(out), "%s\r\n", savedLines[i]);
            uBit.serial.send(ManagedString(out));
            uBit.sleep(5);
        }
        savedCount = 0;
#endif
    }

    /* How many saved lines are waiting (so TS knows whether to dump). */
    //%
    int savedPending()
    {
#if MICROBIT_CODAL
        return savedCount;
#else
        return 0;
#endif
    }

    /* Number i of the last loop/bias run (see the enum at the top). */
    //%
    int driveResult(int i)
    {
#if MICROBIT_CODAL
        if (i < 0 || i >= R_COUNT) return 0;
        return results[i];
#else
        return 0;
#endif
    }

    /* How many numbers driveResult can return. */
    //%
    int driveResultCount()
    {
#if MICROBIT_CODAL
        return R_COUNT;
#else
        return 0;
#endif
    }
}
