import { Counter } from 'k6/metrics';

export const ordersSuccess = new Counter('orders_success');
export const ordersSoldOut = new Counter('orders_sold_out');
export const ordersDuplicate = new Counter('orders_duplicate');
export const ordersNotOpen = new Counter('orders_not_open');
export const serverErrors = new Counter('server_errors');
export const timeouts = new Counter('timeouts');
export const unexpectedResponses = new Counter('unexpected_responses');

export const COUNTER_BY_CLASS = {
  success: ordersSuccess,
  sold_out: ordersSoldOut,
  duplicate: ordersDuplicate,
  not_open: ordersNotOpen,
  server_error: serverErrors,
  timeout: timeouts,
  unexpected: unexpectedResponses,
};
