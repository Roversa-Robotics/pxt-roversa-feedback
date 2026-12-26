/**
 * FASE 1: receptor de radio para fase1-giroscopio-i2c.ts
 * ---------------------------------------------------------------------------
 * Va en una micro:bit APARTE, conectada por USB al computador, que se queda
 * conectada (por eso no se reinicia). Recibe lo que manda el robot
 * al terminar la prueba con motores (y otra vez si se pulsa B en el robot)
 * y lo imprime por serie. Sirve para las dos versiones del spike: la TS
 * (fase1-giroscopio-i2c.ts) y la C++ (spike-native-test.ts); ambas mandan
 * los mismos nombres en las mismas unidades (us, mdps, mdeg, mLSB).
 *
 * CÓMO USARLO
 *   1. Importa el repo en MakeCode y pon ROLE = 3 en spike-native-test.ts.
 *   2. Descarga el .hex en la micro:bit receptora. Esto reemplaza al receptor
 *      de MicroPython que haya en esa placa (tools/radio-receiver del
 *      firmware); ese .hex se puede volver a cargar después.
 *   3. Deja la micro:bit conectada y abre la consola serie (MakeCode "Show
 *      console Device", o en Mac `screen /dev/cu.usbmodemXXXX 115200`).
 *   4. Guarda las líneas que empiezan por F1R|.
 *
 * SALIDA
 *   F1R|<número de serie del robot>|<nombre>=<valor>   un mensaje por línea
 *   F1R|RESUMEN|recibidos=N esperados=M COMPLETO       al llegar "fin"
 *   F1R|RESUMEN|recibidos=N esperados=M FALTAN         si faltó alguno:
 *                                                      pulsa B otra vez en el robot
 * El número de serie identifica al robot; apunta cuál es cuál.
 *
 * NOTAS
 *   - El grupo de radio debe ser el mismo que RADIO_GROUP (C++) y GROUP_R (TS) del robot.
 *   - La radio no confirma la entrega: por eso el robot manda "fin" con el
 *     total y este programa cuenta lo que llegó.
 *   - Sintaxis y tipos revisados con TypeScript y declaraciones de prueba;
 *     no se compiló contra MakeCode.
 * ---------------------------------------------------------------------------
 */

let received = 0
let GROUP = 42

// Arranque: lo llama spike-native-test.ts cuando ROLE = 3.
function startReceiver() {
    radio.setGroup(GROUP)  // igual que en el robot

    radio.onReceivedValue(function (name: string, value: number) {
        const robotSerial = radio.receivedPacket(RadioPacketProperty.SerialNumber)
        if (name == "run") {
            received = 0
            serial.writeLine("F1R|" + robotSerial + "|inicio de una corrida")
            return   // "run" no es un dato: no se cuenta
        }
        if (name == "fin") {
            const verdict = (received >= value) ? "COMPLETO" : "FALTAN"
            serial.writeLine("F1R|RESUMEN|recibidos=" + received + " esperados=" + value + " " + verdict)
            basic.showIcon(received >= value ? IconNames.Yes : IconNames.No)
            return
        }
        received++
        serial.writeLine("F1R|" + robotSerial + "|" + name + "=" + value)
        led.toggle(2, 2)
    })

    serial.writeLine("F1R|listo en el grupo " + GROUP)
    basic.showString("RX")
}
