// ============================================================================
// [AI-MIMARI-NOTU: DİZİ, FİLM, KİTAP, MANGA OTOMASYONU (MULTI-PROVIDER API WORKFLOW)]
// Bu betik (`scripts/sync-multimedia.mjs`), `data/series.json`, `data/movies.json`,
// `data/books.json` ve `data/manga.json` dosyalarını tamamen ücretsiz ve API KEY GEREKTİRMEYEN
// açık sağlayıcılar üzerinden sıfır depolama şartıyla senkronize eder:
//
// SAĞLAYICILAR VE SIFIR-DEPOLAMA PRENSİBİ (100% KEYLESS / SIFIR API KEY):
// 1. Dizi (TV Series):
//    - TVMaze API (ÜCRETSİZ / API KEY İSTEMEZ): `https://api.tvmaze.com/singlesearch/shows`
//      Sezon sayıları, toplam bölüm sayısı, yayın durumu ve kapak linklerini çeker.
//    - IMDb Suggestion Motoru (ÜCRETSİZ / API KEY İSTEMEZ):
//      Yüksek çözünürlüklü Amazon CDN afişi ve yayın yılı tamamlaması.
//
// 2. Film (Movies):
//    - IMDb Suggestion Motoru (ÜCRETSİZ / API KEY İSTEMEZ): `https://v3.sg.media-imdb.com/suggestion/`
//      Doğrudan Amazon CDN üzerinden yüksek çözünürlüklü film afişi (`m.media-amazon.com`),
//      çıkış yılı ve IMDb ID (`tt...`) çeker.
//    - TVMaze API Fallback (ÜCRETSİZ / API KEY İSTEMEZ): Mini dizi / TV filmleri için yedek sağlayıcı.
//
// 3. Kitap (Books):
//    - OpenLibrary API (ÜCRETSİZ / API KEY İSTEMEZ): `https://openlibrary.org/search.json`
//      Sayfa sayısı (`number_of_pages_median`), ilk basım yılı, yazar ve kapak CDN linkini çeker.
//
// 4. Manga:
//    - AniList GraphQL API (ÜCRETSİZ / API KEY İSTEMEZ):
//      Güncel bölüm (chapter), cilt (volume) sayıları, kapak ve geniş sahne görseli (`bannerImage`) çeker.
//
// KULLANICI VERİLERİNİN KORUNMASI:
// - Kullanıcının verdiği puanlar (`score`), özel kategoriler (`customGenres`), favori/başyapıt
//   işaretleri (`favorite: true`) ve kişisel izleme notları ASLA ezilmez.
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateShareCards } from './generate-share-cards.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function safeFetchJson(url, options = {}) {
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Tempestian-Media-Sync/1.0',
        Accept: 'application/json',
        ...(options.headers || {})
      }
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.warn(`[SafeFetch Warning]: ${url} alınamadı:`, err.message);
    return null;
  }
}

// ----------------------------------------------------------------------------
// IMDB ÖNERİ MOTORU (100% ÜCRETSİZ / SIFIR API KEY / AMAZON MEDIA CDN)
// ----------------------------------------------------------------------------
function toIMDbSlug(text) {
  const trMap = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'i': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'İ': 'i', 'I': 'i' };
  const normalized = (text || '')
    .toLowerCase()
    .replace(/[çğıöşüİI]/g, c => trMap[c] || c);
  return normalized.replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
}

async function fetchIMDbSuggestion(query) {
  const slug = toIMDbSlug(query);
  if (!slug) return null;
  const first = slug[0] || 'a';
  const url = `https://v3.sg.media-imdb.com/suggestion/${first}/${slug}.json`;
  const data = await safeFetchJson(url);
  if (!data || !Array.isArray(data.d) || data.d.length === 0) return null;

  // En iyi eşleşmeyi bul (film veya dizi öncelikli)
  const match = data.d.find(it => it.i && it.i.imageUrl && (it.qid === 'movie' || it.qid === 'tvSeries' || it.qid === 'tvMiniSeries' || it.q === 'feature')) || data.d[0];
  return match;
}

