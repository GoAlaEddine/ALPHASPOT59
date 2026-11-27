// ESP32-compatible control policy for bench integration. No GPIO or actuator calibration is assumed.
#pragma once
#include <cstdint>

namespace alpha2059 {
enum class Motion : std::uint8_t { stop, forward, left, right };
struct Interlocks {
    bool local_run_permit;
    bool power_ok;
    bool driver_ok;
    bool connected;
    bool ready() const { return local_run_permit && power_ok && driver_ok && connected; }
};

class Control {
public:
    static constexpr std::uint32_t timeout_ms = 400;

    // The transport assigns a fresh nonzero session token on explicit arming.
    bool arm(std::uint64_t new_token, std::uint32_t now, Interlocks io) {
        stop();
        if (!io.ready() || new_token == 0) return false;
        token_ = new_token;
        last_command_ms_ = now;
        return true;
    }

    void stop() {
        demand_ = Motion::stop;
        token_ = 0;
        sequence_ = 0;
    }

    void tick(std::uint32_t now, Interlocks io) {
        if (!io.ready() || (token_ && now - last_command_ms_ >= timeout_ms)) stop();
    }

    // A held control sends a complete fresh demand on each tick of the phone's heartbeat.
    bool command(std::uint64_t token, std::uint32_t seq, Motion motion, std::uint32_t now,
                 Interlocks io, bool steering_calibrated) {
        tick(now, io);
        if (motion == Motion::stop) { stop(); return true; }
        const bool turn = motion == Motion::left || motion == Motion::right;
        if (!token_ || token != token_ || seq <= sequence_ ||
            (motion != Motion::forward && !(turn && steering_calibrated))) {
            stop();
            return false;
        }
        sequence_ = seq;
        last_command_ms_ = now;
        demand_ = motion;
        return true;
    }

    Motion demand() const { return demand_; }
    bool armed() const { return token_ != 0; }

private:
    Motion demand_ = Motion::stop;
    std::uint64_t token_ = 0;
    std::uint32_t sequence_ = 0, last_command_ms_ = 0;
};
}  // namespace alpha2059
