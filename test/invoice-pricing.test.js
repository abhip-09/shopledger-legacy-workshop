var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

test('invoice uses the same HSN slab GST figures as order pricing', function () {
  var items = [{
    id: 1,
    sku: 'RICE-1',
    name: 'Rice',
    hsn: '1006',
    price: 100,
    qty: 1
  }];

  var ledgerTotals = pricing.computeTotals(items, '');
  var invoiceFigures = invoice.computeInvoiceFigures({ items: items, coupon: '' });

  assert.equal(ledgerTotals.tax, 5);
  assert.equal(ledgerTotals.total, 105);
  assert.equal(invoiceFigures.rows[0].gstPercent, 5);
  assert.equal(invoiceFigures.tax, ledgerTotals.tax);
  assert.equal(invoiceFigures.cgst, ledgerTotals.cgst);
  assert.equal(invoiceFigures.sgst, ledgerTotals.sgst);
  assert.equal(invoiceFigures.total, ledgerTotals.total);
});

test('invoice matches SAVE10 discount, GST and total from order pricing', function () {
  var items = [{
    id: 2,
    sku: 'GHEE-1',
    name: 'Ghee',
    hsn: '0405',
    gstRate: 5,
    price: 3000,
    qty: 1
  }];

  var ledgerTotals = pricing.computeTotals(items, 'SAVE10');
  var invoiceFigures = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });

  assert.equal(ledgerTotals.discount, 150);
  assert.equal(ledgerTotals.tax, 142.5);
  assert.equal(ledgerTotals.total, 2992.5);
  assert.equal(invoiceFigures.discount, ledgerTotals.discount);
  assert.equal(invoiceFigures.tax, ledgerTotals.tax);
  assert.equal(invoiceFigures.cgst, ledgerTotals.cgst);
  assert.equal(invoiceFigures.sgst, ledgerTotals.sgst);
  assert.equal(invoiceFigures.total, ledgerTotals.total);
});

test('GST reconciliation matches invoice figures to stored ledger values when taxes use the HSN slab', function () {
  var db = {
    orders: [{
      id: 41,
      date: '2026-11-29',
      customer: 'In-memory customer',
      coupon: '',
      status: 'completed',
      items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
      subtotal: 100,
      discount: 0,
      tax: 5,
      total: 105
    }]
  };

  var result = reports.getGstReconciliation(db);

  assert.equal(result.totalChecked, 1);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.deepEqual(result.rows[0], {
    orderId: 41,
    date: '2026-11-29',
    customer: 'In-memory customer',
    coupon: '',
    ledgerSubtotal: 100,
    ledgerDiscount: 0,
    ledgerTax: 5,
    ledgerTotal: 105,
    invoiceDiscount: 0,
    invoiceTax: 5,
    invoiceTotal: 105,
    delta: 0,
    matched: true
  });
});

test('CURRENT BEHAVIOUR: cancelled orders are omitted from GST reconciliation', function () {
  var db = {
    orders: [{
      id: 42,
      status: 'cancelled',
      items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }],
      tax: 5,
      total: 105
    }]
  };

  assert.deepEqual(reports.getGstReconciliation(db), {
    totalChecked: 0,
    mismatchCount: 0,
    totalDelta: 0,
    rows: []
  });
});
