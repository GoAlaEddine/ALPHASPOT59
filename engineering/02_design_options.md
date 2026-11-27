# Engineering requirements and candidate steering architectures

## Requirements

Must: ESP32 wireless remote control (forward, stop, repeatable left and right), low profile, low cost, reliable original leg motion, compact integrated battery/electronics, no forcing or stalling a coupled leg, realistic visual/kinematic model, serviceable parts. Preserve shell shape and four-legged walking aesthetic. Avoid drilling/cutting original parts where practical; printed replacement parts allowed. One compact servo or additional motor now permitted; more hardware only with clear justification. No home printer assumed. Use off-the-shelf fasteners, metal pins/bushes where needed. Reverse is desired if verified safe. Do not require a phone app installation for first prototype; local web controller is a good default.

## Candidate ranking (provisional, before measurement)

| Option | Mechanism | Extra actuator | Main strength | Main blocker |
|---|---|---|---|---|
| A: selective stride adjustment | Replace/modify an existing crank or leg guide interface; servo sets left/right stride geometry | 1 micro servo | Potentially concealed; retains motor | Need actual linkage topology, space, smooth under-load adjustment and no binding |
| B: differential side drives | Isolate left/right crank drive, retain rods/legs; independent motor speeds | 1 additional motor (or replace shared drive) | Direct command of left/right gait, potentially continuous turning | Requires split shaft/support, packaging and independent drive; leg synchronization/stability |
| C: phase control only | Optical index/phase feedback + motor PWM profile | 0 | Lowest cost, invisible | No proven yaw on this toy; symmetric rigid gait may not turn predictably |
| D: servo-selectable compliance or guide position | Servo biases a small compliant element or fixed guide on one side | 1 | Small changes in stock joints, reversible | Need suitable available travel, lateral forces, and explicit active left/right selection |

A passive rubber sleeve alone is NOT active steering. Do not physically brake a shared leg or shaft. Previously rejected concepts: external friction rocker, lifting/pivot platform. Do not resurrect without user approval.

### A / D: practical design directions to compare

Look for space inside the hip cap or inside the chassis to shift a guide or eccentric interface through a short linkage. A symmetric bellcrank or push-pull linkage could bias opposite sides from one servo if geometry allows. Neutral should restore equal stride; either extreme biases one side. Avoid directly varying a loaded rotating eccentric with a stationary linkage unless bearing/actuation interface is engineered. An adjustable stationary guide may be mechanically easier than a rotating adjustable crank; both require full swept interference and force analysis. Do not assume shorter effective step yields predictable yaw; verify ground contact. Favor removable printed replacement side plate, guide carrier, hub or link rather than cutting the factory part. Use captured metal pin and mechanical stops; keep servo from bearing cyclic walking loads through gears if possible. Start by testing fixed symmetric and fixed asymmetric variants before actuating them.

### B: practical design directions

First inspect gearbox for a common through-axle or molded integral output. If separable, design split bearing-supported coaxial outputs or side gear modules, each driving its own C1/C2 linkage. Compare retaining the stock motor on one side with identical replacement geared motors if speeds cannot be matched. Keep matched crank phases for stable forward gait if feasible. Determine whether phases drift, gait causes rocking, and independent speeds produce useful yaw. Do not prescribe gear dimensions without measured motor/torque and housing.

### Decision method

Score candidates after measurements and proof tests: steering repeatability 25%, packaging/appearance 25%, mechanical reliability 20%, cost 15%, reversibility/fabrication 15%. Reject any design that jams, lifts the whole robot, overheats, lacks a neutral straight state, or requires unconfirmed fabrication. These weights are a proposed default, not user-approved thresholds. Use low-cost static mock-ups and tolerance coupons first. No final CAD selection yet.
