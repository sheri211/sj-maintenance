/* SJ Smart Vehicle Access Core.
 * Resolves which transport/source may provide each signal without inventing access.
 * Pure, platform-neutral logic; native transports must report verified capabilities.
 */
(function(root){
 "use strict";
 const SIGNALS=Object.freeze({
  odometer_km:{unit:"km",maxAgeMs:7*24*60*60*1000,allowed:["obd_ecu","oem_telematics","manual"],priority:{obd_ecu:100,oem_telematics:90,manual:40}},
  engine_rpm:{unit:"rpm",maxAgeMs:15000,allowed:["obd_ecu","oem_telematics"],priority:{obd_ecu:100,oem_telematics:90}},
  vehicle_speed_kmh:{unit:"km/h",maxAgeMs:10000,allowed:["obd_ecu","oem_telematics","phone_gps"],priority:{obd_ecu:100,oem_telematics:90,phone_gps:30}},
  trip_distance_km:{unit:"km",maxAgeMs:24*60*60*1000,allowed:["obd_ecu","oem_telematics","phone_gps","manual"],priority:{obd_ecu:100,oem_telematics:90,phone_gps:60,manual:30}},
  coolant_temp_c:{unit:"°C",maxAgeMs:30000,allowed:["obd_ecu","oem_telematics"],priority:{obd_ecu:100,oem_telematics:90}},
  oil_temp_c:{unit:"°C",maxAgeMs:30000,allowed:["obd_ecu","oem_telematics"],priority:{obd_ecu:100,oem_telematics:90}},
  fuel_level_pct:{unit:"%",maxAgeMs:60*60*1000,allowed:["obd_ecu","oem_telematics"],priority:{obd_ecu:100,oem_telematics:90}},
  battery_voltage_v:{unit:"V",maxAgeMs:60000,allowed:["obd_ecu","oem_telematics"],priority:{obd_ecu:100,oem_telematics:90}},
  dtc_list:{unit:"codes",maxAgeMs:24*60*60*1000,allowed:["obd_ecu","oem_telematics"],priority:{obd_ecu:100,oem_telematics:90}}
 });
 const ISO=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})$/;
 const KNOWN_TRANSPORTS=new Set(["bluetooth_classic","bluetooth_le","wifi","oem_cloud","android_auto","carplay","gps","manual"]);
 function cleanSource(source){
  if(!source||typeof source!=="object"||typeof source.sourceId!=="string"||!source.sourceId.trim())return null;
  if(!KNOWN_TRANSPORTS.has(source.transport))return null;
  const kind=String(source.sourceKind||"");
  if(!["obd_ecu","oem_telematics","head_unit","phone_gps","manual"].includes(kind))return null;
  return {...source,sourceId:source.sourceId.trim(),supportedSignals:Array.isArray(source.supportedSignals)?[...new Set(source.supportedSignals.filter(x=>typeof x==="string"))]:[]};
 }
 function sourceCanProvide(source,signal,now){
  const s=cleanSource(source),spec=SIGNALS[signal];
  if(!s||!spec||s.connected!==true||!s.supportedSignals.includes(signal))return false;
  if(!spec.allowed.includes(s.sourceKind))return false;
  if(s.sourceKind==="obd_ecu"&&(!["bluetooth_classic","bluetooth_le","wifi"].includes(s.transport)||s.protocolReady!==true||s.readOnly!==true))return false;
  if(s.sourceKind==="oem_telematics"&&(s.transport!=="oem_cloud"||s.accountLinked!==true||s.userConsent!==true||s.providerVerified!==true))return false;
  if(s.sourceKind==="phone_gps"&&(s.transport!=="gps"||signal!=="vehicle_speed_kmh"&&signal!=="trip_distance_km"))return false;
  if(s.sourceKind==="manual"&&(s.transport!=="manual"||signal!=="odometer_km"&&signal!=="trip_distance_km"))return false;
  if(s.sourceKind==="head_unit")return false;
  const seen=Date.parse(s.lastSeenAt||"");
  if(!Number.isFinite(seen)||seen>now+60000||now-seen>Math.max(spec.maxAgeMs,5*60*1000))return false;
  return true;
 }
 function rankSources(signal,sources,options){
  const now=Number.isFinite(options&&options.now)?options.now:Date.now();
  return (Array.isArray(sources)?sources:[]).filter(s=>sourceCanProvide(s,signal,now)).map(source=>{
   const s=cleanSource(source),spec=SIGNALS[signal],age=Math.max(0,now-Date.parse(s.lastSeenAt));
   return Object.freeze({sourceId:s.sourceId,sourceKind:s.sourceKind,transport:s.transport,priority:spec.priority[s.sourceKind],ageMs:age,verified:s.sourceKind==="obd_ecu"||s.providerVerified===true});
  }).sort((a,b)=>b.priority-a.priority||a.ageMs-b.ageMs);
 }
 function selectSource(signal,sources,options){return rankSources(signal,sources,options)[0]||null}
 function validateObservation(observation,sources,options){
  const errors=[];
  if(!observation||typeof observation!=="object")return {ok:false,errors:["observation_invalid"]};
  const spec=SIGNALS[observation.signal];
  if(!spec)errors.push("signal_unsupported");
  if(typeof observation.vehicleId!=="string"||!observation.vehicleId.trim())errors.push("vehicle_binding_missing");
  if(typeof observation.sourceId!=="string"||!observation.sourceId.trim())errors.push("source_missing");
  if(!Number.isFinite(observation.value))errors.push("value_not_finite");
  if(spec&&observation.unit!==spec.unit)errors.push("unit_mismatch");
  const observed=Date.parse(observation.observedAt||"");
  if(!ISO.test(observation.observedAt||"")||!Number.isFinite(observed))errors.push("timestamp_invalid");
  const now=Number.isFinite(options&&options.now)?options.now:Date.now();
  if(spec&&Number.isFinite(observed)&&(observed>now+60000||now-observed>spec.maxAgeMs))errors.push("observation_stale_or_future");
  const source=(Array.isArray(sources)?sources:[]).find(x=>x&&x.sourceId===observation.sourceId);
  if(!source||!sourceCanProvide(source,observation.signal,now))errors.push("source_not_authorized_for_signal");
  if(source&&source.vehicleId&&source.vehicleId!==observation.vehicleId)errors.push("vehicle_binding_mismatch");
  if(observation.signal==="odometer_km"&&observation.sourceKind==="phone_gps")errors.push("gps_cannot_establish_odometer");
  return Object.freeze({ok:errors.length===0,errors:Object.freeze(errors),provenance:errors.length?null:Object.freeze({sourceId:source.sourceId,sourceKind:source.sourceKind,transport:source.transport,observedAt:observation.observedAt,unit:observation.unit,vehicleId:observation.vehicleId,verification:source.sourceKind==="obd_ecu"?"ecu_observed":source.sourceKind==="oem_telematics"?"oem_provider_observed":"user_or_phone_observed"})});
 }
 function buildConnectionPlan(platform,permissions){
  const p=permissions||{};
  const plan=[];
  if(platform==="android"){
   if(p.bluetoothConnect===true)plan.push("bluetooth_classic","bluetooth_le");
   if(p.nearbyWifi===true)plan.push("wifi");
   if(p.location===true)plan.push("gps");
  }else if(platform==="ios"){
   if(p.bluetooth===true)plan.push("bluetooth_le");
   if(p.location===true)plan.push("gps");
   if(p.oemAccount===true)plan.push("oem_cloud");
  }else if(platform==="desktop"){
   if(p.localNetwork===true)plan.push("wifi");
   if(p.oemAccount===true)plan.push("oem_cloud");
  }else{
   if(p.bluetoothWebApi===true)plan.push("bluetooth_le");
   if(p.location===true)plan.push("gps");
   if(p.oemAccount===true)plan.push("oem_cloud");
  }
  return Object.freeze([...new Set(plan)]);
 }
 root.SJVehicleAccess=Object.freeze({SIGNALS,rankSources,selectSource,validateObservation,buildConnectionPlan,sourceCanProvide});
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SJVehicleAccess;
})(typeof window!=="undefined"?window:globalThis);