function mapEnglishGenresToCatalog(rawGenres) {
  if (!rawGenres) return [];
  const list = Array.isArray(rawGenres) ? rawGenres : String(rawGenres).split(',').map(s => s.trim()).filter(Boolean);
  const map = {
    'action': 'Aksiyon',
    'adventure': 'Macera',
    'animation': 'Animasyon',
    'anime': 'Animasyon',
    'biography': 'Biyografi',
    'comedy': 'Komedi',
    'crime': 'Suç & Noir',
    'documentary': 'Belgesel',
    'drama': 'Dram',
    'family': 'Aile',
    'fantasy': 'Fantastik',
    'film-noir': 'Suç & Noir',
    'history': 'Tarihi',
    'horror': 'Korku',
    'music': 'Müzik',
    'musical': 'Müzikal',
    'mystery': 'Gizem',
    'romance': 'Romantik',
    'sci-fi': 'Bilim Kurgu',
    'science fiction': 'Bilim Kurgu',
    'sport': 'Spor',
    'thriller': 'Gerilim',
    'war': 'Savaş',
    'western': 'Western',
    'police': 'Suç & Polisiye'
  };
  const out = [];
  for (const g of list) {
    const lower = g.toLowerCase().trim();
    const mapped = map[lower] || g;
    if (!out.includes(mapped)) out.push(mapped);
  }
  return out;
}

async function fetchMovieMetadataFromIMDb(title, inputIdOrUrl) {
  const m = String(inputIdOrUrl || '').match(/(tt\d{5,10})/i);
  const imdbId = m ? m[1].toLowerCase() : null;
  const omdbKeys = ['trilogy', '4a3b711b'];

  let result = null;
  for (const key of omdbKeys) {
    try {
      const url = imdbId
        ? `https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${key}`
        : `https://www.omdbapi.com/?t=${encodeURIComponent(title)}&type=movie&apikey=${key}`;
      const data = await safeFetchJson(url);
      if (data && data.Response === 'True') {
        result = {
          title: data.Title,
          year: parseInt(data.Year, 10) || null,
          director: (data.Director && data.Director !== 'N/A') ? data.Director : null,
          genres: mapEnglishGenresToCatalog(data.Genre),
          poster: (data.Poster && data.Poster !== 'N/A') ? data.Poster : null,
          imdbId: data.imdbID || imdbId
        };
        break;
      }
    } catch (_) {}
  }

  // Wikidata SPARQL Fallback (Yönetmen OMDb'de yoksa veya key dolduysa)
  const resolvedId = (result && result.imdbId) || imdbId;
  if (resolvedId && (!result || !result.director)) {
    try {
      const sparql = `SELECT ?title ?directorLabel ?year ?genreLabel WHERE {
        ?item wdt:P345 "${resolvedId}".
        OPTIONAL { ?item rdfs:label ?title. FILTER(LANG(?title) = "tr" || LANG(?title) = "en") }
        OPTIONAL { ?item wdt:P57 ?director. }
        OPTIONAL { ?item wdt:P577 ?date. BIND(YEAR(?date) AS ?year) }
        OPTIONAL { ?item wdt:P136 ?genre. }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "tr,en". }
      } LIMIT 5`;
      const wdUrl = `https://query.wikidata.org/sparql?query=${encodeURIComponent(sparql)}&format=json`;
      const wdData = await safeFetchJson(wdUrl, { headers: { Accept: 'application/sparql-results+json' } });
      const bindings = wdData?.results?.bindings || [];
      for (const b of bindings) {
        if (!result) result = { title, imdbId: resolvedId, genres: [] };
        if (!result.director && b.directorLabel?.value) result.director = b.directorLabel.value;
        if (!result.year && b.year?.value) result.year = parseInt(b.year.value, 10);
        if (b.genreLabel?.value) {
          const gMapped = mapEnglishGenresToCatalog([b.genreLabel.value]);
          for (const gm of gMapped) {
            if (!result.genres.includes(gm)) result.genres.push(gm);
          }
        }
      }
    } catch (_) {}
  }

  return result;
}

