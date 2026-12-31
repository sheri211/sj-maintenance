const test=require("node:test");
const assert=require("node:assert/strict");
const {normalizeVin,parseMode09Vin}=require("../app/sj-vehicle-identity.js");

const vin="WBA8E9G50GNU12345";
const response="0902\r49 02 01 "+[...vin].map(c=>c.charCodeAt(0).toString(16).padStart(2,"0")).join(" ")+"\r>";

test("normalizes valid VIN and rejects forbidden characters or wrong length",()=>{
 assert.equal(normalizeVin("wba8e9g50gnu12345"),vin);
 assert.equal(normalizeVin("WBA8E9G50GNU1234I"),null);
 assert.equal(normalizeVin("WBA8E9G50GNU1234"),null);
});
test("parses a Mode 09 PID 02 VIN response",()=>{
 const parsed=parseMode09Vin(response);
 assert.equal(parsed.vin,vin);
 assert.equal(parsed.source,"OBD-II Mode 09 PID 02");
});
test("ignores unsupported, malformed and partial responses",()=>{
 assert.equal(parseMode09Vin("NO DATA"),null);
 assert.equal(parseMode09Vin("490201574241"),null);
 assert.equal(parseMode09Vin(""),null);
});
test("does not silently choose between different ECU VIN responses",()=>{
 const other="WVWZZZ1JZXW000001";
 const bytes=value=>[...value].map(c=>c.charCodeAt(0).toString(16).padStart(2,"0")).join("");
 const parsed=parseMode09Vin("490201"+bytes(vin)+"490201"+bytes(other));
 assert.equal(parsed.ambiguous,true);
 assert.deepEqual(parsed.candidates.sort(),[vin,other].sort());
});
test("deduplicates repeated identical ECU responses",()=>{
 const bytes=value=>[...value].map(c=>c.charCodeAt(0).toString(16).padStart(2,"0")).join("");
 const parsed=parseMode09Vin("490201"+bytes(vin)+"490201"+bytes(vin));
 assert.equal(parsed.vin,vin);
});

const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
test("Android bridge allows only the read-only VIN discovery command",()=>{
 const native=fs.readFileSync(path.join(root,"app/src/main/java/com/sj/maintenance/MainActivity.java"),"utf8");
 assert.match(native,/0902/);
 assert.match(native,/operationClass","read_only"/);
});
test("diagnostic sessions require a confirmed vehicle binding",()=>{
 const app=fs.readFileSync(path.join(root,"app/app.js"),"utf8");
 assert.match(app,/if\(!obdVehicleBindingConfirmed\)throw Error/);
 assert.match(app,/async function identifyConnectedVehicle\(\)/);
 assert.match(app,/obdCall\("0902"\)/);
 assert.match(app,/SJVehicleIdentity\.parseMode09Vin/);
 assert.match(app,/if\(!target\.matches\('select\[name="vehicleId"\],#aiVehicle'\)\)return;/);
});
test("vehicle records accept full VIN and reject duplicate VINs",()=>{
 const app=fs.readFileSync(path.join(root,"app/app.js"),"utf8");
 const html=fs.readFileSync(path.join(root,"app/index.html"),"utf8");
 assert.match(app,/data\.vehicles\.some\(v=>SJVehicleIdentity\.normalizeVin\(v\.vin\)===vin\)/);
 assert.match(html,/name="vin" minlength="17" maxlength="17"/);
});
test("offline and platform bundles include the identity resolver",()=>{
 const html=fs.readFileSync(path.join(root,"app/index.html"),"utf8");
 const sw=fs.readFileSync(path.join(root,"app/sw.js"),"utf8");
 const build=fs.readFileSync(path.join(root,"scripts/prepare_web_assets.py"),"utf8");
 assert.match(html,/sj-vehicle-identity\.js/);
 assert.match(sw,/\.\/sj-vehicle-identity\.js/);
 assert.match(build,/sj-vehicle-identity\.js/);
});
