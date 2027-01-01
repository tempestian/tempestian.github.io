<?php
declare(strict_types=1);

/**
 * Tempestian.com — Tek Tıkla İlk Kurulum Sihirbazı (Netlen cPanel + MySQL)
 * Kurulum tamamlandığında app/.installed dosyasını yazar ve kendini kilitler.
 */

require_once __DIR__ . '/app/bootstrap.php';

$lockFile = TEMPESTIAN_APP . '/.installed';
if (is_file($lockFile)) {
    http_response_code(403);
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Kurulum Kilitli</title></head>'
        . '<body style="font-family:system-ui,sans-serif;background:#0b0d14;color:#e8ecf4;display:grid;place-items:center;min-height:100vh;margin:0">'
        . '<div style="max-width:460px;padding:2rem;border:1px solid #262c3f;border-radius:16px;background:#131724">'
        . '<h1 style="margin:0 0 .5rem">Kurulum Tamamlandı</h1>'
        . '<p style="color:#9aa4b8;line-height:1.5">Tempestian dinamik altyapısı zaten kurulu ve kilitli. Yeniden kurulum gerekirse sunucudan <code>app/.installed</code> dosyasını silin.</p>'
        . '<a href="/" style="display:inline-block;margin-top:1rem;color:#7cc4ff">Ana sayfaya dön →</a>'
        . '</div></body></html>';
    exit;
}

