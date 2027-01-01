// ============================================================================
// TEMPESTIAN ADMIN — DİNAMİK STÜDYO (Blog, Yorum Moderasyonu, Analitik, Sync)
// ============================================================================
(() => {
  const esc = s => window.AdminSecurity ? window.AdminSecurity.escapeHtml(s) : String(s || '');
  const api = (path, opts = {}) => {
    const base = (window.AdminSecurity && window.AdminSecurity.API_BASE) || '../api/';
    const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    if (window.AdminSecurity && window.AdminSecurity.getCsrfToken()) {
      headers['X-CSRF-Token'] = window.AdminSecurity.getCsrfToken();
    }
    return fetch(base + path, Object.assign({ credentials: 'same-origin' }, opts, { headers }))
      .then(async r => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.ok === false) throw new Error(j.error || `Hata (${r.status})`);
        return j;
      });
  };

  let modal = null;
  let activeTab = 'posts';
  let editingPostId = null;

  function ensureModal() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'dynamicStudioModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(7,7,11,0.78);backdrop-filter:blur(6px);display:none;place-items:center;padding:1rem;';
    modal.innerHTML = `
      <div style="width:min(960px,100%);max-height:90vh;overflow:auto;background:var(--surface,#1b1a27);color:var(--ink,#f5f6fa);border:2px solid var(--line,#07070b);border-radius:16px;box-shadow:5px 5px 0 var(--line,#07070b);padding:1.25rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:1rem;flex-wrap:wrap;">
          <div>
            <strong style="font-size:1.15rem;">⚡ Dinamik Stüdyo (PHP + MySQL)</strong>
            <div style="font-size:0.82rem;color:var(--ink2,#b4bad0);">Yazılar, yorum moderasyonu, canlı istatistikler ve sunucu senkronu</div>
          </div>
          <button type="button" id="dsCloseBtn" class="btn-subtle" style="padding:0.4rem 0.8rem;">Kapat ✕</button>
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:1rem;" id="dsTabs">
          <button type="button" class="btn-primary" data-tab="posts">📝 Yazılar</button>
          <button type="button" class="btn-subtle" data-tab="comments">💬 Yorumlar &amp; Defter</button>
          <button type="button" class="btn-subtle" data-tab="analytics">📊 Analitik &amp; Sistem</button>
        </div>
        <div id="dsNotice" hidden style="margin-bottom:0.85rem;padding:0.65rem 0.9rem;border-radius:10px;border:1px solid var(--accent,#58b9ff);font-size:0.88rem;"></div>
        <div id="dsBody">Yükleniyor...</div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector('#dsCloseBtn').onclick = () => { modal.style.display = 'none'; };
    modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };
    modal.querySelectorAll('#dsTabs button').forEach(btn => {
      btn.onclick = () => {
        activeTab = btn.dataset.tab;
        modal.querySelectorAll('#dsTabs button').forEach(b => {
          b.className = b.dataset.tab === activeTab ? 'btn-primary' : 'btn-subtle';
        });
        renderTab();
      };
    });
    return modal;
  }

  function showNotice(msg, isErr = false) {
    const n = modal && modal.querySelector('#dsNotice');
    if (!n) return;
    if (!msg) { n.hidden = true; return; }
    n.hidden = false;
    n.style.borderColor = isErr ? '#fb7185' : '#34d399';
    n.style.color = isErr ? '#fda4af' : '#6ee7b7';
    n.textContent = msg;
  }

  async function renderTab() {
    showNotice('');
    const body = modal.querySelector('#dsBody');
    body.innerHTML = '<p style="opacity:.7">Yükleniyor...</p>';
    try {
      if (activeTab === 'posts') await renderPostsTab(body);
      else if (activeTab === 'comments') await renderCommentsTab(body);
      else await renderAnalyticsTab(body);
    } catch (err) {
      showNotice(err.message, true);
      body.innerHTML = '';
    }
  }

  async function renderPostsTab(body) {
    const data = await api('admin/posts');
    const posts = data.posts || [];
    body.innerHTML = `
      <form id="dsPostForm" style="display:grid;gap:0.75rem;margin-bottom:1.5rem;padding:1rem;background:var(--bg-elev,#14131d);border:2px solid var(--line,#07070b);border-radius:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong id="dsPostFormTitle">${editingPostId ? 'Yazıyı Düzenle' : 'Yeni Yazı Oluştur'}</strong>
          ${editingPostId ? '<button type="button" id="dsCancelEditBtn" class="btn-subtle" style="padding:0.3rem 0.65rem;font-size:0.8rem;">Yeni Yazıya Geç</button>' : ''}
        </div>
        <div class="field-row">
          <label class="field"><span>Başlık</span><input id="dsPostTitle" class="inp" required></label>
          <label class="field"><span>Kategori</span><input id="dsPostCat" class="inp" value="İnceleme"></label>
        </div>
        <div class="field-row">
          <label class="field"><span>Slug (opsiyonel)</span><input id="dsPostSlug" class="inp" placeholder="otomatik-uretilir"></label>
          <label class="field"><span>Kapak Görseli URL</span><input id="dsPostCover" class="inp" placeholder="https://..."></label>
        </div>
        <div class="field-row">
          <label class="field"><span>Etiketler (virgülle)</span><input id="dsPostTags" class="inp" placeholder="anime, linux, rehber"></label>
          <label class="field"><span>Durum</span>
            <select id="dsPostStatus" class="inp">
              <option value="published">Yayında</option>
              <option value="draft">Taslak</option>
            </select>
          </label>
        </div>
        <label class="field"><span>Kısa Özet</span><input id="dsPostExcerpt" class="inp" placeholder="Boş bırakılırsa içerikten otomatik üretilir"></label>
        <label class="field"><span>İçerik (Markdown destekler)</span><textarea id="dsPostContent" class="inp" rows="7" required placeholder="## Alt başlık\n\nMetin..."></textarea></label>
        <div><button type="submit" class="btn-primary">${editingPostId ? 'Değişiklikleri Kaydet' : 'Yazıyı Yayınla'}</button></div>
      </form>
      <div style="display:grid;gap:0.65rem;">
        ${posts.length ? posts.map(p => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;padding:0.85rem 1rem;background:var(--bg-elev,#14131d);border:2px solid var(--line,#07070b);border-radius:10px;">
            <div>
              <strong>${esc(p.title)}</strong>
              <span style="margin-left:0.5rem;font-size:0.78rem;opacity:0.75;">[${esc(p.status)} · ${esc(p.category)} · ${p.views || 0} okuma]</span>
              <div style="font-size:0.8rem;opacity:0.7;">/yazilar/${esc(p.slug)}</div>
            </div>
            <div style="display:flex;gap:0.45rem;">
              <button type="button" class="btn-subtle ds-edit-post" data-id="${p.id}" style="padding:0.35rem 0.7rem;font-size:0.8rem;">Düzenle</button>
              <button type="button" class="btn-subtle ds-del-post" data-id="${p.id}" style="padding:0.35rem 0.7rem;font-size:0.8rem;color:#fb7185;">Sil</button>
            </div>
          </div>
        `).join('') : '<p style="opacity:.7">Henüz yazı yok.</p>'}
      </div>
    `;

    const cancelBtn = body.querySelector('#dsCancelEditBtn');
    if (cancelBtn) cancelBtn.onclick = () => { editingPostId = null; renderTab(); };

    body.querySelectorAll('.ds-edit-post').forEach(btn => {
      btn.onclick = () => {
        const p = posts.find(x => String(x.id) === btn.dataset.id);
        if (!p) return;
        editingPostId = p.id;
        renderPostsTab(body).then(() => {
          body.querySelector('#dsPostTitle').value = p.title || '';
          body.querySelector('#dsPostCat').value = p.category || 'Genel';
          body.querySelector('#dsPostSlug').value = p.slug || '';
          body.querySelector('#dsPostCover').value = p.cover_image || '';
          body.querySelector('#dsPostTags').value = (p.tags || []).join(', ');
          body.querySelector('#dsPostStatus').value = p.status || 'published';
          body.querySelector('#dsPostExcerpt').value = p.excerpt || '';
          body.querySelector('#dsPostContent').value = p.content_md || '';
        });
      };
    });

    body.querySelectorAll('.ds-del-post').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('Bu yazıyı silmek istediğinize emin misiniz?')) return;
        await api('admin/posts/' + btn.dataset.id, { method: 'DELETE' });
        if (String(editingPostId) === btn.dataset.id) editingPostId = null;
        showNotice('Yazı silindi.');
        renderTab();
      };
    });

    body.querySelector('#dsPostForm').onsubmit = async e => {
      e.preventDefault();
      const payload = {
        title: body.querySelector('#dsPostTitle').value.trim(),
        category: body.querySelector('#dsPostCat').value.trim() || 'Genel',
        slug: body.querySelector('#dsPostSlug').value.trim(),
        cover_image: body.querySelector('#dsPostCover').value.trim(),
        tags: body.querySelector('#dsPostTags').value.split(',').map(s => s.trim()).filter(Boolean),
        status: body.querySelector('#dsPostStatus').value,
        excerpt: body.querySelector('#dsPostExcerpt').value.trim(),
        content_md: body.querySelector('#dsPostContent').value.trim()
      };
      if (editingPostId) {
        await api('admin/posts/' + editingPostId, { method: 'PUT', body: JSON.stringify(payload) });
        editingPostId = null;
        showNotice('Yazı güncellendi.');
      } else {
        await api('admin/posts', { method: 'POST', body: JSON.stringify(payload) });
        showNotice('Yeni yazı kaydedildi.');
      }
      renderTab();
    };
  }

  async function renderCommentsTab(body) {
    const data = await api('admin/comments');
    const comments = data.comments || [];
    body.innerHTML = comments.length ? `<div style="display:grid;gap:0.65rem;">${comments.map(c => `
      <div style="padding:0.85rem 1rem;background:var(--bg-elev,#14131d);border:2px solid var(--line,#07070b);border-radius:10px;">
        <div style="display:flex;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.35rem;">
          <span><strong>${esc(c.author_name)}</strong> <small style="opacity:.7">(${esc(c.target_type)}/${esc(c.target_id)} · ${esc(c.status)} · ${esc(c.created_at)})</small></span>
          <div style="display:flex;gap:0.4rem;">
            ${c.status !== 'approved' ? `<button type="button" class="btn-subtle ds-approve" data-id="${c.id}" style="padding:0.25rem 0.6rem;font-size:0.78rem;">Onayla</button>` : ''}
            <button type="button" class="btn-subtle ds-del-comment" data-id="${c.id}" style="padding:0.25rem 0.6rem;font-size:0.78rem;color:#fb7185;">Sil</button>
          </div>
        </div>
        <div style="white-space:pre-wrap;font-size:0.9rem;opacity:.9;">${esc(c.content)}</div>
      </div>
    `).join('')}</div>` : '<p style="opacity:.7">Henüz yorum veya defter mesajı yok.</p>';

    body.querySelectorAll('.ds-approve').forEach(b => {
      b.onclick = async () => {
        await api('admin/comments/' + b.dataset.id, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) });
        showNotice('Yorum onaylandı.');
        renderTab();
      };
    });
    body.querySelectorAll('.ds-del-comment').forEach(b => {
      b.onclick = async () => {
        if (!confirm('Bu yorumu silmek istiyor musunuz?')) return;
        await api('admin/comments/' + b.dataset.id, { method: 'DELETE' });
        showNotice('Yorum silindi.');
        renderTab();
      };
    });
  }

  async function renderAnalyticsTab(body) {
    const [health, stats] = await Promise.all([api('health'), api('analytics/summary')]);
    const top = stats.topPages || [];
    body.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.75rem;margin-bottom:1.25rem;">
        <div style="padding:1rem;background:var(--bg-elev,#14131d);border:2px solid var(--line,#07070b);border-radius:12px;">
          <div style="font-size:0.8rem;opacity:.7;">Toplam Görüntülenme</div>
          <strong style="font-size:1.5rem;">${stats.totalViews || 0}</strong>
        </div>
        <div style="padding:1rem;background:var(--bg-elev,#14131d);border:2px solid var(--line,#07070b);border-radius:12px;">
          <div style="font-size:0.8rem;opacity:.7;">Bugün</div>
          <strong style="font-size:1.5rem;">${stats.todayViews || 0}</strong>
        </div>
        <div style="padding:1rem;background:var(--bg-elev,#14131d);border:2px solid var(--line,#07070b);border-radius:12px;">
          <div style="font-size:0.8rem;opacity:.7;">Son 7 Gün</div>
          <strong style="font-size:1.5rem;">${stats.last7DaysViews || 0}</strong>
        </div>
        <div style="padding:1rem;background:var(--bg-elev,#14131d);border:2px solid var(--line,#07070b);border-radius:12px;">
          <div style="font-size:0.8rem;opacity:.7;">PHP / MySQL</div>
          <strong style="font-size:1.1rem;">${esc(health.php || '?')} · ${health.db ? 'OK' : 'Yok'}</strong>
        </div>
      </div>
      <div style="margin-bottom:1.25rem;display:flex;gap:0.65rem;flex-wrap:wrap;">
        <button type="button" id="dsSyncSteamBtn" class="btn-primary">🎮 Steam Durumunu Şimdi Senkronize Et</button>
      </div>
      <strong style="display:block;margin-bottom:0.5rem;">En Çok Ziyaret Edilen Sayfalar</strong>
      <div style="display:grid;gap:0.4rem;">
        ${top.length ? top.map(r => `<div style="display:flex;justify-content:space-between;padding:0.5rem 0.75rem;background:var(--bg-elev,#14131d);border-radius:8px;font-size:0.88rem;"><span>${esc(r.path)}</span><strong>${r.views}</strong></div>`).join('') : '<p style="opacity:.7">Henüz sayfa verisi yok.</p>'}
      </div>
    `;
    body.querySelector('#dsSyncSteamBtn').onclick = async e => {
      const b = e.currentTarget;
      b.disabled = true;
      b.textContent = 'Senkronize ediliyor...';
      try {
        await api('admin/sync/steam', { method: 'POST' });
        showNotice('Steam durumu sunucudan canlı güncellendi!');
      } catch (err) {
        showNotice(err.message, true);
      } finally {
        b.disabled = false;
        b.textContent = '🎮 Steam Durumunu Şimdi Senkronize Et';
      }
    };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('dynamicStudioBtn');
    if (btn) {
      btn.onclick = () => {
        ensureModal().style.display = 'grid';
        renderTab();
      };
    }
  });
})();
