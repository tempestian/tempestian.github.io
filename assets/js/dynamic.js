// ============================================================================
// TEMPESTIAN — EVRENSEL DİNAMİK YARDIMCI (Analitik + Canlı Rozet)
// Statik ortamda (GitHub Pages vb.) sessizce devre dışı kalır.
// ============================================================================
(() => {
  const root = (document.body && document.body.dataset && document.body.dataset.root) || '';
  const apiBase = root + 'api/';

  // 1. Gizlilik dostu sayfa görüntülenme kaydı
  try {
    const path = location.pathname || '/';
    if (!path.startsWith('/admin')) {
      fetch(apiBase + 'analytics/hit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path }),
        keepalive: true
      }).catch(() => {});
    }
  } catch (e) {}

  // 2. Footer canlı görüntülenme rozeti
  fetch(apiBase + 'analytics/summary', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null))
    .then(data => {
      if (!data || !data.ok || !data.totalViews) return;
      const brand = document.querySelector('.footer-brand');
      if (!brand || document.getElementById('liveViewsPill')) return;
      const pill = document.createElement('span');
      pill.id = 'liveViewsPill';
      pill.className = 'live-views-pill';
      pill.title = `Bugün: ${data.todayViews || 0} · Son 7 gün: ${data.last7DaysViews || 0}`;
      pill.textContent = `👁️ ${Number(data.totalViews).toLocaleString('tr-TR')}`;
      brand.appendChild(pill);
    })
    .catch(() => {});
})();
