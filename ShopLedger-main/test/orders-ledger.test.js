const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022' },
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' }
    ]
  };
}

function customerDb() {
  return {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('FIXED BEHAVIOUR: orders.list sorts DD/MM/YYYY dates newest first chronologically', function () {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map(function (o) { return o.id; }), [1008, 1004, 1001]);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD filters select the matching DD/MM/YYYY range', function () {
  const result = orders.list(orderDb(), { from: '2022-03-01', to: '2022-03-31' });
  assert.deepEqual(result.map(function (o) { return o.id; }), [1008]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey swaps ISO date components but leaves shop dates unchanged', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates Meera balance to 732.01', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement "500" is added as a number', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without changing the ledger', function () {
  [0, -500].forEach(function (amount) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', '');
    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  });
});

test('FIXED BEHAVIOUR: non-numeric settlements are rejected without changing ledger totals', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be a valid number greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('REGRESSION: order dates sort and filter chronologically, settlements normalize amounts', async function (t) {
  await t.test('sorts mixed DD/MM/YYYY dates newest first', function () {
    const result = orders.list(orderDb());
    assert.deepEqual(result.map(function (o) { return o.id; }), [1008, 1004, 1001]);
  });

  await t.test('applies YYYY-MM-DD boundaries to DD/MM/YYYY order dates', function () {
    const result = orders.list(orderDb(), { from: '2022-03-01', to: '2022-03-31' });
    assert.deepEqual(result.map(function (o) { return o.id; }), [1008]);
  });

  await t.test('treats string "500" as a numeric settlement', function () {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, '500', 'upi', '');
    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  });

  await t.test('rejects non-numeric settlement amounts without changing the ledger', function () {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', '');
    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be a valid number greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  });
});
