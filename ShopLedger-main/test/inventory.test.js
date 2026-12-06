const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'TEST-007', name: 'Test Rice', hsn: '1006', price: 100, stock, reserved };
}

function routeLine(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('FIXED BEHAVIOUR: inventory.check accepts qty equal to the last sellable unit', function () {
  const p = product(1, 0);
  const result = inventory.check([p], [routeLine(p, 1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty above sellable stock', function () {
  const p = product(1, 0);
  const result = inventory.check([p], [routeLine(p, 2)]);
  assert.deepEqual(result, { ok: false, msg: 'Test Rice is out of stock (1 sellable available)' });
});

test('CURRENT BEHAVIOUR: inventory.check accepts a zero quantity when sellable stock is one', function () {
  const p = product(1, 0);
  assert.deepEqual(inventory.check([p], [routeLine(p, 0)]), { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check accepts the one unreserved unit when stock 4 has 3 reserved', function () {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [routeLine(p, 1)]), { ok: true });
});

test('FIXED BEHAVIOUR: cancelling a pending order restores product stock exactly once', function () {
  const p = product(5, 2);
  const item = routeLine(p, 2);
  const db = {
    products: [p],
    orders: [{ id: 1009, status: 'pending', paymentMode: 'cash', items: [item] }],
    customers: []
  };

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const cancelled = orders.cancel(db, 1009, 'Test cancellation');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
  assert.deepEqual(item, { id: 7, sku: 'TEST-007', name: 'Test Rice', hsn: '1006', price: 100, qty: 2 });
});

test('REGRESSION: sell the last available unit but not more than sellable stock', function () {
  const lastUnit = product(1, 0);
  assert.deepEqual(inventory.check([lastUnit], [routeLine(lastUnit, 1)]), { ok: true });
  assert.equal(inventory.check([lastUnit], [routeLine(lastUnit, 2)]).ok, false);
});

test('REGRESSION: restore cancelled order stock exactly once', function () {
  const p = product(5, 2);
  const item = routeLine(p, 2);
  const db = {
    products: [p],
    orders: [{ id: 1010, status: 'pending', paymentMode: 'cash', items: [item] }],
    customers: []
  };

  inventory.reserve(db.products, [item]);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 2 });

  const cancelled = orders.cancel(db, 1010, 'Regression test');
  assert.equal(cancelled.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 2 });

  const cancelledAgain = orders.cancel(db, 1010, 'Repeated cancellation');
  assert.equal(cancelledAgain.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 2 });
});
