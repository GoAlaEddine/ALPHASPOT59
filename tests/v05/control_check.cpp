#include "../../firmware/v05/control.hpp"
#include <cassert>
#include <cstdio>
using namespace alpha2059;

int main() {
    Control c;
    Interlocks io{true,true,true,true};
    constexpr unsigned token=110;
    assert(!c.armed() && c.demand()==Motion::stop);
    assert(!c.command(token,1,Motion::forward,0,io,false));
    assert(c.arm(token,0,io));
    assert(c.command(token,1,Motion::forward,1,io,false));
    c.tick(400,io);
    assert(c.demand()==Motion::forward);
    c.tick(401,io);
    assert(!c.armed() && c.demand()==Motion::stop);
    assert(!c.command(token,2,Motion::forward,402,io,false));
    assert(c.arm(111,403,io));
    assert(!c.command(token,2,Motion::forward,404,io,false));
    assert(c.arm(112,405,io));
    assert(!c.command(112,1,Motion::left,406,io,false));
    assert(c.arm(113,407,io));
    assert(c.command(113,1,Motion::left,408,io,true));
    assert(c.command(113,2,Motion::right,409,io,true));
    assert(!c.command(113,2,Motion::forward,410,io,true));
    assert(!c.armed());
    for(int i=0;i<4;i++){
        const unsigned session=200+i;
        assert(c.arm(session,500,io));
        assert(c.command(session,1,Motion::forward,501,io,false));
        auto blocked=io;
        if(i==0)blocked.local_run_permit=false;
        if(i==1)blocked.power_ok=false;
        if(i==2)blocked.driver_ok=false;
        if(i==3)blocked.connected=false;
        c.tick(502,blocked);
        assert(c.demand()==Motion::stop && !c.armed());
        assert(!c.arm(session+20,504,blocked));
        c.tick(505,io);
        assert(!c.armed());
    }
    assert(c.arm(301,0xffffff00u,io));
    assert(c.command(301,1,Motion::forward,0xffffff01u,io,false));
    c.tick(0x90u,io);
    assert(c.armed());
    c.tick(0x91u,io);
    assert(!c.armed());
    assert(c.arm(302,1000,io));
    assert(!c.command(302,1,static_cast<Motion>(250),1001,io,true));
    assert(c.arm(303,1002,io));
    assert(c.command(303,1,Motion::forward,1003,io,false));
    assert(c.command(99,0,Motion::stop,1004,io,false));
    assert(!c.armed() && c.demand()==Motion::stop);
    puts("PASS: boot, stop, freshness, timeout, directional gating, four interlocks and 32-bit timer rollover.");
}
