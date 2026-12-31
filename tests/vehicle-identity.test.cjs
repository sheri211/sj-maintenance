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