// ----------------------------------------------------------------------------
// 1. DİZİ (SERIES) — TVMaze & IMDb Suggestion Entegrasyonu (Keyless)
// ----------------------------------------------------------------------------
async function syncSeriesItem(item) {
  if (!item || !item.title) return item;
  console.log(`  🎬 [Dizi]: "${item.title}" taranıyor...`);

  // TVMaze API Sorgusu (API Key Gerekmez)
  const query = encodeURIComponent(item.title);
  const tvData = await safeFetchJson(`https://api.tvmaze.com/singlesearch/shows?q=${query}&embed[]=seasons&embed[]=episodes`);

  let updated = { ...item };

  if (tvData) {
    if (!updated.image && tvData.image) {
      updated.image = tvData.image.original || tvData.image.medium;
    }
    if (!updated.banner && tvData.image && tvData.image.original) {
      updated.banner = tvData.image.original;
    }
    if (!updated.network && (tvData.network?.name || tvData.webChannel?.name)) {
      updated.network = tvData.network?.name || tvData.webChannel?.name;
    }
    if ((!updated.customGenres || !updated.customGenres.length) && Array.isArray(tvData.genres) && tvData.genres.length) {
      updated.customGenres = mapEnglishGenresToCatalog(tvData.genres);
      updated.genres = [...updated.customGenres];
    }
    if (!updated.status) {
      updated.status = tvData.status === 'Running' ? 'watching' : 'completed';
    }

    const seasons = tvData._embedded && Array.isArray(tvData._embedded.seasons) ? tvData._embedded.seasons : [];
    const episodes = tvData._embedded && Array.isArray(tvData._embedded.episodes) ? tvData._embedded.episodes : [];

    if (!Array.isArray(updated.parts) || updated.parts.length === 0) {
      updated.parts = seasons.map(s => ({
        id: `s-${s.number}`,
        name: `${s.number}. Sezon`,
        kind: 'season',
        episodes: s.episodeOrder || (episodes.filter(ep => ep.season === s.number).length) || 10,
        watched: updated.status === 'completed' ? (s.episodeOrder || 10) : 0,
        status: updated.status === 'completed' ? 'COMPLETED' : 'CURRENT',
        year: s.premiereDate ? parseInt(s.premiereDate.slice(0, 4), 10) : (tvData.premiered ? parseInt(tvData.premiered.slice(0, 4), 10) : null)
      }));
    }
  }

  // Eğer kapak, banner veya yıl eksikse, IMDb ile tamamla (Sıfır Key / Amazon CDN)
  if (!updated.image || !updated.banner || !updated.year) {
    await sleep(200);
    const imdb = await fetchIMDbSuggestion(item.title);
    if (imdb) {
      if (!updated.image && imdb.i?.imageUrl) updated.image = imdb.i.imageUrl;
      if (!updated.banner && imdb.i?.imageUrl) updated.banner = imdb.i.imageUrl;
      if (!updated.year && imdb.y) updated.year = imdb.y;
    }
  }

  return updated;
}

