const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../app/sj-odometer.js"),"utf8");
function api(){const window={};vm.runInNewContext(source,{window,Number,Object,RegExp});return window.SJODOMETER;}
test("decodes SAE J1979 PID A6 as four-byte value in 0.1 km",()=>{
 const value=api().parsePidA6("41 A6 00 01 E2 40");
 assert.equal(value.kilometres,12345.6);
 assert.equal(value.unit,"km");
 assert.equal(value.source,"obd-ii-sae-j1979");
});
test("rejects unsupported, malformed, missing and ambiguous ECU responses",()=>{
 const parse=api().parsePidA6;
 for(const raw of [null,"NO DATA","7F 01 12","41 A6 00 01","41 A6 00 01 E2 40 41 A6 00 01 E2 41"])assert.equal(parse(raw),null);
});
test("rejects implausible readings",()=>{
 assert.equal(api().parsePidA6("41A6FFFFFFFF"),null);
});
