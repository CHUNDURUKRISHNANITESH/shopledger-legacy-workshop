var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');
var store = require('../lib/store');
var orderRoutes = require('../routes/orders');

test('a capped mixed-GST Khata sale prints the billed total and GST breakdown', function (t) {
  var db = {
    nextOrderId: 1001,
    products: [
      { id: 1, name: 'Rice', hsn: '1006', price: 1000, stock: 10 },
      { id: 2, name: 'Ghee', hsn: '0405', price: 1000, stock: 10 }
    ],
    customers: [{ id: 1, name: 'Credit customer', creditLimit: 5000 }],
    orders: [],
    auditLog: []
  };
  var read = t.mock.method(store, 'read', function () { return db; });
  var write = t.mock.method(store, 'write', function () {});
  var route = orderRoutes.stack.find(function (layer) {
    return layer.route.path === '/orders' && layer.route.methods.post;
  }).route;
  var response = {
    status: function (code) {
      this.statusCode = code;
      return this;
    },
    json: function (body) { this.body = body; }
  };

  route.dispatch({
    method: 'POST',
    body: {
      items: [{ id: 1, qty: 1 }, { id: 2, qty: 1 }],
      coupon: ' save10 ',
      paymentMode: 'khata',
      customerId: 1
    }
  }, response, function (error) { assert.ifError(error); });

  assert.equal(response.statusCode, 201);
  assert.equal(read.mock.callCount(), 1);
  assert.equal(write.mock.callCount(), 1);
  assert.equal(write.mock.calls[0].arguments[0], db);
  var order = db.orders[0];
  assert.equal(response.body, order);
  assert.equal(order.coupon, 'SAVE10');
  assert.deepEqual(
    [order.subtotal, order.discount, order.tax, order.total, db.customers[0].totalBilled],
    [2000, 150, 157.25, 2007.25, 2007.25]
  );
  assert.deepEqual(order.items.map(function (item) {
    return [item.hsn, item.gstRate];
  }), [['1006', undefined], ['0405', undefined]]);

  var checkout = pricing.computeTotals(order.items, order.coupon);
  assert.deepEqual(checkout.lines.map(function (line) {
    return [line.gstPercent, line.discount, line.taxable, line.tax];
  }), [[5, 75, 925, 46.25], [12, 75, 925, 111]]);
  assert.deepEqual([checkout.cgst, checkout.sgst], [78.63, 78.62]);

  var printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(
    [printed.subtotal, printed.discount, printed.tax, printed.cgst, printed.sgst, printed.total],
    [2000, 150, 157.25, 78.63, 78.62, 2007.25]
  );
  assert.deepEqual(printed.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), [[5, 46.25], [12, 111]]);
  var html = invoice.render(order);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2007\.25/);
  assert.match(html, /Total GST\)<\/td><td class="r">₹157\.25/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);

  var reconciliation = reports.getGstReconciliation(db);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.totalDelta, 0);
  assert.deepEqual(reconciliation.rows.map(function (row) {
    return [row.orderId, row.ledgerTax, row.invoiceTax, row.delta, row.matched];
  }), [[1001, 157.25, 157.25, 0, true]]);
});

test('invoice honours decimal and zero GST overrides the same way as checkout', function () {
  var items = [
    { name: 'Decimal rate', price: 100, qty: 1, gstRate: 0.05 },
    { name: 'Zero rate', price: 100, qty: 1, gstRate: 0 }
  ];
  var checkout = pricing.computeTotals(items, '');
  var printed = invoice.computeInvoiceFigures({ items: items });

  assert.deepEqual(checkout.lines.map(function (line) { return line.tax; }), [5, 0]);
  assert.deepEqual(printed.rows.map(function (row) { return row.lineTax; }), [5, 0]);
  assert.deepEqual([checkout.total, printed.total], [205, 205]);
});

test('invoice sums rounded line GST the same way as checkout', function () {
  var items = [
    { name: 'First item', price: 0.10, qty: 1, gstRate: 5 },
    { name: 'Second item', price: 0.10, qty: 1, gstRate: 5 }
  ];
  var checkout = pricing.computeTotals(items, '');
  var printed = invoice.computeInvoiceFigures({ items: items });

  assert.deepEqual(printed.rows.map(function (row) { return row.lineTax; }), [0.01, 0.01]);
  assert.deepEqual([checkout.tax, checkout.total], [0.02, 0.22]);
  assert.deepEqual([printed.tax, printed.total], [0.02, 0.22]);
});
