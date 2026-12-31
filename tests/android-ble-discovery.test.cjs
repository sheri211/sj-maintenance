const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const java=read("app/src/main/java/com/sj/maintenance/MainActivity.java");
const manifest=read("app/src/main/AndroidManifest.xml");
const html=read("app/index.html");
const js=read("app/app.js");
test("Android BLE discovery is bounded and permission-gated",()=>{
 assert.match(java,/BLE_SCAN_WINDOW_MS\s*=\s*12000L/);
 assert.match(java,/hasBluetoothScanPermission\(\)/);
 assert.match(java,/Manifest\.permission\.BLUETOOTH_SCAN/);
 assert.match(java,/Manifest\.permission\.ACCESS_FINE_LOCATION/);
 assert.match(java,/SCAN_MODE_BALANCED/);
 assert.match(java,/scanner\.startScan\(null,\s*settings,\s*scanCallback\)/);
});
test("Android declares BLE scan permissions without making Bluetooth mandatory",()=>{
 assert.match(manifest,/android\.permission\.BLUETOOTH_SCAN/);
 assert.match(manifest,/android:usesPermissionFlags="neverForLocation"/);
 assert.match(manifest,/android\.permission\.ACCESS_FINE_LOCATION" android:maxSdkVersion="30"/);
 assert.match(manifest,/android\.hardware\.bluetooth_le" android:required="false"/);
});
test("BLE scan can connect for bounded GATT service inspection without enabling arbitrary writes",()=>{
 assert.match(java,/6e400001-b5a3-f393-e0a9-e50e24dcca9e/);
 assert.match(java,/0000ffe0-0000-1000-8000-00805f9b34fb/);
 assert.match(java,/connectGatt\(this,\s*false,\s*gattCallback,\s*BluetoothDevice\.TRANSPORT_LE\)/);
 assert.match(java,/BLE_GATT_CONNECT_TIMEOUT_MS\s*=\s*15000L/);
 assert.match(java,/discoverServices\(\)/);
 assert.match(java,/operationClass", "discovery_only"/);
 assert.match(java,/protocolReady", false/);
 assert.match(java,/finishBleGatt\(pending, bleGattError\(/);
 assert.match(java,/current\.disconnect\(\); current\.close\(\)/);
 assert.doesNotMatch(java,/writeCharacteristic\s*\(/);
 assert.doesNotMatch(java,/setCharacteristicNotification\s*\(/);
});
test("UI clearly distinguishes BLE discovery from confirmed OBD connectivity",()=>{
 assert.match(html,/id="scanBleDevices"/);
 assert.match(html,/id="bleDiscoveryStatus"/);
 assert.match(html,/شناسایی دستگاه به معنی دسترسی ECU یا سازگاری OBD نیست/);
 assert.match(js,/SJBridge\.startBleDiscovery/);
 assert.match(js,/SJBridge\.connectBleGatt/);
 assert.match(js,/SJBleGattResult/);
 assert.match(js,/BLE GATT connection failed/);
 assert.match(js,/document\.querySelectorAll/);
 assert.match(js,/SJBridge\.disconnectBleGatt/);
 assert.match(js,/OBD compatibility is not verified/);
});