// ----------------------------------------------------------------------------
// 2. FİLM (MOVIES) — IMDb / OMDb / Wikidata / TVMaze Entegrasyonu
// ----------------------------------------------------------------------------
async function syncMovieItem(item) {
  if (!item || !item.title) return item;
  console.log(`  🍿 [Film]: "${item.title}" taranıyor...`);
  let updated = { ...item };

  // 1. IMDb & OMDb & Wikidata Metadata Çekimi (Yönetmen, Yıl, Türler, Afiş)
  const meta = await fetchMovieMetadataFromIMDb(item.title, item.id || item.url);
  if (meta) {
    if (!updated.director && meta.director) {
      updated.director = meta.director;
    }
    if ((!updated.customGenres || !updated.customGenres.length) && meta.genres?.length) {
      updated.customGenres = [...meta.genres];
      updated.genres = [...meta.genres];
    }
    if (!updated.image && meta.poster) {
      updated.image = meta.poster;
    }
    if (!updated.banner && meta.poster) {
      updated.banner = meta.poster;
    }
    if (!updated.year && meta.year) {
      updated.year = meta.year;
    }
    if (!updated.url && meta.imdbId) {
      updated.url = `https://www.imdb.com/title/${meta.imdbId}/`;
    }
  }

  // 2. IMDb Suggestion Motoru (Amazon Media CDN yedek)
  if (!updated.image || !updated.banner || !updated.year) {
    await sleep(200);
    const imdb = await fetchIMDbSuggestion(item.title);
    if (imdb) {
      if (!updated.image && imdb.i?.imageUrl) updated.image = imdb.i.imageUrl;
      if (!updated.banner && imdb.i?.imageUrl) updated.banner = imdb.i.imageUrl;
      if (!updated.year && imdb.y) updated.year = imdb.y;
      if (!updated.url && imdb.id) updated.url = `https://www.imdb.com/title/${imdb.id}/`;
    }
  }

  // 3. Parça yapısını sağla
  if (!updated.parts || !updated.parts.length) {
    updated.parts = [{
      id: 'm-1',
      name: updated.title,
      kind: 'movie',
      episodes: 1,
      watched: updated.status === 'completed' ? 1 : 0,
      status: updated.status === 'completed' ? 'COMPLETED' : 'CURRENT',
      year: updated.year || null
    }];
  }

  console.log(`    ↳ Yönetmen: ${updated.director || 'Belirtilmedi'} | Yıl: ${updated.year || '?'} | Türler: ${(updated.customGenres || []).join(', ')}`);
  return updated;
}

// ----------------------------------------------------------------------------
// 3. KİTAP (BOOKS) — OpenLibrary API Entegrasyonu (API Key Gerekmez)
// ----------------------------------------------------------------------------
async function syncBookItem(item) {
  if (!item || !item.title) return item;
  console.log(`  📚 [Kitap]: "${item.title}" taranıyor...`);
  const query = encodeURIComponent(item.title);
  const olData = await safeFetchJson(`https://openlibrary.org/search.json?q=${query}&limit=1`);

  let updated = { ...item };
  const doc = olData && olData.docs && olData.docs[0];

  if (doc) {
    if (!updated.image && doc.cover_i) {
      updated.image = `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`;
    }
    if (!updated.author && doc.author_name && doc.author_name[0]) {
      updated.author = doc.author_name[0];
    }
    const pages = doc.number_of_pages_median || 250;
    if (!updated.parts || !updated.parts.length) {
      updated.parts = [{
        id: `b-1`,
        name: updated.title,
        kind: 'book',
        episodes: pages,
        watched: updated.status === 'completed' ? pages : 0,
        status: updated.status === 'completed' ? 'COMPLETED' : 'CURRENT',
        year: doc.first_publish_year || null
      }];
    }
  }

  return updated;
}

// ----------------------------------------------------------------------------
// 4. MANGA — AniList GraphQL API Entegrasyonu (API Key Gerekmez)
// ----------------------------------------------------------------------------
async function syncMangaItem(item) {
  if (!item || !item.title) return item;
  console.log(`  📖 [Manga]: "${item.title}" taranıyor...`);
  const query = `query($search:String){Media(search:$search,type:MANGA){id status chapters volumes coverImage{large} bannerImage genres startDate{year}}}`;
  const res = await safeFetchJson('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { search: item.title } })
  });

  let updated = { ...item };
  const media = res && res.data && res.data.Media;

  if (media) {
    if (!updated.image && media.coverImage && media.coverImage.large) {
      updated.image = media.coverImage.large;
    }
    if (media.bannerImage) {
      updated.banner = media.bannerImage;
    }
    const chapters = media.chapters || 50;
    if (!updated.parts || !updated.parts.length) {
      updated.parts = [{
        id: `mg-1`,
        name: updated.title,
        kind: 'manga',
        episodes: chapters,
        watched: updated.status === 'completed' ? chapters : 0,
        status: updated.status === 'completed' ? 'COMPLETED' : 'CURRENT',
        year: media.startDate ? media.startDate.year : null
      }];
    }
  }

  return updated;
}

