/* Strict parser for the optional SAE J1979 Mode 01 PID A6 odometer.
 * PID A6 returns four bytes in 0.1 km units. Unsupported ECUs must remain unknown.
 */
(function(root){
  "use strict";
  function parsePidA6(response){
    if(typeof response!=="string")return null;
    const compact=response.toUpperCase().replace(/[^0-9A-F]/g,"");
    const matches=[...compact.matchAll(/41A6([0-9A-F]{8})/g)];
    // Multiple ECU replies are ambiguous: never choose one silently.
    if(matches.length!==1)return null;
    const hex=matches[0][1];
    const raw=Number.parseInt(hex,16);
    if(!Number.isSafeInteger(raw)||raw<0)return null;
    const kilometres=raw/10;
    // Reject implausible/corrupt values rather than overwriting a known odometer.
    if(!Number.isFinite(kilometres)||kilometres>10000000)return null;
    return Object.freeze({kilometres,unit:"km",precision:0.1,pid:"01A6",raw:hex,source:"obd-ii-sae-j1979"});
  }
  root.SJODOMETER=Object.freeze({parsePidA6});
})(window);
