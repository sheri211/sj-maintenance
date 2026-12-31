const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("../app/sj-workshop-core.js");

test("invoice calculation rejects non-finite, negative and malformed persisted values", () => {
  for (const value of [NaN, Infinity, -1, "not-a-number"]) {
    assert.equal(core.calculate({ lines: [{ qty: 1, price: value }], discount: 0, paid: 0 }).valid, false);
  }
  assert.equal(core.calculate({ lines: [{ qty: 1, price: 10 }], discount: 0, paid: 0 }).total, 10);
});

test("invoice totals validate discount and payment against actual subtotal", () => {
  const order = { lines: [{ qty: 2, price: 50 }, { qty: 1, price: 20 }], discount: 10, paid: 40 };
  assert.deepEqual(core.calculate(order), { valid: true, subtotal: 120, discount: 10, total: 110, paid: 40, due: 70 });
  assert.equal(core.calculate({ ...order, discount: 121 }).valid, false);
  assert.equal(core.calculate({ ...order, paid: 111 }).valid, false);
});

test("order creation cannot attach another customer's vehicle to a new customer", () => {
  const customers = [{ id: "c1" }, { id: "c2" }];
  const vehicles = [{ id: "v1", customerId: "c1" }, { id: "v2", customerId: "" }];
  assert.equal(core.validateOrder({ customerId: "c2", vehicleId: "v1", odometer: "100" }, customers, vehicles).reason, "vehicle-owned-by-another-customer");
  const result = core.validateOrder({ customerId: "c2", vehicleId: "v2", odometer: "100" }, customers, vehicles);
  assert.equal(result.valid, true);
  assert.equal(result.odometer, 100);
});

test("order odometer must be finite and non-negative when supplied", () => {
  const customers = [{ id: "c1" }];
  const vehicles = [{ id: "v1" }];
  for (const odometer of ["-1", "NaN", "Infinity"]) {
    assert.equal(core.validateOrder({ customerId: "c1", vehicleId: "v1", odometer }, customers, vehicles).valid, false);
  }
  assert.equal(core.validateOrder({ customerId: "c1", vehicleId: "v1", odometer: "" }, customers, vehicles).valid, true);
});

test("work-order line validation enforces positive quantity, valid money and stock", () => {
  const order = { lines: [] };
  const part = { id: "p1", name: "Oil filter", stock: 3, sell: 15, buy: 8 };
  assert.equal(core.validateLine({ qty: 2, price: 15 }, part, order).valid, true);
  assert.equal(core.validateLine({ qty: 4, price: 15 }, part, order).reason, "insufficient-stock");
  assert.equal(core.validateLine({ qty: 0, price: 15 }, part, order).reason, "invalid-quantity");
  assert.equal(core.validateLine({ qty: 1, price: -2 }, null, order).reason, "invalid-price");
  assert.equal(core.validateLine({ qty: 1, price: 15 }, null, order).reason, "missing-title");
});

test("discount and recorded payment cannot exceed invoice value", () => {
  const order = { lines: [{ qty: 2, price: 50 }] };
  assert.equal(core.validateMoneyUpdate(order, 101, 0).reason, "discount-exceeds-subtotal");
  assert.equal(core.validateMoneyUpdate(order, 10, 91).reason, "payment-exceeds-total");
  assert.deepEqual(core.validateMoneyUpdate(order, 10, 90), { valid: true, discount: 10, paid: 90 });
});
