const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, hsn, price, qty) {
  return { name, sku: name.toUpperCase().replace(/\s+/g, '-'), hsn, gstRate: undefined, price, qty };
}

function order(id, items, coupon) {
  return { id, items, coupon: coupon || '' };
}

test('FIXED BEHAVIOUR: order #1001 invoice uses the 5% and 12% HSN slabs', function () {
  const items = [line('Rice', '1006', 640, 1), line('Ghee', '0405', 400, 1)];
  const checkout = pricing.computeTotals(items, '');
  const result = invoice.computeInvoiceFigures(order(1001, items, ''));

  assert.equal(checkout.subtotal, 1040);
  assert.equal(checkout.tax, 80);
  assert.equal(checkout.total, 1120);
  assert.deepEqual(result, {
    subtotal: 1040,
    discount: 0,
    tax: 80,
    cgst: 40,
    sgst: 40,
    total: 1120,
    rows: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', qty: 1, price: 400, gstPercent: 12, line: 400, lineTax: 48 }
    ]
  });
});

test('FIXED BEHAVIOUR: order #1002 applies SAVE10 before GST', function () {
  const items = [line('Rice', '1006', 640, 1), line('Tea', '0902', 300, 1)];
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const result = invoice.computeInvoiceFigures(order(1002, items, 'SAVE10'));

  assert.equal(checkout.subtotal, 940);
  assert.equal(checkout.discount, 94);
  assert.equal(checkout.tax, 77.4);
  assert.equal(checkout.total, 923.4);
  assert.deepEqual(result, {
    subtotal: 940,
    discount: 94,
    tax: 77.4,
    cgst: 38.7,
    sgst: 38.7,
    total: 923.4,
    rows: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Tea', sku: 'TEA', hsn: '0902', qty: 1, price: 300, gstPercent: 18, line: 300, lineTax: 48.6 }
    ]
  });
});

test('FIXED BEHAVIOUR: order #1004 respects the SAVE10 ₹150 cap before GST', function () {
  const items = [line('Rice', '1006', 640, 1), line('Ghee', '0405', 480, 1), line('Oil', '1512', 1120, 1)];
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const result = invoice.computeInvoiceFigures(order(1004, items, 'SAVE10'));

  assert.equal(checkout.subtotal, 2240);
  assert.equal(checkout.discount, 150);
  assert.equal(checkout.total, 2225.85);
  assert.deepEqual(result, {
    subtotal: 2240,
    discount: 150,
    tax: 135.85,
    cgst: 67.93,
    sgst: 67.92,
    total: 2225.85,
    rows: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 29.86 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', qty: 1, price: 480, gstPercent: 12, line: 480, lineTax: 53.74 },
      { name: 'Oil', sku: 'OIL', hsn: '1512', qty: 1, price: 1120, gstPercent: 5, line: 1120, lineTax: 52.25 }
    ]
  });
});

test('FIXED BEHAVIOUR: order #1008 all-18% items without a coupon match checkout', function () {
  const items = [line('Tea', '0902', 300, 1), line('Coffee', '0901', 200, 1)];
  const checkout = pricing.computeTotals(items, '');
  const result = invoice.computeInvoiceFigures(order(1008, items, ''));

  assert.equal(checkout.subtotal, 500);
  assert.equal(checkout.tax, 90);
  assert.equal(checkout.total, 590);
  assert.deepEqual(result, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Tea', sku: 'TEA', hsn: '0902', qty: 1, price: 300, gstPercent: 18, line: 300, lineTax: 54 },
      { name: 'Coffee', sku: 'COFFEE', hsn: '0901', qty: 1, price: 200, gstPercent: 18, line: 200, lineTax: 36 }
    ]
  });
});

test('REGRESSION: invoice matches checkout GST slabs, capped discount, and totals', function () {
  const cases = [
    { id: 1001, items: [line('Rice', '1006', 640, 1), line('Ghee', '0405', 400, 1)], coupon: '', expected: [1040, 0, 80, 1120] },
    { id: 1002, items: [line('Rice', '1006', 640, 1), line('Tea', '0902', 300, 1)], coupon: 'SAVE10', expected: [940, 94, 77.4, 923.4] },
    { id: 1004, items: [line('Rice', '1006', 640, 1), line('Ghee', '0405', 480, 1), line('Oil', '1512', 1120, 1)], coupon: 'SAVE10', expected: [2240, 150, 135.85, 2225.85] },
    { id: 1008, items: [line('Tea', '0902', 300, 1), line('Coffee', '0901', 200, 1)], coupon: '', expected: [500, 0, 90, 590] }
  ];

  cases.forEach(function (scenario) {
    const checkout = pricing.computeTotals(scenario.items, scenario.coupon);
    const result = invoice.computeInvoiceFigures(order(scenario.id, scenario.items, scenario.coupon));
    assert.deepEqual(
      [checkout.subtotal, checkout.discount, checkout.tax, checkout.total],
      scenario.expected,
      'checkout fixture #' + scenario.id + ' matches its expected values'
    );
    assert.deepEqual(
      {
        subtotal: result.subtotal,
        discount: result.discount,
        tax: result.tax,
        cgst: result.cgst,
        sgst: result.sgst,
        total: result.total,
        lines: result.rows.map(function (row) { return [row.gstPercent, row.line, row.lineTax]; })
      },
      {
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        tax: checkout.tax,
        cgst: checkout.cgst,
        sgst: checkout.sgst,
        total: checkout.total,
        lines: checkout.lines.map(function (row) { return [row.gstPercent, row.gross, row.tax]; })
      },
      'invoice should match checkout for order #' + scenario.id
    );
  });
});
