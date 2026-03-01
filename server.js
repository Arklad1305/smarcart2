/**
 * SmartCart - Dashboard local
 * Corre en http://localhost:3000
 */
const express = require('express');
const app = express();
app.use(express.json());

// ─── APIs Confirmadas ──────────────────────────────────────
const JUMBO = {
  url: 'https://bff.jumbo.cl/catalog/plp',
  headers: {
    'apikey': 'be-reg-groceries-jumbo-catalog-w54byfvkmju5',
    'content-type': 'application/json',
    'origin': 'https://www.jumbo.cl',
    'referer': 'https://www.jumbo.cl/',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'x-client-platform': 'web',
  }
};

const SISA = {
  url: 'https://be-reg-groceries-bff-sisa.ecomm.cencosud.com/catalog/plp',
  headers: {
    'apikey': 'be-reg-groceries-sisa-catalog-wdhhq5a2fken',
    'content-type': 'application/json',
    'origin': 'https://www.santaisabel.cl',
    'referer': 'https://www.santaisabel.cl/',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'x-client-platform': 'web',
    'x-client-version': '2.3.3',
  }
};

// ─── Unimarc session (se refresca automáticamente) ─────────
const unimarcSession = { anonymous: null, session: null, fetchedAt: 0 };

async function getUnimarcTokens() {
  if (unimarcSession.anonymous && Date.now() - unimarcSession.fetchedAt < 30 * 60 * 1000) {
    return unimarcSession;
  }
  try {
    const r = await fetch('https://www.unimarc.cl', {
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
    });
    const setCookie = r.headers.get('set-cookie') || '';
    const anonMatch = setCookie.match(/sessionAnonymousId=([^;]+)/);
    const sessMatch = setCookie.match(/sessionNanoId=([^;]+)/);
    if (anonMatch && sessMatch) {
      unimarcSession.anonymous = anonMatch[1];
      unimarcSession.session   = sessMatch[1];
      unimarcSession.fetchedAt = Date.now();
      console.log('Unimarc tokens refreshed');
    }
  } catch {}
  return unimarcSession;
}


// ─── Scraper Jumbo ─────────────────────────────────────────
async function searchJumbo(query) {
  try {
    const res = await fetch(JUMBO.url, {
      method: 'POST',
      headers: JUMBO.headers,
      body: JSON.stringify({ store: 'jumboclj512', fullText: query, from: 0, to: 40, hideUnavailableItems: true })
    });
    const data = await res.json();
    return (data.products || []).map(p => ({
      name: p.items?.[0]?.name || p.productName || '?',
      price: p.items?.[0]?.price || null,
      brand: p.brand || '',
      image: (typeof p.items?.[0]?.images?.[0] === 'string' ? p.items[0].images[0] : p.items?.[0]?.images?.[0]?.imageUrl) || null,
      store: 'Jumbo'
    }));
  } catch (e) {
    return { error: e.message };
  }
}

// ─── Scraper Santa Isabel ──────────────────────────────────
async function searchSisa(query) {
  try {
    const res = await fetch(SISA.url, {
      method: 'POST',
      headers: SISA.headers,
      body: JSON.stringify({
        store: 'pedrofontova',
        collections: [], brands: [], selectedFacets: [],
        fullText: query, from: 0, to: 40,
        hideUnavailableItems: false,
        orderBy: '', promotionalCards: false, sponsoredProducts: false
      })
    });
    const data = await res.json();
    return (data.products || []).map(p => ({
      name: p.items?.[0]?.name || p.productName || '?',
      price: p.items?.[0]?.price || null,
      brand: p.brand || '',
      image: (typeof p.items?.[0]?.images?.[0] === 'string' ? p.items[0].images[0] : p.items?.[0]?.images?.[0]?.imageUrl) || null,
      store: 'Santa Isabel'
    }));
  } catch (e) {
    return { error: e.message };
  }
}

// ─── Scraper Unimarc ───────────────────────────────────────
async function searchUnimarc(query) {
  try {
    const tokens = await getUnimarcTokens();
    const anonymous = tokens.anonymous || 'uQKBwYo-lhKi77vklkWmu'; // fallback
    const session   = tokens.session   || '0BkOZu1ZN-Vb0fXnR1wjM'; // fallback
    const res = await fetch('https://bff-unimarc-ecommerce.unimarc.cl/catalog/product/search', {
      method: 'POST',
      headers: {
        'anonymous': anonymous,
        'channel': 'UNIMARC',
        'session': session,
        'source': 'web',
        'version': '1.0.0',
        'content-type': 'application/json',
        'origin': 'https://www.unimarc.cl',
        'referer': 'https://www.unimarc.cl/',
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      body: JSON.stringify({ from: '0', orderBy: '', searching: query, promotionsOnly: false, to: '40', userTriggered: true })
    });
    const data = await res.json();
    return (data.availableProducts || []).map(p => ({
      name: p.item?.nameComplete || p.item?.name || '?',
      price: parseFloat((p.price?.price || '0').replace(/\$|\./g, '').replace(',', '.')) || null,
      brand: p.item?.brand || '',
      image: typeof p.item?.images?.[0] === 'string' ? p.item.images[0] : p.item?.images?.[0]?.imageUrl || null,
      saving: p.price?.saving || null,
      store: 'Unimarc'
    }));
  } catch (e) {
    return { error: e.message };
  }
}

// ─── Scraper Alvi (HTML scraping — usa __NEXT_DATA__) ──────
async function searchAlvi(query) {
  try {
    const res = await fetch('https://www.alvi.cl/search?q=' + encodeURIComponent(query), {
      headers: {
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': 'es-CL,es;q=0.9',
      }
    });
    const html = await res.text();
    const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([^<]+)<\/script>/);
    if (!m) return [];
    const data = JSON.parse(m[1]);
    const queries = data.props?.pageProps?.dehydratedState?.queries || [];
    let prods = [];
    for (const q of queries) {
      const ap = q.state?.data?.availableProducts;
      if (Array.isArray(ap) && ap.length) { prods = ap; break; }
    }
    return prods.map(p => ({
      name: p.nameComplete || p.name || '?',
      price: p.sellers?.[0]?.price || null,
      brand: p.brand || '',
      image: p.images?.[0] || null,
      store: 'Alvi'
    }));
  } catch (e) {
    return { error: e.message };
  }
}

