// Murni (tanpa import k6) agar bisa diuji dengan `node --test`.
// Mengelompokkan respons POST /api/orders. Hanya server_error dan timeout yang dianggap error sistem.
export function classifyOrder(status, code) {
  if (status === 201) return 'success';
  if (status === 0) return 'timeout';
  if (status >= 500) return 'server_error';
  if (status === 409 && code === 'SOLD_OUT') return 'sold_out';
  if (status === 409 && code === 'ALREADY_PURCHASED') return 'duplicate';
  if (status === 403 && code === 'SALE_NOT_OPEN') return 'not_open';
  return 'unexpected';
}
