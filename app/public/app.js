(function () {
  const CONCERT_ID = 1;
  const REFRESH_MS = 2000;
  const rupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
  const dateFmt = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeStyle: 'short' });

  const $ = (id) => document.getElementById(id);
  let saleOpensAt = null;
  let clockOffsetMs = 0; // selisih jam server - jam browser
  let categoriesRendered = false;

  function randomTestEmail() {
    const n = 1 + Math.floor(Math.random() * 20);
    return `user${String(n).padStart(5, '0')}@rushtix.test`;
  }

  function serverNow() {
    return Date.now() + clockOffsetMs;
  }

  function formatDuration(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const h = String(Math.floor(total / 3600)).padStart(2, '0');
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
    const s = String(total % 60).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }

  function renderCategories(categories) {
    const container = $('categories');
    container.innerHTML = '';
    for (const c of categories) {
      const pct = c.quota > 0 ? (c.remaining / c.quota) * 100 : 0;
      const card = document.createElement('article');
      card.className = 'card' + (c.remaining === 0 ? ' soldout' : pct <= 20 ? ' low' : '');
      card.innerHTML = `
        <h3></h3>
        <p class="price"></p>
        <div class="stock"><span>Sisa kursi</span><strong></strong></div>
        <div class="bar"><div style="width:${pct}%"></div></div>`;
      card.querySelector('h3').textContent = c.name;
      card.querySelector('.price').textContent = rupiah.format(c.price);
      card.querySelector('strong').textContent =
        c.remaining === 0 ? 'Habis' : `${c.remaining.toLocaleString('id-ID')} / ${c.quota.toLocaleString('id-ID')}`;
      container.appendChild(card);
    }

    if (!categoriesRendered) {
      const select = $('category');
      select.innerHTML = '';
      for (const c of categories) {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = `${c.name} — ${rupiah.format(c.price)}`;
        select.appendChild(opt);
      }
      categoriesRendered = true;
    }
  }

  async function refresh() {
    try {
      const res = await fetch(`/api/concerts/${CONCERT_ID}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      clockOffsetMs = new Date(data.serverTime).getTime() - Date.now();
      saleOpensAt = new Date(data.saleOpensAt).getTime();
      $('concert-name').textContent = data.name;
      $('concert-venue').textContent = data.venue;
      $('concert-date').textContent = dateFmt.format(new Date(data.startsAt));
      renderCategories(data.categories);
    } catch (err) {
      $('countdown-label').textContent = 'Server sedang sibuk, mencoba lagi…';
    }
  }

  function tick() {
    if (saleOpensAt === null) return;
    const left = saleOpensAt - serverNow();
    const open = left <= 0;
    $('countdown-box').classList.toggle('open', open);
    $('countdown-label').textContent = open ? 'Penjualan' : 'Penjualan dibuka dalam';
    $('countdown').textContent = open ? 'SUDAH DIBUKA' : formatDuration(left);
    $('buy-button').disabled = !open;
  }

  async function loadMode() {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      $('mode').textContent = `mode: ${data.mode}`;
    } catch (err) {
      $('mode').textContent = 'server tidak terjangkau';
    }
  }

  $('buy-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const result = $('result');
    const button = $('buy-button');
    button.disabled = true;
    result.className = 'result';
    result.textContent = 'Memproses…';
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: $('email').value.trim(), categoryId: Number($('category').value) }),
      });
      const body = await res.json();
      if (res.status === 201) {
        result.className = 'result ok';
        result.textContent = `Berhasil! Nomor pesanan #${body.orderId}`;
      } else {
        result.className = 'result err';
        result.textContent = body.message || `Gagal (HTTP ${res.status})`;
      }
    } catch (err) {
      result.className = 'result err';
      result.textContent = 'Tidak dapat menghubungi server, coba lagi.';
    } finally {
      tick();
      refresh();
    }
  });

  $('email').value = randomTestEmail();
  loadMode();
  refresh();
  setInterval(refresh, REFRESH_MS);
  setInterval(tick, 250);
})();
