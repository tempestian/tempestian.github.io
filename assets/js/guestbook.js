// ============================================================================
// TEMPESTIAN — ZİYARETÇİ DEFTERİ (PHP + MySQL)
// ============================================================================
(() => {
  const root = (document.body && document.body.dataset && document.body.dataset.root) || '../';
  const apiBase = root + 'api/';
  const listEl = document.getElementById('gbList');
  const form = document.getElementById('gbForm');
  const statusEl = document.getElementById('gbStatus');
  const submitBtn = document.getElementById('gbSubmit');
  const reactEl = document.getElementById('gbReactions');

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmtDate = d => {
    if (!d) return '';
    try { return new Date(String(d).replace(' ', 'T')).toLocaleString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
    catch { return String(d); }
  };

  async function loadMessages() {
    try {
      const res = await fetch(`${apiBase}comments?type=guestbook&id=main`, { cache: 'no-store' });
      const data = await res.json();
      const rows = (data && data.comments) || [];
      listEl.innerHTML = rows.length ? rows.map(c => `
        <article class="dyn-comment">
          <div class="dyn-comment-head">
            ${c.author_url
              ? `<a class="dyn-comment-author" href="${esc(c.author_url)}" target="_blank" rel="noopener noreferrer">${esc(c.author_name)}</a>`
              : `<span class="dyn-comment-author">${esc(c.author_name)}</span>`}
            <span class="dyn-comment-date">${fmtDate(c.created_at)}</span>
          </div>
          <p class="dyn-comment-body">${esc(c.content)}</p>
        </article>
      `).join('') : '<p style="color:var(--ink3);margin:0;">Henüz kimse yazmamış. İlk imzayı sen at!</p>';
    } catch (e) {
      listEl.innerHTML = '<p style="color:var(--ink3);margin:0;">Ziyaretçi defteri sunucu aktif olduğunda yüklenecektir.</p>';
    }
  }

  async function loadReactions() {
    if (!reactEl) return;
    const emojis = ['❤️', '🔥', '⭐', '👏'];
    try {
      const res = await fetch(`${apiBase}reactions?type=guestbook&id=main`, { cache: 'no-store' });
      const data = await res.json();
      const counts = (data && data.counts) || {};
      const mine = new Set((data && data.mine) || []);
      const draw = () => {
        reactEl.innerHTML = emojis.map(em => `
          <button type="button" class="dyn-react-btn${mine.has(em) ? ' active' : ''}" data-emoji="${em}">
            <span>${em}</span><span>${counts[em] || 0}</span>
          </button>
        `).join('');
        reactEl.querySelectorAll('button').forEach(btn => {
          btn.onclick = async () => {
            const em = btn.dataset.emoji;
            const r = await fetch(apiBase + 'reactions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ target_type: 'guestbook', target_id: 'main', emoji: em })
            });
            const j = await r.json();
            if (j && j.ok) {
              Object.keys(counts).forEach(k => delete counts[k]);
              Object.assign(counts, j.counts || {});
              if (j.active) mine.add(em); else mine.delete(em);
              draw();
            }
          };
        });
      };
      draw();
    } catch (e) {}
  }

  if (form) {
    form.onsubmit = async e => {
      e.preventDefault();
      statusEl.hidden = true;
      submitBtn.disabled = true;
      try {
        const res = await fetch(apiBase + 'comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            target_type: 'guestbook',
            target_id: 'main',
            author_name: document.getElementById('gbName').value.trim(),
            author_url: document.getElementById('gbUrl').value.trim(),
            content: document.getElementById('gbContent').value.trim(),
            website_hp: form.querySelector('[name="website_hp"]').value
          })
        });
        const j = await res.json();
        if (!res.ok || !j.ok) throw new Error(j.error || 'Mesaj gönderilemedi.');
        document.getElementById('gbContent').value = '';
        statusEl.hidden = false;
        statusEl.className = 'dyn-status ok';
        statusEl.textContent = j.status === 'pending' ? 'Mesajın onay için kaydedildi!' : 'Mesajın deftere eklendi!';
        await loadMessages();
      } catch (err) {
        statusEl.hidden = false;
        statusEl.className = 'dyn-status err';
        statusEl.textContent = err.message;
      } finally {
        submitBtn.disabled = false;
      }
    };
  }

  loadMessages();
  loadReactions();
})();
