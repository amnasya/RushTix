import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyOrder } from '../lib/classify.js';

test('klasifikasi respons beli', () => {
  assert.equal(classifyOrder(201), 'success');
  assert.equal(classifyOrder(409, 'SOLD_OUT'), 'sold_out');
  assert.equal(classifyOrder(409, 'ALREADY_PURCHASED'), 'duplicate');
  assert.equal(classifyOrder(403, 'SALE_NOT_OPEN'), 'not_open');
  assert.equal(classifyOrder(500), 'server_error');
  assert.equal(classifyOrder(503), 'server_error');
  assert.equal(classifyOrder(0), 'timeout');
  assert.equal(classifyOrder(404, 'NOT_FOUND'), 'unexpected');
  assert.equal(classifyOrder(400, 'INVALID_REQUEST'), 'unexpected');
  assert.equal(classifyOrder(409, 'LAINNYA'), 'unexpected');
});
