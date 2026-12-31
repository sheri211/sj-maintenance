const test=require("node:test");
const assert=require("node:assert/strict");
const access=require("../app/sj-vehicle-access.js");
const now=Date.parse("2026-12-31T12:00:00.000Z");
const fresh="2026-12-31T11:59:30.000Z";
const obd={sourceId:"obd-1",transport:"bluetooth_classic",sourceKind:"obd_ecu",connected:true,protocolReady:true,readOnly:true,supportedSignals:["odometer_km","engine_rpm","coolant_temp_c"],lastSeenAt:fresh,vehicleId:"car-1"};
const gps={sourceId:"gps-1",transport:"gps",sourceKind:"phone_gps",connected:true,supportedSignals:["vehicle_speed_kmh","trip_distance_km","odometer_km"],lastSeenAt:fresh,vehicleId:"car-1"};
const headunit={sourceId:"stereo-1",transport:"bluetooth_classic",sourceKind:"head_unit",connected:true,protocolReady:true,readOnly:true,supportedSignals:["odometer_km","engine_rpm"],lastSeenAt:fresh,vehicleId:"car-1"};
const oem={sourceId:"oem-1",transport:"oem_cloud",sourceKind:"oem_telematics",connected:true,accountLinked:true,userConsent:true,providerVerified:true,supportedSignals:["odometer_km"],lastSeenAt:fresh,vehicleId:"car-1"};
test("prefers ECU observations over OEM cloud and never treats Bluetooth stereo as ECU",()=>{
 const ranked=access.rankSources("odometer_km",[headunit,oem,obd],{now});
 assert.deepEqual(ranked.map(x=>x.sourceId),["obd-1","oem-1"]);
 assert.equal(access.sourceCanProvide(headunit,"odometer_km",now),false);
});
test("GPS can estimate trip distance and speed but cannot establish odometer",()=>{
 assert.equal(access.sourceCanProvide(gps,"trip_distance_km",now),true);
 assert.equal(access.sourceCanProvide(gps,"vehicle_speed_kmh",now),true);
 assert.equal(access.sourceCanProvide(gps,"odometer_km",now),false);
});
test("rejects OBD source until protocol is actually ready and read-only",()=>{
 assert.equal(access.sourceCanProvide({...obd,protocolReady:false},"engine_rpm",now),false);
 assert.equal(access.sourceCanProvide({...obd,readOnly:false},"engine_rpm",now),false);
});
test("OEM cloud requires verified provider, linked account and explicit consent",()=>{
 for(const patch of [{providerVerified:false},{accountLinked:false},{userConsent:false}]){
  assert.equal(access.sourceCanProvide({...oem,...patch},"odometer_km",now),false);
 }
 assert.equal(access.sourceCanProvide(oem,"odometer_km",now),true);
});
test("rejects stale, future and unknown source observations",()=>{
 assert.equal(access.sourceCanProvide({...obd,lastSeenAt:"2026-12-30T00:00:00.000Z"},"engine_rpm",now),false);
 assert.equal(access.sourceCanProvide({...obd,lastSeenAt:"2026-12-31T13:00:00.000Z"},"engine_rpm",now),false);
 assert.equal(access.rankSources("unknown_signal",[obd],{now}).length,0);
});
test("observation must include vehicle binding, correct units, source and fresh timestamp",()=>{
 const observation={signal:"odometer_km",value:85000,unit:"km",vehicleId:"car-1",sourceId:"obd-1",observedAt:fresh};
 const valid=access.validateObservation(observation,[obd],{now});
 assert.equal(valid.ok,true);
 assert.equal(valid.provenance.verification,"ecu_observed");
 assert.ok(access.validateObservation({...observation,vehicleId:"car-2"},[obd],{now}).errors.includes("vehicle_binding_mismatch"));
 assert.ok(access.validateObservation({...observation,unit:"miles"},[obd],{now}).errors.includes("unit_mismatch"));
 assert.ok(access.validateObservation({...observation,sourceId:"gps-1"},[gps],{now}).errors.includes("source_not_authorized_for_signal"));
});
test("connection plan is platform and permission aware",()=>{
 assert.deepEqual(access.buildConnectionPlan("android",{bluetoothConnect:true,nearbyWifi:false,location:true}),["bluetooth_classic","bluetooth_le","gps"]);
 assert.deepEqual(access.buildConnectionPlan("ios",{bluetooth:false,location:true}),["gps"]);
 assert.deepEqual(access.buildConnectionPlan("web",{bluetoothWebApi:true,location:false}),["bluetooth_le"]);
});