// ─── Rutas API ─────────────────────────────────────────────
app.get('/api/search', async (req, res) => {
  const q = req.query.q || 'leche';
  const [jumbo, sisa, unimarc, alvi] = await Promise.all([searchJumbo(q), searchSisa(q), searchUnimarc(q), searchAlvi(q)]);
  res.json({ query: q, jumbo, sisa, unimarc, alvi });
});

app.get('/api/status', (req, res) => {
  res.json({
    apis: [
      { name: 'Jumbo', status: 'activa', endpoint: JUMBO.url },
      { name: 'Santa Isabel', status: 'activa', endpoint: SISA.url },
      { name: 'Unimarc', status: 'activa', endpoint: 'bff-unimarc-ecommerce.unimarc.cl' },
      { name: 'Alvi', status: 'activa', endpoint: 'bff-alvi-web.alvi.cl' },
      { name: 'Líder', status: 'pendiente', endpoint: 'orchestra/graphql' },
      { name: 'Tottus', status: 'pendiente', endpoint: 'falabella.com' },
    ]
  });
});

// ─── UI ────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>SmartCart</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;height:100vh;overflow:hidden;display:flex;flex-direction:column}
/* Header */
.hdr{background:#1e293b;border-bottom:1px solid #334155;padding:0 20px;height:56px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0}
.hdr-brand{display:flex;align-items:center;gap:8px;font-size:1.05rem;font-weight:700}
.hdr-status{display:flex;gap:6px}
.badge{padding:3px 10px;border-radius:99px;font-size:0.7rem;font-weight:600;border:1px solid}
.badge.activa{background:#22c55e18;color:#22c55e;border-color:#22c55e40}
.badge.investigando{background:#fbbf2418;color:#fbbf24;border-color:#fbbf2440}
.badge.pendiente{background:#f8717118;color:#f87171;border-color:#f8717140}
/* Layout 2 paneles */
.app{display:grid;grid-template-columns:1fr 340px;flex:1;overflow:hidden}
/* Panel izquierdo */
.left{display:flex;flex-direction:column;overflow:hidden;border-right:1px solid #334155}
.search-bar{padding:14px 18px;display:flex;gap:8px;background:#1e293b;border-bottom:1px solid #334155;flex-shrink:0}
.search-bar input{flex:1;padding:9px 14px;background:#0f172a;border:1px solid #334155;border-radius:8px;color:#e2e8f0;font-size:0.9rem;outline:none}
.search-bar input:focus{border-color:#818cf8}
.btn-add{padding:9px 18px;background:#818cf8;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:600;font-size:0.85rem;white-space:nowrap}
.btn-add:hover{background:#6366f1}
.btn-add:disabled{opacity:.4;cursor:not-allowed}
.results-area{flex:1;overflow-y:auto;padding:18px}
/* Welcome */
.welcome{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:10px;color:#475569;text-align:center}
.welcome .ico{font-size:2.8rem}
.welcome h3{color:#64748b;font-size:.95rem}
.welcome p{font-size:.8rem;max-width:260px;line-height:1.5}
/* Resultados de busqueda */
.res-header{font-size:.78rem;color:#64748b;margin-bottom:14px}
.res-header strong{color:#94a3b8}
.store-group{margin-bottom:20px}
.store-group-title{font-size:.7rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#475569;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #1e293b}
.cards-row{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
.pcard{background:#1e293b;border:1px solid #334155;border-radius:10px;padding:10px;cursor:pointer;transition:border-color .15s}
.pcard:hover{border-color:#818cf8}
.pcard img{width:64px;height:64px;object-fit:contain;background:#fff;border-radius:6px;padding:3px;display:block;margin:0 auto 8px}
.pcard-img-ph{width:64px;height:64px;background:#334155;border-radius:6px;margin:0 auto 8px}
.pcard-name{font-size:.72rem;line-height:1.3;color:#cbd5e1;margin-bottom:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pcard-brand{font-size:.65rem;color:#475569;margin-bottom:6px}
.pcard-price{font-size:.95rem;font-weight:700;color:#22c55e}
.pcard-add{margin-top:6px;padding:6px;background:#818cf8;border:none;border-radius:6px;color:#fff;font-size:.72rem;font-weight:700;text-align:center;cursor:pointer;width:100%}
.pcard-add:hover{background:#6366f1}
.pcard-added{margin-top:6px;padding:5px;background:#15332a;border:1px solid #22c55e40;border-radius:6px;color:#22c55e;font-size:.72rem;font-weight:600;text-align:center}
/* Controles de cantidad */
.qty-ctrl{display:flex;align-items:center;justify-content:space-between;background:#0f172a;border:1px solid #334155;border-radius:6px;overflow:hidden;margin-top:4px}
.qty-btn{background:none;border:none;color:#94a3b8;cursor:pointer;padding:3px 10px;font-size:1rem;font-weight:700;line-height:1}
.qty-btn:hover{background:#334155;color:#e2e8f0}
.qty-num{font-size:.8rem;font-weight:700;color:#e2e8f0;min-width:24px;text-align:center}
/* Imagen en lista */
.list-item-img{width:36px;height:36px;object-fit:contain;background:#fff;border-radius:5px;padding:2px;flex-shrink:0}
.list-item-img-ph{width:36px;height:36px;background:#334155;border-radius:5px;flex-shrink:0}
.list-item-top{display:flex;align-items:center;gap:8px;margin-bottom:7px}
/* Panel derecho - carrito */
.right{display:flex;flex-direction:column;overflow:hidden;background:#1a2236}
.cart-hdr{padding:14px 16px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #334155;flex-shrink:0}
.cart-hdr h2{font-size:.9rem;font-weight:700}
.cart-count{font-size:.7rem;background:#334155;padding:2px 8px;border-radius:99px;color:#94a3b8}
.list-wrap{flex:1;overflow-y:auto;padding:10px}
.list-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:8px;color:#334155;text-align:center;font-size:.8rem}
.list-empty .ico{font-size:2rem}
/* Items de la lista */
.list-item{background:#0f172a;border:1px solid #334155;border-radius:8px;padding:10px;margin-bottom:8px}
.list-item-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:7px}
.list-item-q{font-weight:600;font-size:.85rem;text-transform:capitalize}
.btn-rm{background:none;border:none;color:#334155;cursor:pointer;font-size:.8rem;padding:2px 5px;border-radius:4px}
.btn-rm:hover{color:#f87171;background:#f8717110}
.price-rows{display:flex;flex-direction:column;gap:3px}
.price-row{display:flex;align-items:center;justify-content:space-between;padding:4px 8px;border-radius:5px;font-size:.75rem}
.price-row.best{background:#15332a;border:1px solid #22c55e30}
.price-row .sname{color:#64748b}
.price-row .sprice{font-weight:700;color:#94a3b8}
.price-row.best .sprice{color:#22c55e}
.best-tag{font-size:.6rem;background:#22c55e20;color:#22c55e;padding:1px 5px;border-radius:99px}
.loading-item{color:#475569;font-size:.75rem;padding:4px 0}
/* Acciones del carrito */
.cart-actions{padding:10px;border-top:1px solid #334155;display:flex;gap:8px;flex-shrink:0}
.btn-optimize{flex:1;padding:11px;background:#6366f1;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:700;font-size:.85rem}
.btn-optimize:hover{background:#4f46e5}
.btn-optimize:disabled{opacity:.35;cursor:not-allowed}
.btn-clear{padding:11px 14px;background:transparent;color:#475569;border:1px solid #334155;border-radius:8px;cursor:pointer;font-size:.8rem}
.btn-clear:hover{color:#f87171;border-color:#f87171}
/* Resultado optimizado */
.opt-result{border-top:1px solid #334155;padding:12px;overflow-y:auto;max-height:42vh;flex-shrink:0}
.opt-title{font-size:.7rem;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em;margin-bottom:10px}
.cart-block{background:#0f172a;border:1px solid #334155;border-radius:8px;padding:10px;margin-bottom:8px}
.cart-block-hdr{display:flex;justify-content:space-between;align-items:center;font-size:.8rem;font-weight:700;margin-bottom:7px}
.cart-block-items{}
.cart-row{display:flex;justify-content:space-between;font-size:.74rem;color:#64748b;padding:2px 0}
.cart-row span:last-child{color:#94a3b8}
.cart-subtotal{display:flex;justify-content:space-between;font-size:.8rem;font-weight:700;color:#22c55e;border-top:1px solid #334155;margin-top:7px;padding-top:7px}
.savings-box{background:linear-gradient(135deg,#15332a,#0f2d1e);border:1px solid #22c55e40;border-radius:8px;padding:12px;text-align:center}
.savings-amt{font-size:1.4rem;font-weight:800;color:#22c55e}
.savings-lbl{font-size:.7rem;color:#6ee7b7;margin-top:2px}
/* Best pick en lista */
.best-pick{display:flex;align-items:center;justify-content:space-between;background:#15332a;border:1px solid #22c55e35;border-radius:7px;padding:7px 10px;margin-bottom:5px}
.best-pick-store{font-size:.72rem;font-weight:700;color:#22c55e;background:#22c55e18;padding:2px 8px;border-radius:99px}
.best-pick-price{font-size:.95rem;font-weight:800;color:#22c55e}
/* Otras tiendas */
.other-stores{display:flex;flex-direction:column;gap:2px;margin-bottom:5px;padding:0 2px}
.other-row{display:flex;justify-content:space-between;align-items:center;font-size:.7rem;color:#475569;padding:3px 8px;border-radius:5px}
.other-row:hover{background:#1e293b}
.other-row span:last-child{color:#64748b}
/* Tarjeta de comparación de precios */
.pc-card{background:#1e293b;border:1px solid #334155;border-radius:16px;overflow:hidden;max-width:380px;transition:transform .2s,box-shadow .2s}
.pc-card:hover{transform:translateY(-2px);box-shadow:0 12px 40px rgba(0,0,0,.5)}
.pc-img{height:160px;background:#fff;display:flex;align-items:center;justify-content:center;padding:12px}
.pc-img img{max-height:100%;max-width:100%;object-fit:contain}
.pc-img-ph{height:160px;background:#334155;display:flex;align-items:center;justify-content:center;font-size:2.5rem;color:#475569}
.pc-body{padding:14px 14px 10px}
.pc-name{font-size:.82rem;font-weight:600;color:#e2e8f0;line-height:1.4;margin-bottom:12px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pc-prices{display:flex;flex-direction:column;gap:5px}
.pc-price-row{display:flex;align-items:center;justify-content:space-between;padding:7px 10px;border-radius:9px;background:#0f172a;border:1px solid transparent}
.pc-price-row.best{background:#0d2a1a;border-color:#22c55e30}
.store-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:7px;font-size:.68rem;font-weight:700}
.pc-price{font-size:.9rem;font-weight:700;color:#94a3b8;display:flex;align-items:center;gap:5px}
.pc-price.best{color:#22c55e}
.pc-best-tag{font-size:.58rem;background:#22c55e15;color:#22c55e;padding:1px 5px;border-radius:4px}
.pc-add{display:block;width:100%;padding:12px;background:#6366f1;border:none;color:#fff;font-size:.8rem;font-weight:700;cursor:pointer;transition:background .15s;letter-spacing:.02em}
.pc-add:hover{background:#4f46e5}
.pc-added{display:block;width:100%;padding:12px;background:#15332a;color:#22c55e;font-size:.8rem;font-weight:600;text-align:center;border-top:1px solid #22c55e20}
/* Store chip helper */
.store-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:7px;font-size:.68rem;font-weight:700}
/* Sección de todos los productos */
.prod-section-title{font-size:.7rem;color:#475569;text-transform:uppercase;letter-spacing:.05em;font-weight:700;padding-bottom:5px;border-bottom:1px solid #1e293b;margin-top:14px}
.prod-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:8px}
/* Mini card */
.pm-card{background:#1e293b;border:1px solid #334155;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;transition:transform .15s,border-color .15s}
.pm-card:hover{transform:translateY(-2px);border-color:#475569;box-shadow:0 6px 20px rgba(0,0,0,.4)}
.pm-img{height:90px;background:#fff;display:flex;align-items:center;justify-content:center;padding:6px;flex-shrink:0}
.pm-img img{max-height:100%;max-width:100%;object-fit:contain}
.pm-img-ph{height:90px;background:#334155;display:flex;align-items:center;justify-content:center;font-size:1.4rem;color:#475569;flex-shrink:0}
.pm-body{padding:8px 8px 4px;flex:1}
.pm-name{font-size:.68rem;color:#cbd5e1;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.pm-prices{display:flex;flex-direction:column;gap:3px;padding:5px 6px;border-top:1px solid #334155}
.pm-price-row{display:flex;align-items:center;justify-content:space-between;padding:4px 6px;border-radius:6px;background:#0f172a}
.pm-price-row.best{background:#0d2a1a}
.pm-price{font-size:.75rem;font-weight:700;color:#64748b;display:flex;align-items:center;gap:3px}
.pm-price.best{color:#22c55e}
.pm-best-tag{font-size:.55rem;color:#22c55e}
.pm-add{display:block;width:100%;padding:8px;background:#6366f1;border:none;color:#fff;font-size:.72rem;font-weight:700;cursor:pointer;transition:background .15s}
.pm-add:hover{background:#4f46e5}
.pm-added{display:block;width:100%;padding:8px;background:#15332a;color:#22c55e;font-size:.72rem;font-weight:600;text-align:center;border-top:1px solid #22c55e20}
/* Modo de compra */
.mode-tabs{display:flex;gap:4px;padding:8px 10px;border-top:1px solid #334155;background:#1a2236;flex-shrink:0}
.mode-tab{flex:1;padding:7px 4px;background:transparent;border:1px solid #334155;border-radius:7px;color:#475569;font-size:.7rem;font-weight:600;cursor:pointer;text-align:center;transition:all .15s}
.mode-tab.active{background:#1e3a5f;color:#93c5fd;border-color:#2563eb40}
.mode-tab:hover:not(.active){background:#1e293b;color:#94a3b8}
/* Ordenamiento */
.sort-bar{display:flex;align-items:center;gap:6px;margin-bottom:12px;flex-wrap:wrap}
.sort-btn{padding:4px 12px;border-radius:99px;border:1px solid #334155;background:transparent;color:#64748b;font-size:.7rem;font-weight:600;cursor:pointer;transition:all .15s}
.sort-btn.active{background:#1e3a5f;color:#93c5fd;border-color:#2563eb40}
.sort-btn:hover:not(.active){background:#1e293b;color:#94a3b8}
/* Spinner */
@keyframes spin{to{transform:rotate(360deg)}}
.spin{display:inline-block;width:14px;height:14px;border:2px solid #334155;border-top-color:#818cf8;border-radius:50%;animation:spin .7s linear infinite;vertical-align:middle;margin-right:6px}
</style>
</head>
<body>

<div class="hdr">
  <div class="hdr-brand">🛒 SmartCart</div>
  <div class="hdr-status" id="status"></div>
</div>

<div class="app">

  <!-- Panel izquierdo: búsqueda + resultados -->
  <div class="left">
    <div class="search-bar">
      <input id="q" type="text" placeholder="¿Qué necesitas? ej: leche, arroz, pollo..." />
      <button class="btn-add" id="btnAdd" onclick="buscar()">Buscar</button>
    </div>
    <div class="results-area" id="results">
      <div class="welcome">
        <div class="ico">🛒</div>
        <h3>Bienvenido a SmartCart</h3>
        <p>Escribe un producto y haz clic en <strong>+ Agregar</strong> para comparar precios y armar tu carrito optimizado.</p>
      </div>
    </div>
  </div>

  <!-- Panel derecho: lista + carrito -->
  <div class="right">
    <div class="cart-hdr">
      <h2>Mi Lista</h2>
      <span class="cart-count" id="cartCount">0 items</span>
    </div>

    <div class="list-wrap" id="listWrap">
      <div class="list-empty">
        <div class="ico">🛍️</div>
        <div>Agrega productos<br>a tu lista</div>
      </div>
    </div>

    <div class="mode-tabs">
      <button class="mode-tab active" data-mode="despacho" onclick="setModo('despacho')">🚚 Despacho</button>
      <button class="mode-tab" data-mode="retiro" onclick="setModo('retiro')">🏪 Retiro</button>
      <button class="mode-tab" data-mode="presencial" onclick="setModo('presencial')">🚶 Presencial</button>
    </div>

    <div class="cart-actions">
      <button class="btn-optimize" id="btnOpt" onclick="optimizar()" disabled>⚡ Optimizar Carrito</button>
      <button class="btn-clear" onclick="clearList()">Limpiar</button>
    </div>

    <div class="opt-result" id="optResult" style="display:none"></div>
  </div>

</div>

<script>
// ─── Config tiendas ───────────────────────────────────────
const STORE_META = {
  jumbo:   { name:'Jumbo',        badge:'J',  badgeClass:'sbadge-J',  logo:'🐘', color:'#4ade80', chipBg:'#14532d', hdrBg:'#0d2e1a' },
  unimarc: { name:'Unimarc',      badge:'U',  badgeClass:'sbadge-U',  logo:'🔵', color:'#60a5fa', chipBg:'#1e3a5f', hdrBg:'#0c1e35' },
  sisa:    { name:'Santa Isabel', badge:'SI', badgeClass:'sbadge-SI', logo:'🔴', color:'#f87171', chipBg:'#450a0a', hdrBg:'#2d0808' },
  alvi:    { name:'Alvi',         badge:'A',  badgeClass:'sbadge-A',  logo:'🟠', color:'#fb923c', chipBg:'#431407', hdrBg:'#2c0e06' },
};
const STORE_ICON = { 'Jumbo':'🐘', 'Unimarc':'🔵', 'Santa Isabel':'🔴', 'Alvi':'🟠' };

// ─── Config envío (actualizable) ──────────────────────────
const SHIPPING_CFG = {
  'Jumbo':        { min:25000, cost:2990 },
  'Unimarc':      { min:20000, cost:2990 },
  'Santa Isabel': { min:25000, cost:2990 },
  'Alvi':         { min:30000, cost:3490 },
};

// ─── Estado ───────────────────────────────────────────────
let lista = []; // [{id, name, query, qty, image, bestPerStore}]
let modoCompra = 'despacho';
let sortMode = 'relevancia';
const added = new Set();   // Set de groupKeys ya agregados
const groupCache = {};     // { groupKey: {name, storeMap, img, query} }

function groupKey(name){
  // Key determinístico: primeras 5 palabras significativas normalizadas
  const k = normalizeName(name).split(' ').filter(w=>w.length>=3).slice(0,5).join('-');
  return k || name.slice(0,20).replace(/\s+/g,'-').toLowerCase();
}

function setModo(m){
  modoCompra = m;
  document.querySelectorAll('.mode-tab').forEach(t=>t.classList.toggle('active', t.dataset.mode===m));
  document.getElementById('optResult').style.display='none';
}

function setSortMode(mode){
  sortMode = mode;
  if(displayedQuery && searchCache[displayedQuery]) renderResultados(displayedQuery, searchCache[displayedQuery]);
}

// ─── Utils ────────────────────────────────────────────────
function fp(p){ return p ? '$'+Math.round(p).toLocaleString('es-CL') : '—'; }
function esc(s){ return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); }

// ─── Filtro de relevancia ─────────────────────────────────
function esRelevante(nombre, query){
  const palabras = query.toLowerCase().split(/\s+/).filter(w=>w.length>=3);
  if(!palabras.length) return true;
  const n = (nombre||'').toLowerCase();
  return palabras.some(w=>n.includes(w));
}

// ─── Matching de productos entre tiendas ──────────────────
function normalizeName(name){
  return (name||'').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/\b\d+[,.]?\d*\s*(kg|kgs|g|gr|mg|ml|cl|l|lt|litros?|gramos?|kilos?|cc|oz|un|unid)\b/gi,'')
    .replace(/\b(de|la|el|los|las|del|un|una|con|sin|para|al|y|e|o|x)\b/g,'')
    .replace(/[^a-z\s]/g,'').replace(/\s+/g,' ').trim();
}
function wordSim(a,b){
  const wa=new Set(a.split(' ').filter(w=>w.length>=3));
  const wb=new Set(b.split(' ').filter(w=>w.length>=3));
  if(!wa.size||!wb.size) return 0;
  const inter=[...wa].filter(w=>wb.has(w)).length;
  return inter/(new Set([...wa,...wb]).size);
}
function groupProducts(prods){
  const groups=[];
  prods.forEach(p=>{
    const norm=normalizeName(p.name);
    let best=null,bestSim=0;
    groups.forEach(g=>{ const s=wordSim(g.norm,norm); if(s>bestSim&&s>=0.72){bestSim=s;best=g;} });
    if(best){ best.prods.push(p); }
    else{ groups.push({norm,name:p.name,prods:[p]}); }
  });
  return groups.map(g=>{
    const storeMap={};
    g.prods.forEach(p=>{ if(!storeMap[p.meta.name]||p.price<storeMap[p.meta.name].price) storeMap[p.meta.name]=p; });
    const minPrice=Math.min(...Object.values(storeMap).map(p=>p.price));
    const img=g.prods.find(p=>p.image)?.image||null;
    return {name:g.name,storeMap,storeCount:Object.keys(storeMap).length,minPrice,img};
  }).sort((a,b)=>b.storeCount-a.storeCount||a.minPrice-b.minPrice);
}

// ─── Agregar producto específico desde card ───────────────
function agregarGrupo(gKey){
  const group = groupCache[gKey];
  if(!group || added.has(gKey)) return;
  added.add(gKey);
  lista.push({
    id: Date.now(),
    name: group.name,
    query: group.query,
    qty: 1,
    image: group.img,
    loading: false,
    bestPerStore: group.storeMap
  });
  renderLista();
  updateOptBtn();
  // Refrescar cards para actualizar botones
  if(searchCache[group.query]) renderResultados(group.query, searchCache[group.query]);
}

// ─── Cache de búsquedas ───────────────────────────────────
const searchCache={};
let displayedQuery='';

// ─── Buscar (solo muestra resultados, no agrega a lista) ──
async function buscar(){
  const inp=document.getElementById('q');
  const q=inp.value.trim().toLowerCase();
  if(!q) return;
  displayedQuery=q;
  renderResultados(q,null);
  try{
    const r=await fetch('/api/search?q='+encodeURIComponent(q));
    const data=await r.json();
    searchCache[q]=data;
    renderResultados(q,data);
  }catch(e){
    document.getElementById('results').innerHTML='<div style="color:#f87171;text-align:center;padding:40px">Error al buscar. Intenta de nuevo.</div>';
  }
}

// ─── Agregar item a la lista ──────────────────────────────
async function agregarItem(q){
  q=q||displayedQuery;
  if(!q||added.has(q)) return;
  added.add(q);
  const id=Date.now();
  lista.push({id,query:q,qty:1,image:null,loading:true,bestPerStore:{}});
  renderLista();
  // Actualizar botones en resultados
  if(searchCache[q]) renderResultados(q,searchCache[q]);
  try{
    let data=searchCache[q];
    if(!data){
      const r=await fetch('/api/search?q='+encodeURIComponent(q));
      data=await r.json();
      searchCache[q]=data;
    }
    const best={};
    [['jumbo','Jumbo'],['unimarc','Unimarc'],['sisa','Santa Isabel']].forEach(([k,name])=>{
      const prods=data[k];
      if(!prods||prods.error||!prods.length) return;
      const cheap=prods.filter(p=>p.price&&esRelevante(p.name,q)).sort((a,b)=>a.price-b.price)[0];
      if(cheap) best[name]=cheap;
    });
    let sharedImg=null;
    for(const k of ['unimarc','jumbo','sisa']){
      const img=data[k]?.find?.(p=>p.image)?.image;
      if(img){sharedImg=img;break;}
    }
    const item=lista.find(i=>i.id===id);
    if(item){item.loading=false;item.bestPerStore=best;item.image=sharedImg;}
    renderResultados(q,data);
  }catch(e){
    const item=lista.find(i=>i.id===id);
    if(item){item.loading=false;item.error=e.message;}
  }
  renderLista();
  updateOptBtn();
}

// ─── Render resultados de búsqueda ────────────────────────
function renderResultados(q, data){
  const el = document.getElementById('results');

  if(!data){
    el.innerHTML = '<div style="padding:40px;text-align:center;color:#475569"><span class="spin"></span>Buscando '+esc(q)+'...</div>';
    return;
  }

  // Recolectar todos los productos relevantes con su meta
  const allProds = [];
  Object.entries(STORE_META).forEach(([key,meta])=>{
    const prods = data[key];
    if(!prods||prods.error) return;
    prods.filter(p=>p.price).forEach(p=>allProds.push({...p,meta}));
  });

  let html = '<div class="res-header">Resultados para "<strong>'+esc(q)+'</strong>"</div>';

  if(!allProds.length){
    html += '<div style="color:#475569;text-align:center;padding:40px">Sin resultados</div>';
    el.innerHTML = html;
    return;
  }

  // Agrupar por similitud de nombre
  const groups = groupProducts(allProds);

  // Aplicar ordenamiento
  let displayGroups = [...groups];
  if(sortMode === 'precio-asc')  displayGroups.sort((a,b) => a.minPrice - b.minPrice);
  else if(sortMode === 'precio-desc') displayGroups.sort((a,b) => b.minPrice - a.minPrice);
  else if(sortMode === 'az') displayGroups.sort((a,b) => a.name.localeCompare(b.name, 'es'));
  // 'relevancia' mantiene el orden de groupProducts (más tiendas primero, luego menor precio)

  // Barra de ordenamiento
  const sortLabels = {'relevancia':'Relevancia','precio-asc':'↑ Menor precio','precio-desc':'↓ Mayor precio','az':'A → Z'};
  const sortBar = '<div class="sort-bar"><span style="font-size:.68rem;color:#475569;margin-right:2px">Ordenar:</span>'+
    ['relevancia','precio-asc','precio-desc','az'].map(m=>
      '<button class="sort-btn'+(sortMode===m?' active':'')+'" onclick="setSortMode(\\'' + m + '\\')">'+sortLabels[m]+'</button>'
    ).join('')+
  '</div>';

  const cards = displayGroups.slice(0,48).map(group=>{
    const gKey = groupKey(group.name);
    groupCache[gKey] = {name:group.name, storeMap:group.storeMap, img:group.img, query:q};
    const isAdded = added.has(gKey);

    const imgEl = group.img
      ? '<div class="pm-img"><img src="'+esc(group.img)+'" alt="" loading="lazy" onerror="this.hidden=1"></div>'
      : '<div class="pm-img-ph">📦</div>';

    const priceRows = Object.values(STORE_META).map(meta=>{
      const p = group.storeMap[meta.name];
      if(!p) return '';
      const isBest = p.price===group.minPrice;
      return '<div class="pm-price-row'+(isBest?' best':'')+'">'+
        '<span class="store-chip" style="background:'+meta.chipBg+';color:'+meta.color+'">'+meta.logo+' '+meta.name+'</span>'+
        '<span class="pm-price'+(isBest?' best':'')+'">'+fp(p.price)+(isBest?' <span class="pm-best-tag">★</span>':'')+'</span>'+
      '</div>';
    }).filter(Boolean).join('');

    const safeKey = gKey.replace(/[^a-z0-9-]/g,'');
    const addBtn = isAdded
      ? '<div class="pm-added">✓ En tu lista</div>'
      : '<button class="pm-add" onclick="agregarGrupo(\\'' + safeKey + '\\')">+ Agregar</button>';

    return '<div class="pm-card">'+
      imgEl+
      '<div class="pm-body"><div class="pm-name">'+esc(group.name.substring(0,70))+'</div></div>'+
      '<div class="pm-prices">'+priceRows+'</div>'+
      addBtn+
    '</div>';
  }).join('');

  html += sortBar+'<div class="prod-section-title">'+displayGroups.length+' productos</div>'+
    '<div class="prod-grid">'+cards+'</div>';
  el.innerHTML = html;
}

// ─── Render lista de items ────────────────────────────────
function renderLista(){
  const el = document.getElementById('listWrap');
  document.getElementById('cartCount').textContent = lista.length+' item'+(lista.length!==1?'s':'');

  if(!lista.length){
    el.innerHTML = '<div class="list-empty"><div class="ico">🛍️</div><div>Agrega productos<br>a tu lista</div></div>';
    return;
  }

  el.innerHTML = lista.map(item=>{
    const imgEl = item.image
      ? '<img class="list-item-img" src="'+esc(item.image)+'" alt="" loading="lazy" onerror="this.hidden=true">'
      : '<div class="list-item-img-ph"></div>';

    if(item.loading) return '<div class="list-item"><div class="list-item-top">'+imgEl+'<span class="list-item-q">'+esc(item.name||item.query)+'</span><button class="btn-rm" onclick="removeItem('+item.id+')">✕</button></div><div class="loading-item"><span class="spin"></span>Buscando precios...</div></div>';

    const stores = Object.entries(item.bestPerStore).sort((a,b)=>(a[1].price||0)-(b[1].price||0));
    const [bestStore, bestProd] = stores[0] || [];
    const bestTotal = bestProd ? bestProd.price * item.qty : null;

    // Línea de mejor precio — muy clara
    const bestLine = bestProd
      ? '<div class="best-pick">'+
          '<span class="best-pick-store">'+esc(bestStore)+'</span>'+
          '<span class="best-pick-price">'+fp(bestTotal)+(item.qty>1?' <span style="font-size:.65rem;font-weight:400;color:#6ee7b7">x'+item.qty+' ('+fp(bestProd.price)+' c/u)</span>':'')+'</span>'+
        '</div>'
      : '<div style="color:#475569;font-size:.72rem">Sin resultados</div>';

    // Otras tiendas colapsadas
    const otherRows = stores.slice(1).map(([s,p])=>
      '<div class="other-row"><span>'+esc(s)+'</span><span>'+fp(p.price)+(item.qty>1?' x'+item.qty+' = '+fp(p.price*item.qty):'')+'</span></div>'
    ).join('');
    const othersHtml = otherRows ? '<div class="other-stores">'+otherRows+'</div>' : '';

    const qty = '<div class="qty-ctrl"><button class="qty-btn" onclick="changeQty('+item.id+',-1)">−</button><span class="qty-num">'+item.qty+'</span><button class="qty-btn" onclick="changeQty('+item.id+',1)">+</button></div>';

    return '<div class="list-item">'+
      '<div class="list-item-top">'+imgEl+'<span class="list-item-q">'+esc(item.name||item.query)+'</span><button class="btn-rm" onclick="removeItem('+item.id+')">✕</button></div>'+
      bestLine+
      othersHtml+
      qty+
    '</div>';
  }).join('');
}

// ─── Cambiar cantidad ─────────────────────────────────────
function changeQty(id, delta){
  const item = lista.find(i=>i.id===id);
  if(!item) return;
  item.qty = Math.max(1, item.qty + delta);
  renderLista();
  document.getElementById('optResult').style.display='none';
}

// ─── Eliminar item ────────────────────────────────────────
function removeItem(id){
  const item = lista.find(i=>i.id===id);
  if(item){ const gk=groupKey(item.name||item.query); added.delete(gk); }
  lista = lista.filter(i=>i.id!==id);
  renderLista();
  updateOptBtn();
  document.getElementById('optResult').style.display='none';
}

// ─── Limpiar todo ─────────────────────────────────────────
function clearList(){
  lista=[];
  added.clear();
  renderLista();
  updateOptBtn();
  document.getElementById('optResult').style.display='none';
  document.getElementById('results').innerHTML='<div class="welcome"><div class="ico">🛒</div><h3>Lista limpia</h3><p>Agrega nuevos productos para comparar precios.</p></div>';
}

// ─── Botón optimizar ──────────────────────────────────────
function updateOptBtn(){
  const hasReady = lista.some(i=>!i.loading&&Object.keys(i.bestPerStore).length>0);
  document.getElementById('btnOpt').disabled = !hasReady;
}

// ─── Algoritmo de optimización ────────────────────────────
function getCombos(arr){
  const result=[];
  arr.forEach(t=>result.push([t]));
  for(let i=0;i<arr.length;i++) for(let j=i+1;j<arr.length;j++) result.push([arr[i],arr[j]]);
  if(arr.length>=3) result.push([...arr]);
  return result;
}

function optimizar(){
  const validos = lista.filter(i=>!i.loading&&Object.keys(i.bestPerStore).length>0);
  if(!validos.length) return;

  const tiendas = [...new Set(validos.flatMap(i=>Object.keys(i.bestPerStore)))];
  const combos = getCombos(tiendas);

  let bestResult=null, bestTotal=Infinity;

  combos.forEach(combo=>{
    let subtotal=0;
    const cartByStore={};
    let ok=true;

    validos.forEach(item=>{
      const opts = combo
        .filter(s=>item.bestPerStore[s]?.price)
        .sort((a,b)=>item.bestPerStore[a].price-item.bestPerStore[b].price);
      if(!opts.length){ ok=false; return; }
      const s=opts[0];
      const unit=item.bestPerStore[s].price;
      const line=unit*item.qty;
      subtotal+=line;
      if(!cartByStore[s]) cartByStore[s]={items:[],subtotal:0,shippingCost:0};
      cartByStore[s].items.push({query:item.query,product:item.bestPerStore[s],qty:item.qty});
      cartByStore[s].subtotal+=line;
    });
    if(!ok) return;

    let shipping=0;
    if(modoCompra==='despacho'){
      Object.entries(cartByStore).forEach(([store,cart])=>{
        const cfg=SHIPPING_CFG[store]||{min:25000,cost:2990};
        if(cart.subtotal<cfg.min){ cart.shippingCost=cfg.cost; cart.needsMin=cfg.min; shipping+=cfg.cost; }
        else cart.shippingCost=0;
      });
    }

    const total=subtotal+shipping;
    if(total<bestTotal){ bestTotal=total; bestResult={carts:cartByStore,subtotal,shipping,total}; }
  });

  if(!bestResult) return;

  // Peor caso: todo en la tienda más cara (+ 1 envío si despacho)
  let worstSingle=0;
  validos.forEach(item=>{
    const prices=Object.values(item.bestPerStore).filter(p=>p.price).map(p=>p.price);
    if(prices.length) worstSingle+=Math.max(...prices)*item.qty;
  });
  if(modoCompra==='despacho') worstSingle+=2990;

  renderOptimizado(bestResult, worstSingle-bestResult.total);
}

// ─── Render resultado optimizado ─────────────────────────
function renderOptimizado(result, savings){
  const modoLabel={despacho:'🚚 Despacho',retiro:'🏪 Retiro en tienda',presencial:'🚶 Presencial'};

  const blocks = Object.entries(result.carts).map(([store,cart])=>{
    const rows = cart.items.map(i=>{
      const label=esc(i.query)+(i.qty>1?' <span style="color:#475569">x'+i.qty+'</span>':'');
      const tot=i.qty>1?fp(i.product.price*i.qty)+' <span style="color:#475569;font-size:.65rem">('+fp(i.product.price)+' c/u)</span>':fp(i.product.price);
      return '<div class="cart-row"><span>'+label+'</span><span>'+tot+'</span></div>';
    }).join('');

    const shipRow = modoCompra==='despacho'
      ? cart.shippingCost>0
        ? '<div class="cart-row" style="color:#f87171"><span>Despacho (mínimo '+fp(cart.needsMin)+')</span><span>+'+fp(cart.shippingCost)+'</span></div>'
        : '<div class="cart-row" style="color:#22c55e"><span>Despacho gratis ✓</span><span>$0</span></div>'
      : '';

    const storeTotal=cart.subtotal+(cart.shippingCost||0);
    return '<div class="cart-block">'+
      '<div class="cart-block-hdr"><span>'+(STORE_ICON[store]||'🏪')+' '+esc(store)+'</span>'+
      '<span style="color:#64748b;font-weight:400;font-size:.7rem">'+cart.items.length+' producto'+(cart.items.length!==1?'s':'')+'</span></div>'+
      '<div class="cart-block-items">'+rows+shipRow+'</div>'+
      '<div class="cart-subtotal"><span>Total</span><span>'+fp(storeTotal)+'</span></div>'+
    '</div>';
  }).join('');

  const savingsHtml = savings>0
    ? '<div class="savings-box"><div class="savings-amt">'+fp(savings)+'</div><div class="savings-lbl">de ahorro'+(modoCompra==='despacho'?' (incluye despacho)':'')+' vs comprar todo en la tienda más cara</div></div>'
    : '<div style="color:#64748b;font-size:.78rem;text-align:center">Una sola tienda ya es lo óptimo</div>';

  const el=document.getElementById('optResult');
  el.style.display='block';
  el.innerHTML='<div class="opt-title">⚡ Carrito Optimizado — '+modoLabel[modoCompra]+'</div>'+blocks+savingsHtml;
  el.scrollIntoView({behavior:'smooth',block:'nearest'});
}

// ─── Status API ───────────────────────────────────────────
async function loadStatus(){
  const r = await fetch('/api/status');
  const d = await r.json();
  document.getElementById('status').innerHTML = d.apis.map(a=>
    '<span class="badge '+a.status+'">'+a.name+'</span>'
  ).join('');
}

// ─── Enter para agregar ───────────────────────────────────
document.getElementById('q').addEventListener('keydown',e=>{
  if(e.key==='Enter') buscar();
});

loadStatus();
</script>
</body>
</html>`);
});

// ─── Start ─────────────────────────────────────────────────
const PORT = 3000;
app.listen(PORT, () => {
  console.log('');
  console.log('  🛒 SmartCart Dashboard corriendo!');
  console.log('');
  console.log('  👉 Abre en tu navegador: http://localhost:3000');
  console.log('');
  console.log('  Ctrl+C para detener');
  console.log('');
});
