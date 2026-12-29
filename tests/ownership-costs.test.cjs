const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const source=fs.readFileSync(require("node:path").join(__dirname,"../app/sj-costs.js"),"utf8");
function api(){const window={};vm.runInNewContext(source,{window,Number,Date,String,Map,Array,Math,Object,RegExp});return window.SJCostsCore}
const sample={vehicles:[{id:"v1",make:"Peugeot",model:"207"}],services:[{vehicleId:"v1",date:"2026-01-10",type:"Oil",cost:"100",odometer:"40000"},{vehicleId:"v1",date:"2026-02-10",type:"Brakes",cost:"250",odometer:"41000"}],fuel:[{vehicleId:"v1",date:"2026-01-20",cost:"50",liters:"20",odometer:"40500"}],inspections:[{vehicleId:"v1",date:"2026-02-10",odometer:"41000"}],orders:[{vehicleId:"v1",date:"2026-02-10",lines:[{qty:2,price:100,cost:60}],discount:20,paid:100}]};
test("ownership totals include recorded services and fuel, workshop invoices remain separate",()=>{const r=api().build(sample,{vehicleId:"v1"});assert.equal(r.serviceTotal,350);assert.equal(r.fuelTotal,50);assert.equal(r.total,400);assert.equal(r.workshop.total,180);assert.equal(r.workshop.paid,100);assert.equal(r.workshop.receivable,80)});
test("date and vehicle filters are applied consistently",()=>{const r=api().build(sample,{vehicleId:"v1",from:"2026-02-01",to:"2026-02-28"});assert.equal(r.serviceTotal,250);assert.equal(r.fuelTotal,0);assert.equal(r.expenses.length,1);assert.equal(r.monthly.length,1)});
test("distance and cost per kilometre require two monotonic dated readings",()=>{const r=api().build(sample,{vehicleId:"v1"});assert.equal(r.distanceKm,1000);assert.equal(r.costPerKm,0.4);const one=api().build({...sample,fuel:[]},{vehicleId:"v1",from:"2026-02-01"});assert.equal(one.distanceKm,null);assert.equal(one.costPerKm,null)});
test("rejects invalid date ranges and prevents negative amounts reducing totals",()=>{assert.throws(()=>api().build(sample,{from:"2026-02-30"}));assert.throws(()=>api().build(sample,{from:"2026-03-01",to:"2026-02-01"}));const r=api().build({...sample,services:[{vehicleId:"v1",date:"2026-01-10",cost:-500,odometer:1}]},{});assert.equal(r.total,50)});
test("ignores records without valid dates and does not invent missing mileage",()=>{const r=api().build({...sample,services:[{vehicleId:"v1",date:"",cost:9999,odometer:80000}]},{});assert.equal(r.serviceTotal,0);assert.equal(r.distanceKm,null)});
