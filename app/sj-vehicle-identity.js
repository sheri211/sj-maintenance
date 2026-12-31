/* Vehicle identity helpers for read-only OBD-II Mode 09 VIN discovery.
 * A VIN is authoritative only when a valid 17-character VIN is returned by the ECU.
 * Adapter name/MAC, Bluetooth pairing, GPS and speed are never vehicle identity.
 */
(function(root){
  "use strict";
  function normalizeVin(value){
    const vin=String(value||"").replace(/[^A-Z0-9]/gi,"").toUpperCase();
    return /^[A-HJ-NPR-Z0-9]{17}$/.test(vin)?vin:null;
  }
  function parseMode09Vin(response){
    if(typeof response!=="string"||!response.trim())return null;
    const hex=response.toUpperCase().replace(/[^0-9A-F]/g,"");
    const candidates=new Set();
    const marker="4902";
    let offset=0;
    while((offset=hex.indexOf(marker,offset))!==-1){
      // Mode 09 PID 02: 49 02, record number/count byte, then 17 ASCII VIN bytes.
      const payloadStart=offset+6;
      const payload=hex.slice(payloadStart,payloadStart+34);
      if(payload.length===34&&/^[0-9A-F]{34}$/.test(payload)){
        let vin="";
        for(let i=0;i<34;i+=2)vin+=String.fromCharCode(parseInt(payload.slice(i,i+2),16));
        const normalized=normalizeVin(vin);
        if(normalized)candidates.add(normalized);
      }
      offset+=marker.length;
    }
    const values=[...candidates];
    if(values.length!==1)return values.length?Object.freeze({ambiguous:true,candidates:values,source:"OBD-II Mode 09 PID 02"}):null;
    return Object.freeze({vin:values[0],ambiguous:false,candidates:values,source:"OBD-II Mode 09 PID 02"});
  }
  root.SJVehicleIdentity=Object.freeze({normalizeVin,parseMode09Vin});
  if(typeof module!=="undefined"&&module.exports)module.exports=root.SJVehicleIdentity;
})(typeof window!=="undefined"?window:globalThis);
