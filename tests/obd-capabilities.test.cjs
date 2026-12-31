const test=require("node:test");
const assert=require("node:assert/strict");
const {parseSupportBitmap,discoverSupportedPids,decodeKnownPid}=require("../app/sj-obd-capabilities.js");
function bitmap(base,pids){
 let mask=0;for(const pid of pids){const bit=pid-base-1;if(bit>=0&&bit<32)mask=(mask|(1<<(31-bit)))>>>0}
 return "41"+base.toString(16).padStart(2,"0")+mask.toString(16).padStart(8,"0");
}
test("decodes the 32-bit supported PID bitmap with correct bit order",()=>{
 const response=bitmap(0x00,[0x01,0x03,0x04,0x0C,0x0D,0x20]);
 const parsed=parseSupportBitmap(response,0x00);
 assert.deepEqual(parsed.supported,[0x01,0x03,0x04,0x0C,0x0D,0x20]);
 assert.equal(parsed.next,true);
});
test("walks only advertised PID ranges",()=>{
 const responses={"00":bitmap(0x00,[0x01,0x0C,0x20]),"20":bitmap(0x20,[0x21,0x2F])};
 const result=discoverSupportedPids(responses);
 assert.deepEqual(result.pids,[0x01,0x0C,0x20,0x21,0x2F]);
 assert.equal(result.ranges.length,2);
});
test("does not decode a PID that is absent or has a truncated response",()=>{
 assert.equal(decodeKnownPid("NO DATA",0x0C),null);
 assert.equal(decodeKnownPid("410C1A",0x0C),null);
});
test("decodes known generic values with their SAE formulas",()=>{
 assert.equal(decodeKnownPid("410C1AF8",0x0C),null); // RPM is already handled by the primary live monitor.
 assert.equal(decodeKnownPid("410642",0x06).value,(0x42-128)*100/128);
 assert.equal(decodeKnownPid("41421F40",0x42).value,8.0);
 assert.equal(decodeKnownPid("415C5A",0x5C).value,50);
});

const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
test("app scans ECU support bitmaps before requesting extended PIDs",()=>{
 const app=fs.readFileSync(path.join(root,"app/app.js"),"utf8");
 const html=fs.readFileSync(path.join(root,"app/index.html"),"utf8");
 const native=fs.readFileSync(path.join(root,"app/src/main/java/com/sj/maintenance/MainActivity.java"),"utf8");
 assert.match(app,/obdCall\("01"\+range\)/);
 assert.match(app,/knownSupportedPids\(obdSupportedPidList\)/);
 assert.match(app,/obdVehicleBindingConfirmed/);
 assert.match(html,/id="scanSupportedPids"/);
 assert.match(html,/id="readSupportedPids"/);
 assert.match(native,/0100\|0120\|0140\|0160\|0180\|01A0\|01C0\|01E0/);
});
test("PWA and platform asset builder include capability module",()=>{
 const html=fs.readFileSync(path.join(root,"app/index.html"),"utf8");
 const sw=fs.readFileSync(path.join(root,"app/sw.js"),"utf8");
 const build=fs.readFileSync(path.join(root,"scripts/prepare_web_assets.py"),"utf8");
 assert.match(html,/sj-obd-capabilities\.js/);
 assert.match(sw,/\.\/sj-obd-capabilities\.js/);
 assert.match(build,/sj-obd-capabilities\.js/);
});
