# ESP32 bench integration

The host-tested policy in `control.hpp` produces stop, forward, left and right demands. Steering defaults to unavailable until the selected actuator passes its physical calibration. The board adapter, pin assignments and power-stage tests belong to the measured prototype. A motion demand alone does not energize a pin.

## Controller and rails

Connect the phone to a password-protected local ESP32-C3 access point. Serve one local page with press-and-hold motion buttons, an always-visible stop and a connection indicator. Use an ordered WebSocket for one driving client. After an explicit arm, issue a fresh random nonzero session token. Send a complete command with that token and an increasing sequence every 100 ms while held. Release, touch cancellation, hidden page, socket loss and a second driver taking control each discard the session. The motor task polls the policy and hardware inputs every 10 ms independently of the web server. Acknowledgements report demand, age, fault and index status. The isolated controller has no internet dependency.

Keep a normally open run-enable path and a physical stop accessible under the original shell. Wire the stop to interrupt actuator power or hold driver enable low independently of software. Size its contacts for the measured current. Sense its state on the MCU as well. Pull the H-bridge sleep/enable and inputs to their inactive levels on reset. The driver fault input and power-good supervisor also disable drive. Supply the MCU through a regulated rail and share signal ground. Select voltage conversion after measuring both-AAA operation under load. Reserve a separate regulated servo rail if selected. Protect the original motor from overvoltage, including at full battery charge. Keep the solar cover and allocate its wiring clearance before deciding whether to reuse its electrical output.

A DRV8833 is a dual low-voltage bridge candidate. Its operating supply starts at 2.7 V. Two discharged AAA cells can fall below that under load. Check the actual module’s current-sense wiring, sleep pin, fault pin, thermal path and continuous-current rating. Add local bulk and ceramic decoupling as required by the module and chip documentation. A C3 development board’s USB or regulator input and its 3.3 V rail have different limits. Verify the chosen board schematic before wiring. [TI DRV8833 product and datasheet](https://www.ti.com/product/DRV8833)

## Applying demands

- **Forward** sets both sides to the measured straight setting. Slew motor duty within the validated operating range. Fit the single common-shaft stage first for stock-gait measurements.
- **Left and right, guide or indexed stride** request the two mirrored settings. Bring the drive to the measured unload/park condition, engage the positive seat, and verify position before applying motor torque. During stop or timeout, remove drive and servo torque as the mechanism allows. A retained shoe must remain stable with the servo unpowered.
- **Left and right, split shaft** reduce the inside output speed independently. Count left and right index events if speed matching or neutral phase recovery is needed. A single optical mark gives one phase observation per revolution. Interpolation between marks depends on motor speed. Loss of expected events while commanding motion latches a fault.
- **Stop** disables all motor outputs immediately. Treat invalid commands, stale sequences and wrong-session motion requests as stop. The policy times out at 400 ms after the last valid command. With a 10 ms polling design the firmware budget is under 410 ms plus driver turn-off. Physical coast distance needs measurement.

The MCU starts disarmed after boot, reset or brownout. Clear the physical fault, make a fresh connection if needed and explicitly arm before motion. The adapter must reject malformed messages before calling the policy, route every rejection to stop, serialize requests with the motor task and set all outputs inactive on hardware reset. Reverse drive requires its own mechanism check.

## Bench acceptance

First use an indicator or dummy load for the motor channel. Hold forward, release, then repeat while unplugging the phone link, opening the physical stop, forcing a driver fault and reducing the logic rail through reset. Log oscilloscope or logic-analyzer times at the driver enable pin. Check that an old packet after reconnect cannot restart motion. Next use the stock motor on its measured voltage with a current limit, with feet free, then on the reference floor. Compare startup and walking peaks with device thermal and electrical limits. Record coast distance on the intended floor.

The host test exercises command loss, rejected directions, stale sessions, timer rollover and interlocks. Board timing, radio reliability, actuator torque and brownout waveforms require hardware.
