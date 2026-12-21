/**
 * Phase 0 native spike -- TypeScript shim layer.
 *
 * Links each function to its C++ implementation in spike-native.cpp via
 * `//% shim=roversaspike::<name>`. On hardware the C++ runs; in the
 * MakeCode simulator the TypeScript body runs as the fallback (there is
 * no IMU in the simulator, so the suites just report that).
 *
 * Throwaway: only in pxt.json on the research/phase0-native-spike branch.
 */
namespace roversaspike {
    //% shim=roversaspike::answer
    export function answer(): number {
        return 42; // simulator fallback
    }

    //% shim=roversaspike::stationarySuite
    export function stationarySuite(): void {
        serial.writeLine("F1C|SIM|-|RUN|no IMU in simulator (stationary)");
    }

    //% shim=roversaspike::driveSuite
    export function driveSuite(): void {
        serial.writeLine("F1C|SIM|-|RUN|no IMU in simulator (drive)");
    }

    //% shim=roversaspike::dumpSaved
    export function dumpSaved(): void {
        serial.writeLine("F1C|SIM|-|RUN|nothing saved in simulator");
    }

    //% shim=roversaspike::savedPending
    export function savedPending(): number {
        return 0; // simulator fallback
    }

    //% shim=roversaspike::driveResult
    export function driveResult(i: number): number {
        return 0; // simulator fallback
    }

    //% shim=roversaspike::driveResultCount
    export function driveResultCount(): number {
        return 0; // simulator fallback
    }
}