$error = '';
$success = '';
$logs = [];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $dbHost = trim((string) ($_POST['db_host'] ?? 'localhost'));
    $dbName = trim((string) ($_POST['db_name'] ?? ''));
    $dbUser = trim((string) ($_POST['db_user'] ?? ''));
    $dbPass = (string) ($_POST['db_pass'] ?? '');
    $adminUser = trim((string) ($_POST['admin_user'] ?? 'tempestian'));
    $adminPass = (string) ($_POST['admin_pass'] ?? '');
    $steamKey = trim((string) ($_POST['steam_api_key'] ?? ''));

    if ($dbName === '' || $dbUser === '' || $adminUser === '' || strlen($adminPass) < 8) {
        $error = 'Lütfen tüm zorunlu alanları doldurun (yönetici parolası en az 8 karakter olmalı).';
    } else {
        try {
            $dsn = sprintf('mysql:host=%s;port=3306;dbname=%s;charset=utf8mb4', $dbHost, $dbName);
            $pdo = new PDO($dsn, $dbUser, $dbPass, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
            $logs[] = 'MySQL bağlantısı doğrulandı.';

            // 1. Şemayı uygula
            $schemaSql = (string) file_get_contents(TEMPESTIAN_ROOT . '/sql/schema.sql');
            $statements = array_filter(array_map('trim', preg_split('/;\s*(?:\r?\n|$)/', $schemaSql)));
            foreach ($statements as $sql) {
                $clean = preg_replace('/^--.*$/m', '', $sql);
                if (trim((string) $clean) !== '') {
                    $pdo->exec($sql);
                }
            }
            $logs[] = 'Veritabanı tabloları oluşturuldu.';

            // 2. Yönetici hesabını oluştur/güncelle
            $hash = password_hash($adminPass, PASSWORD_DEFAULT);
            $stmt = $pdo->prepare(
                "INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'admin')
                 ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)"
            );
            $stmt->execute([$adminUser, $hash]);
            $logs[] = "Yönetici hesabı hazırlandı: {$adminUser}";

            // 3. Mevcut data/*.json dosyalarını MySQL'e aktar
            $imported = 0;
            foreach (ALLOWED_DATASETS as $slug) {
                $path = TEMPESTIAN_DATA . '/' . $slug . '.json';
                if (!is_file($path)) {
                    continue;
                }
                $raw = (string) file_get_contents($path);
                $decoded = json_decode($raw, true);
                if (!is_array($decoded)) {
                    continue;
                }
                $pretty = json_encode($decoded, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n";
                $sha = sha1($pretty);
                $ver = (int) ($decoded['schemaVersion'] ?? 1);
                $up = $pdo->prepare(
                    "INSERT INTO datasets (slug, payload, sha, schema_version, updated_by)
                     VALUES (?, ?, ?, ?, 'setup')
                     ON DUPLICATE KEY UPDATE slug = slug"
                );
                $up->execute([$slug, $pretty, $sha, $ver]);
                $imported++;
            }
            $logs[] = "{$imported} adet JSON veri kümesi MySQL'e aktarıldı.";

            // 4. Örnek hoş geldin yazısı (tablo boşsa)
            $postCount = (int) $pdo->query('SELECT COUNT(*) FROM posts')->fetchColumn();
            if ($postCount === 0) {
                $pdo->prepare(
                    "INSERT INTO posts (slug, title, excerpt, content_md, category, tags_json, status, published_at)
                     VALUES (?, ?, ?, ?, ?, ?, 'published', NOW())"
                )->execute([
                    'tempestian-artik-dinamik',
                    'Tempestian.com Artık Dinamik!',
                    'Statik GitHub Pages günlerinden PHP 8.2 + MySQL tabanlı yeni altyapıya geçiş notları.',
                    "Tempestian.com artık **PHP 8.2 + MySQL** altyapısıyla çalışıyor!\n\n### Neler Değişti?\n- Tüm medya arşivleri artık MySQL üzerinde anlık güncelleniyor.\n- Yeni **Yazılar** ve **Ziyaretçi Defteri** bölümleri aktif.\n- Steam durumu sunucudan canlı olarak yenileniyor.\n\nHoş geldin! ✨",
                    'Duyuru',
                    json_encode(['tempestian', 'güncelleme', 'web'], JSON_UNESCAPED_UNICODE),
                ]);
                $logs[] = 'İlk hoş geldin yazısı oluşturuldu.';
            }

            // 5. app/config.php dosyasını yaz
            $appSecret = bin2hex(random_bytes(32));
            $cronSecret = bin2hex(random_bytes(24));
            $export = [
                'env' => 'production',
                'site_url' => 'https://tempestian.com',
                'timezone' => 'Europe/Istanbul',
                'db' => [
                    'host' => $dbHost,
                    'port' => 3306,
                    'name' => $dbName,
                    'user' => $dbUser,
                    'pass' => $dbPass,
                    'charset' => 'utf8mb4',
                ],
                'app_secret' => $appSecret,
                'cron_secret' => $cronSecret,
                'steam' => [
                    'steam_id' => '76561199415059525',
                    'api_key' => $steamKey,
                    'cache_ttl' => 300,
                ],
                'anilist' => [
                    'username' => 'TurkTempestian',
                ],
                'comments_default_status' => 'approved',
            ];
            $cfgCode = "<?php\ndeclare(strict_types=1);\n\nreturn " . var_export($export, true) . ";\n";
            if (file_put_contents(TEMPESTIAN_APP . '/config.php', $cfgCode, LOCK_EX) === false) {
                throw new RuntimeException('app/config.php yazılamadı. Dizin izinlerini kontrol edin.');
            }
            @chmod(TEMPESTIAN_APP . '/config.php', 0600);
            file_put_contents($lockFile, date('c') . "\n", LOCK_EX);
            $logs[] = 'app/config.php oluşturuldu ve kurulum kilitlendi.';

            $success = 'Kurulum başarıyla tamamlandı! Artık admin paneline giriş yapabilirsiniz.';
        } catch (Throwable $e) {
            $error = 'Kurulum hatası: ' . $e->getMessage();
        }
    }
}
?>
<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Tempestian · İlk Kurulum</title>
<style>
  :root { color-scheme: dark; }
  body { margin:0; font-family: system-ui, -apple-system, sans-serif; background:#0b0d14; color:#e9edf7; min-height:100vh; display:grid; place-items:center; padding:1.5rem; }
  .card { width:100%; max-width:520px; background:#121624; border:1px solid #252c40; border-radius:18px; padding:2rem; box-shadow:0 24px 60px rgba(0,0,0,.45); }
  h1 { margin:0 0 .35rem; font-size:1.5rem; }
  p.sub { margin:0 0 1.5rem; color:#96a1b8; font-size:.94rem; }
  label { display:block; margin-bottom:1rem; }
  label span { display:block; font-size:.84rem; color:#b7c0d4; margin-bottom:.35rem; font-weight:600; }
  input { width:100%; box-sizing:border-box; padding:.7rem .85rem; border-radius:10px; border:1px solid #2c354d; background:#0c101b; color:#fff; font-size:.95rem; }
  input:focus { outline:none; border-color:#60a5fa; }
  .row { display:grid; grid-template-columns:1fr 1fr; gap:.75rem; }
  button { width:100%; padding:.85rem; border:0; border-radius:12px; background:linear-gradient(135deg,#3b82f6,#6366f1); color:#fff; font-weight:700; font-size:1rem; cursor:pointer; margin-top:.5rem; }
  .err { background:rgba(239,68,68,.15); border:1px solid rgba(239,68,68,.4); color:#fca5a5; padding:.85rem; border-radius:10px; margin-bottom:1rem; font-size:.9rem; }
  .ok { background:rgba(34,197,94,.14); border:1px solid rgba(34,197,94,.4); color:#86efac; padding:1rem; border-radius:10px; margin-bottom:1rem; font-size:.92rem; }
  ul.log { margin:.75rem 0 0; padding-left:1.2rem; color:#cbd5e1; font-size:.86rem; line-height:1.6; }
  .links { display:flex; gap:.75rem; margin-top:1.25rem; }
  .links a { flex:1; text-align:center; padding:.75rem; border-radius:10px; text-decoration:none; font-weight:600; background:#1e263b; color:#e2e8f0; }
  .links a.primary { background:#3b82f6; color:#fff; }
</style>
</head>
<body>
  <div class="card">
    <h1>Tempestian · Dinamik Kurulum</h1>
    <p class="sub">Netlen cPanel MySQL bilgilerinizi girin; tablolar, veriler ve yönetici hesabı tek tıkla kurulur.</p>

    <?php if ($error !== ''): ?>
      <div class="err"><?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?></div>
    <?php endif; ?>

    <?php if ($success !== ''): ?>
      <div class="ok">
        <strong><?= htmlspecialchars($success, ENT_QUOTES, 'UTF-8') ?></strong>
        <ul class="log">
          <?php foreach ($logs as $line): ?>
            <li><?= htmlspecialchars($line, ENT_QUOTES, 'UTF-8') ?></li>
          <?php endforeach; ?>
        </ul>
      </div>
      <div class="links">
        <a href="/">Ana Sayfa</a>
        <a class="primary" href="/admin/">Yönetim Paneli →</a>
      </div>
    <?php else: ?>
      <form method="post" autocomplete="off">
        <div class="row">
          <label><span>MySQL Sunucu</span><input name="db_host" value="localhost" required></label>
          <label><span>Veritabanı Adı</span><input name="db_name" placeholder="tempesti_main" required></label>
        </div>
        <div class="row">
          <label><span>MySQL Kullanıcı Adı</span><input name="db_user" placeholder="tempesti_user" required></label>
          <label><span>MySQL Parolası</span><input type="password" name="db_pass" required></label>
        </div>
        <hr style="border:0;border-top:1px solid #232a3e;margin:1.25rem 0">
        <div class="row">
          <label><span>Admin Kullanıcı Adı</span><input name="admin_user" value="tempestian" required></label>
          <label><span>Admin Parolası (en az 8)</span><input type="password" name="admin_pass" minlength="8" required></label>
        </div>
        <label>
          <span>Steam Web API Anahtarı (Opsiyonel)</span>
          <input name="steam_api_key" placeholder="Boş bırakılabilir (XML yedek çalışır)">
        </label>
        <button type="submit">Kurulumu Tamamla ve Kilitle</button>
      </form>
    <?php endif; ?>
  </div>
</body>
</html>
