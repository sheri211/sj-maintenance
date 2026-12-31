/* Generic SAE J1979 Mode 01 capability discovery and safe value decoding.
 * Only query PIDs advertised by the ECU support bitmap. Values remain generic,
 * read-only and ECU-dependent; this is not an OEM all-module scan.
 */
(function(root){
 "use strict";
 const BASES=[0x00,0x20,0x40,0x60,0x80,0xA0,0xC0,0xE0];
 const hexByte=n=>Number(n).toString(16).padStart(2,"0").toUpperCase();
 function compact(value){return String(value||"").toUpperCase().replace(/[^0-9A-F]/g,"")}
 function parseSupportBitmap(response,base){
  const hex=compact(response),marker="41"+hexByte(base),index=hex.indexOf(marker);
  if(index<0)return null;
  const bytes=hex.slice(index+4,index+12);
  if(!/^[0-9A-F]{8}$/.test(bytes))return null;
  const mask=Number.parseInt(bytes,16),supported=[];
  for(let bit=0;bit<32;bit++)if(((mask >>> (31-bit))&1)===1)supported.push(base+bit+1);
  return Object.freeze({base,supported,next:supported.includes(base+32),raw:bytes});
 }
 function discoverSupportedPids(responses){
  const found=new Set(),details=[];
  for(const base of BASES){
   const response=responses[hexByte(base)]||responses[base]||"";
   const parsed=parseSupportBitmap(response,base);
   if(!parsed)break;
   parsed.supported.forEach(pid=>found.add(pid));details.push(parsed);
   if(!parsed.next)break;
  }
  return Object.freeze({pids:[...found].sort((a,b)=>a-b),ranges:details});
 }
 function parseMode01Bytes(response,pid,count){
  const hex=compact(response),marker="41"+hexByte(pid),index=hex.indexOf(marker);
  if(index<0)return null;
  const payload=hex.slice(index+4,index+4+count*2);
  if(payload.length!==count*2||!/^[0-9A-F]+$/.test(payload))return null;
  const bytes=[];for(let i=0;i<payload.length;i+=2)bytes.push(Number.parseInt(payload.slice(i,i+2),16));
  return bytes;
 }
 const specs=[
  {pid:0x03,name:"Fuel system status",unit:"raw",bytes:2,decode:b=>b.map(x=>hexByte(x)).join(" ")},
  {pid:0x06,name:"Short-term fuel trim Bank 1",unit:"%",bytes:1,decode:b=>(b[0]-128)*100/128},
  {pid:0x07,name:"Long-term fuel trim Bank 1",unit:"%",bytes:1,decode:b=>(b[0]-128)*100/128},
  {pid:0x08,name:"Short-term fuel trim Bank 2",unit:"%",bytes:1,decode:b=>(b[0]-128)*100/128},
  {pid:0x09,name:"Long-term fuel trim Bank 2",unit:"%",bytes:1,decode:b=>(b[0]-128)*100/128},
  {pid:0x0A,name:"Fuel pressure",unit:"kPa",bytes:1,decode:b=>b[0]*3},
  {pid:0x0E,name:"Ignition timing advance",unit:"°",bytes:1,decode:b=>b[0]/2-64},
  {pid:0x10,name:"Mass air flow",unit:"g/s",bytes:2,decode:b=>(b[0]*256+b[1])/100},
  {pid:0x1F,name:"Engine run time",unit:"s",bytes:2,decode:b=>b[0]*256+b[1]},
  {pid:0x21,name:"Distance with MIL on",unit:"km",bytes:2,decode:b=>b[0]*256+b[1]},
  {pid:0x2C,name:"Commanded EGR",unit:"%",bytes:1,decode:b=>b[0]*100/255},
  {pid:0x2D,name:"EGR error",unit:"%",bytes:1,decode:b=>(b[0]-128)*100/128},
  {pid:0x2E,name:"Commanded evaporative purge",unit:"%",bytes:1,decode:b=>b[0]*100/255},
  {pid:0x2F,name:"Fuel tank level",unit:"%",bytes:1,decode:b=>b[0]*100/255},
  {pid:0x30,name:"Warm-ups since codes cleared",unit:"count",bytes:1,decode:b=>b[0]},
  {pid:0x31,name:"Distance since codes cleared",unit:"km",bytes:2,decode:b=>b[0]*256+b[1]},
  {pid:0x33,name:"Barometric pressure",unit:"kPa",bytes:1,decode:b=>b[0]},
  {pid:0x42,name:"Control module voltage",unit:"V",bytes:2,decode:b=>(b[0]*256+b[1])/1000},
  {pid:0x43,name:"Absolute engine load",unit:"%",bytes:2,decode:b=>(b[0]*256+b[1])*100/255},
  {pid:0x45,name:"Relative throttle position",unit:"%",bytes:1,decode:b=>b[0]*100/255},
  {pid:0x46,name:"Ambient air temperature",unit:"°C",bytes:1,decode:b=>b[0]-40},
  {pid:0x47,name:"Absolute throttle position B",unit:"%",bytes:1,decode:b=>b[0]*100/255},
  {pid:0x48,name:"Absolute throttle position C",unit:"%",bytes:1,decode:b=>b[0]*100/255},
  {pid:0x4C,name:"Commanded throttle actuator",unit:"%",bytes:1,decode:b=>b[0]*100/255},
  {pid:0x4D,name:"Time with MIL on",unit:"min",bytes:2,decode:b=>b[0]*256+b[1]},
  {pid:0x4E,name:"Time since codes cleared",unit:"min",bytes:2,decode:b=>b[0]*256+b[1]},
  {pid:0x5A,name:"Accelerator pedal position D",unit:"%",bytes:1,decode:b=>b[0]*100/255},
  {pid:0x5B,name:"Hybrid battery remaining",unit:"%",bytes:1,decode:b=>b[0]*100/255},
  {pid:0x5C,name:"Engine oil temperature",unit:"°C",bytes:1,decode:b=>b[0]-40},
  {pid:0x5E,name:"Engine fuel rate",unit:"L/h",bytes:2,decode:b=>(b[0]*256+b[1])/20}
 ];
 const byPid=new Map(specs.map(x=>[x.pid,x]));
 function decodeKnownPid(response,pid){
  const spec=byPid.get(Number(pid));if(!spec)return null;
  const bytes=parseMode01Bytes(response,spec.pid,spec.bytes);if(!bytes)return null;
  const value=spec.decode(bytes);if(!Number.isFinite(value))return null;
  return Object.freeze({pid:hexByte(spec.pid),name:spec.name,value,unit:spec.unit,bytes});
 }
 function knownSupportedPids(pids){return pids.map(Number).filter(pid=>byPid.has(pid)).map(pid=>byPid.get(pid))}
 root.SJObdCapabilities=Object.freeze({parseSupportBitmap,discoverSupportedPids,parseMode01Bytes,decodeKnownPid,knownSupportedPids,specs});
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SJObdCapabilities;
})(typeof window!=="undefined"?window:globalThis);
