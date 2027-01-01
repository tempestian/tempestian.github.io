// ============================================================================
// TEMPESTIAN — YAZILAR & İNCELEMELER (PHP + MySQL Blog İstemcisi)
// ============================================================================
(() => {
  const root = (document.body && document.body.dataset && document.body.dataset.root) || '../';
  const apiBase = root + 'api/';
  const mount = document.getElementById('blogMount');
  const catBar = document.getElementById('blogCategories');
  const hero = document.getElementById('blogHero');

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmtDate = d => {
    if (!d) return '';
    try { return new Date(String(d).replace(' ', 'T')).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch { return String(d); }
  };

  // XSS-güvenli hafif Markdown dönüştürücü
  function renderMarkdown(md) {
    let text = esc(md || '').replace(/\r\n/g, '\n');
    text = text.replace(/```([\s\S]*?)```/g, (_, code) => `<pre><code>${code.trim()}</code></pre>`);
    const lines = text.split('\n');
    const out = [];
    let inList = false;
    for (const line of lines) {
      const t = line.trim();
      if (/^[-*]\s+/.test(t)) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push(`<li>${inlineMd(t.replace(/^[-*]\s+/, ''))}</li>`);
        continue;
      }
      if (inList) { out.push('</ul>'); inList = false; }
      if (t === '') continue;
      if (t.startsWith('### ')) out.push(`<h3>${inlineMd(t.slice(4))}</h3>`);
      else if (t.startsWith('## ')) out.push(`<h2>${inlineMd(t.slice(3))}</h2>`);
      else if (t.startsWith('# ')) out.push(`<h2>${inlineMd(t.slice(2))}</h2>`);
      else if (t.startsWith('&gt; ')) out.push(`<blockquote>${inlineMd(t.slice(5))}</blockquote>`);
      else out.push(`<p>${inlineMd(t)}</p>`);
    }
    if (inList) out.push('</ul>');
    return out.join('\n');
  }

  function inlineMd(s) {
    return s
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  }

  function getSlugFromUrl() {
    const params = new URLSearchParams(location.search);
    if (params.get('slug')) return params.get('slug');
    const m = location.pathname.match(/\/yazilar\/([a-z0-9-]+)\/?$/i);
    return m ? m[1] : '';
  }

  async function loadReactions(container, targetType, targetId) {
    const emojis = ['❤️', '🔥', '⭐', '👏'];
    try {
      const res = await fetch(`${apiBase}reactions?type=${encodeURIComponent(targetType)}&id=${encodeURIComponent(targetId)}`, { cache: 'no-store' });
      const data = await res.json();
      const counts = (data && data.counts) || {};
      const mine = new Set((data && data.mine) || []);

      const draw = () => {
        container.innerHTML = emojis.map(em => `
          <button type="button" class="dyn-react-btn${mine.has(em) ? ' active' : ''}" data-emoji="${em}">
            <span>${em}</span><span>${counts[em] || 0}</span>
          </button>
        `).join('');
        container.querySelectorAll('button').forEach(btn => {
          btn.onclick = async () => {
            const em = btn.dataset.emoji;
            const r = await fetch(apiBase + 'reactions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ target_type: targetType, target_id: targetId, emoji: em })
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

  async function loadComments(container, targetType, targetId) {
    container.innerHTML = `
      <div class="dyn-panel">
        <h2 style="margin:0 0 0.85rem;font-family:var(--font-display);">Yorumlar</h2>
        <form class="dyn-form" id="postCommentForm">
          <input type="text" name="website_hp" class="dyn-hp" tabindex="-1" autocomplete="off">
          <div class="dyn-form-row">
            <input type="text" id="pcName" class="dyn-input" placeholder="Adın veya takma adın" maxlength="60" required>
            <input type="url" id="pcUrl" class="dyn-input" placeholder="Web siten (opsiyonel, https://...)" maxlength="200">
          </div>
          <textarea id="pcBody" class="dyn-textarea" placeholder="Düşünceni paylaş…" maxlength="1200" required></textarea>
          <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
            <button type="submit" class="dyn-btn" id="pcSubmit">Yorumu Gönder</button>
            <span id="pcStatus" class="dyn-status" hidden></span>
          </div>
        </form>
        <div class="dyn-comment-list" id="pcList"><p class="note">Yorumlar yükleniyor…</p></div>
      </div>
    `;

    const listEl = container.querySelector('#pcList');
    const fetchList = async () => {
      const r = await fetch(`${apiBase}comments?type=${encodeURIComponent(targetType)}&id=${encodeURIComponent(targetId)}`, { cache: 'no-store' });
      const j = await r.json();
      const rows = (j && j.comments) || [];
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
      `).join('') : '<p style="color:var(--ink3);margin:0;">Henüz yorum yok. İlk yorumu sen yaz!</p>';
    };

    await fetchList().catch(() => { listEl.innerHTML = ''; });

    container.querySelector('#postCommentForm').onsubmit = async e => {
      e.preventDefault();
      const btn = container.querySelector('#pcSubmit');
      const st = container.querySelector('#pcStatus');
      st.hidden = true;
      btn.disabled = true;
      try {
        const res = await fetch(apiBase + 'comments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            target_type: targetType,
            target_id: targetId,
            author_name: container.querySelector('#pcName').value.trim(),
            author_url: container.querySelector('#pcUrl').value.trim(),
            content: container.querySelector('#pcBody').value.trim(),
            website_hp: container.querySelector('[name="website_hp"]').value
          })
        });
        const j = await res.json();
        if (!res.ok || !j.ok) throw new Error(j.error || 'Gönderilemedi.');
        container.querySelector('#pcBody').value = '';
        st.hidden = false;
        st.className = 'dyn-status ok';
        st.textContent = j.status === 'pending' ? 'Yorumun onay için gönderildi!' : 'Yorumun eklendi!';
        await fetchList();
      } catch (err) {
        st.hidden = false;
        st.className = 'dyn-status err';
        st.textContent = err.message;
      } finally {
        btn.disabled = false;
      }
    };
  }

  async function renderSingle(slug) {
    if (hero) hero.hidden = true;
    if (catBar) catBar.hidden = true;
    try {
      const res = await fetch(`${apiBase}posts/${encodeURIComponent(slug)}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.post) {
        mount.innerHTML = `<div class="dyn-panel"><h2>Yazı bulunamadı</h2><p>Aradığınız yazı silinmiş veya henüz yayınlanmamış olabilir.</p><a class="dyn-btn" href="${root}yazilar/">← Tüm Yazılar</a></div>`;
        return;
      }
      const p = data.post;
      document.title = `${p.title} · Tempestian`;
      mount.innerHTML = `
        <div style="margin-bottom:1rem;"><a class="dyn-btn subtle" href="${root}yazilar/">← Tüm Yazılar</a></div>
        <article class="dyn-article">
          ${p.cover_image ? `<img class="dyn-article-cover" src="${esc(p.cover_image)}" alt="${esc(p.title)}">` : ''}
          <div class="dyn-meta">
            <span class="dyn-tag">${esc(p.category)}</span>
            <span>${fmtDate(p.published_at || p.created_at)}</span>
            <span>· 👁️ ${p.views || 1} okuma</span>
          </div>
          <h1>${esc(p.title)}</h1>
          <div class="dyn-prose">${renderMarkdown(p.content_md)}</div>
          <div class="dyn-reactions" id="postReactions"></div>
        </article>
        <div id="postComments"></div>
      `;
      loadReactions(document.getElementById('postReactions'), 'post', p.slug);
      loadComments(document.getElementById('postComments'), 'post', p.slug);
    } catch (err) {
      mount.innerHTML = `<div class="dyn-panel"><p>Yazı yüklenemedi.</p></div>`;
    }
  }

  async function renderList() {
    try {
      const res = await fetch(apiBase + 'posts', { cache: 'no-store' });
      const data = await res.json();
      const posts = (data && data.posts) || [];
      if (!posts.length) {
        mount.innerHTML = '<div class="dyn-panel"><p style="margin:0;color:var(--ink2);">Henüz yayınlanmış yazı yok. Yönetim panelindeki <b>Dinamik Stüdyo</b> üzerinden ilk yazını paylaşabilirsin.</p></div>';
        return;
      }
      const cats = ['Tümü', ...new Set(posts.map(p => p.category || 'Genel'))];
      let activeCat = 'Tümü';

      const draw = () => {
        if (cats.length > 2) {
          catBar.hidden = false;
          catBar.innerHTML = cats.map(c => `<button type="button" class="dyn-chip${c === activeCat ? ' active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
          catBar.querySelectorAll('button').forEach(b => {
            b.onclick = () => { activeCat = b.dataset.cat; draw(); };
          });
        }
        const filtered = activeCat === 'Tümü' ? posts : posts.filter(p => (p.category || 'Genel') === activeCat);
        mount.innerHTML = `<div class="dyn-grid">${filtered.map(p => `
          <a class="dyn-card" href="${root}yazilar/${encodeURIComponent(p.slug)}">
            ${p.cover_image ? `<img class="dyn-card-cover" src="${esc(p.cover_image)}" alt="${esc(p.title)}" loading="lazy">` : ''}
            <div class="dyn-card-body">
              <div class="dyn-meta">
                <span class="dyn-tag">${esc(p.category || 'Genel')}</span>
                <span>${fmtDate(p.published_at || p.created_at)}</span>
                <span>· 👁️ ${p.views || 0}</span>
              </div>
              <h2 class="dyn-card-title">${esc(p.title)}</h2>
              <p class="dyn-card-excerpt">${esc(p.excerpt || '')}</p>
            </div>
          </a>
        `).join('')}</div>`;
      };
      draw();
    } catch (e) {
      mount.innerHTML = '<div class="dyn-panel"><p style="margin:0;">Yazılar dinamik sunucu aktif olduğunda burada görünecektir.</p></div>';
    }
  }

  const slug = getSlugFromUrl();
  if (slug) renderSingle(slug);
  else renderList();
})();
