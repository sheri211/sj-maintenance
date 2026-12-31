(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SJWorkshopCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function nonNegative(value) {
    if (value === null || value === undefined || value === "") return 0;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }

  function positive(value) {
    if (value === null || value === undefined || value === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  function calculate(order) {
    const lines = Array.isArray(order && order.lines) ? order.lines : [];
    let subtotal = 0;
    for (const line of lines) {
      const qty = positive(line && line.qty);
      const price = nonNegative(line && line.price);
      if (qty === null || price === null) return { valid: false, subtotal: null, discount: null, total: null, paid: null, due: null };
      const amount = qty * price;
      if (!Number.isFinite(amount) || !Number.isFinite(subtotal + amount)) {
        return { valid: false, subtotal: null, discount: null, total: null, paid: null, due: null };
      }
      subtotal += amount;
    }
    const discount = nonNegative(order && order.discount);
    const paid = nonNegative(order && order.paid);
    if (discount === null || paid === null || discount > subtotal) {
      return { valid: false, subtotal, discount, total: null, paid, due: null };
    }
    const total = subtotal - discount;
    if (paid > total) return { valid: false, subtotal, discount, total, paid, due: null };
    return { valid: true, subtotal, discount, total, paid, due: total - paid };
  }

  function validateOrder(input, customers, vehicles) {
    if (!input || !Array.isArray(customers) || !Array.isArray(vehicles)) return { valid: false, reason: "invalid-input" };
    const customer = customers.find(row => row && row.id === input.customerId);
    const vehicle = vehicles.find(row => row && row.id === input.vehicleId);
    if (!customer) return { valid: false, reason: "customer-not-found" };
    if (!vehicle) return { valid: false, reason: "vehicle-not-found" };
    if (vehicle.customerId && vehicle.customerId !== customer.id) return { valid: false, reason: "vehicle-owned-by-another-customer" };
    const odometer = input.odometer === "" || input.odometer == null ? null : nonNegative(input.odometer);
    if (odometer === null && input.odometer !== "" && input.odometer != null) return { valid: false, reason: "invalid-odometer" };
    return { valid: true, customer, vehicle, odometer };
  }

  function validateLine(input, part, order) {
    if (!input || !order || !Array.isArray(order.lines)) return { valid: false, reason: "invalid-input" };
    const qty = positive(input.qty);
    if (qty === null) return { valid: false, reason: "invalid-quantity" };
    const price = nonNegative(input.price);
    if (price === null) return { valid: false, reason: "invalid-price" };
    if (part && nonNegative(part.stock) === null) return { valid: false, reason: "invalid-stock" };
    if (part && qty > nonNegative(part.stock)) return { valid: false, reason: "insufficient-stock" };
    const title = String(input.title || (part && part.name) || "").trim();
    if (!title) return { valid: false, reason: "missing-title" };
    const cost = part ? nonNegative(part.buy) : 0;
    if (cost === null) return { valid: false, reason: "invalid-cost" };
    const subtotal = calculate({ lines: order.lines, discount: 0, paid: 0 });
    if (!subtotal.valid || !Number.isFinite(subtotal.subtotal + qty * price)) return { valid: false, reason: "invalid-total" };
    return { valid: true, qty, price, cost, title };
  }

  function validateMoneyUpdate(order, discountValue, paidValue) {
    const discount = nonNegative(discountValue);
    const paid = nonNegative(paidValue);
    if (discount === null) return { valid: false, reason: "invalid-discount" };
    if (paid === null) return { valid: false, reason: "invalid-payment" };
    const current = calculate({ lines: order && order.lines, discount: 0, paid: 0 });
    if (!current.valid) return { valid: false, reason: "invalid-existing-lines" };
    if (discount > current.subtotal) return { valid: false, reason: "discount-exceeds-subtotal" };
    if (paid > current.subtotal - discount) return { valid: false, reason: "payment-exceeds-total" };
    return { valid: true, discount, paid };
  }

  return { nonNegative, positive, calculate, validateOrder, validateLine, validateMoneyUpdate };
});