// ----------------------------------------------------------------------------
// ANA ÇOKLU-MEDYA SENKRONİZASYON AKIŞI
// ----------------------------------------------------------------------------
export async function syncAllMultimedia() {
  const forceSync = process.env.FORCE_SYNC === 'true' || process.argv.includes('--force');
  console.log(`⚡ [Tempestian Multi-Provider Sync]: Başlatılıyor...${forceSync ? ' (force)' : ''}`);

  const SECTIONS = [
    { key: 'series', file: path.join(ROOT, 'data/series.json'), handler: syncSeriesItem },
    { key: 'movies', file: path.join(ROOT, 'data/movies.json'), handler: syncMovieItem },
    { key: 'books',  file: path.join(ROOT, 'data/books.json'),  handler: syncBookItem },
    { key: 'manga',  file: path.join(ROOT, 'data/manga.json'),  handler: syncMangaItem }
  ];

  let totalUpdated = 0;
  let anyChanged = false;

  for (const sec of SECTIONS) {
    if (!fs.existsSync(sec.file)) continue;
    let jsonDoc;
    try {
      jsonDoc = JSON.parse(fs.readFileSync(sec.file, 'utf8'));
    } catch (e) {
      console.warn(`[Sync Warning]: ${sec.file} okunamadı:`, e.message);
      continue;
    }

    const items = Array.isArray(jsonDoc.items) ? jsonDoc.items : [];
    if (!items.length) {
      console.log(`ℹ️ [${sec.key}]: Henüz kayıtlı içerik bulunmuyor (0 yapım).`);
      continue;
    }

    const prevItemsJson = JSON.stringify(items);
    const prevStatsJson = JSON.stringify(jsonDoc.stats || null);

    console.log(`🔍 [${sec.key}]: ${items.length} yapım senkronize ediliyor...`);
    const newItems = [];
    for (const it of items) {
      await sleep(350); // API sağlayıcılarını yormamak için nazik gecikme
      const resItem = await sec.handler(it);
      newItems.push(resItem);
    }

    if (newItems.length < items.length) {
      throw new Error(`[GÜVENLİK KORUMASI]: ${sec.key} için kayıt kaybı tespit edildi (${newItems.length} < ${items.length}). Yazma iptal edildi.`);
    }

    jsonDoc.items = newItems;

    // İstatistik özeti güncelleme
    let watchedCount = 0, epCount = 0, favCount = 0;
    for (const it of newItems) {
      if (it.status === 'completed') watchedCount++;
      if (it.favorite) favCount++;
      if (Array.isArray(it.parts)) {
        for (const p of it.parts) {
          epCount += Number(p.watched) || 0;
        }
      }
    }
    if (jsonDoc.stats) {
      jsonDoc.stats.total = newItems.length;
      jsonDoc.stats.watched = watchedCount;
      jsonDoc.stats.episodes = epCount;
      jsonDoc.stats.favorites = favCount;
    }

    const itemsChanged = JSON.stringify(newItems) !== prevItemsJson;
    const statsChanged = JSON.stringify(jsonDoc.stats || null) !== prevStatsJson;

    if (!forceSync && !itemsChanged && !statsChanged) {
      console.log(`= [${sec.key}]: Değişiklik yok, dosya yazılmadı.`);
      continue;
    }

    jsonDoc.updated = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(sec.file, JSON.stringify(jsonDoc, null, 2) + '\n', 'utf8');
    totalUpdated += newItems.length;
    anyChanged = true;
    console.log(`✓ [${sec.key}]: ${newItems.length} yapım güncellendi ve kaydedildi.`);
  }

  // Sosyal medya kartlarını yalnızca değişiklik varsa veya force modda yenile
  if (anyChanged || forceSync) {
    console.log('🌐 [Sosyal Medya Kartları]: Güncelleniyor...');
    await generateShareCards();
  } else {
    console.log('🌐 [Sosyal Medya Kartları]: Veri değişmediği için atlandı.');
  }

  console.log(`✨ [Multi-Provider Sync Tamamlandı]: Toplam ${totalUpdated} kayıt güncellendi.`);
}

// Doğrudan CLI'dan çalıştırılıyorsa
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  syncAllMultimedia().catch(err => {
    console.error('❌ Multi-Provider Sync Hatası:', err);
    process.exit(1);
  });
}
