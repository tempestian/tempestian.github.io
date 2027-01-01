<?php
declare(strict_types=1);

/**
 * Tempestian.com — PHP 8.2 Çekirdek Başlatıcı (Bootstrap)
 */

define('TEMPESTIAN_ROOT', dirname(__DIR__));
define('TEMPESTIAN_APP', __DIR__);
define('TEMPESTIAN_DATA', TEMPESTIAN_ROOT . '/data');

// İzin verilen dinamik veri kümeleri (beyaz liste)
const ALLOWED_DATASETS = [
    'anime',
    'series',
    'movies',
    'books',
    'manga',
    'projects',
    'sections',
    'overrides',
    'tensura-watch-order',
    'steam-status',
];

const ALLOWED_EMOJIS = ['❤️', '🔥', '⭐', '👏', '😮'];

/**
 * Yapılandırmayı yükle (app/config.php yoksa varsayılan boş ayar döner)
 */
function tp_config(?string $key = null, mixed $default = null): mixed
{
    static $cfg = null;
    if ($cfg === null) {
        $configFile = TEMPESTIAN_APP . '/config.php';
        if (is_file($configFile)) {
            $loaded = require $configFile;
            $cfg = is_array($loaded) ? $loaded : [];
        } else {
            $cfg = [];
        }
        $tz = $cfg['timezone'] ?? 'Europe/Istanbul';
        @date_default_timezone_set((string) $tz);
    }

    if ($key === null) {
        return $cfg;
    }

    $segments = explode('.', $key);
    $cur = $cfg;
    foreach ($segments as $seg) {
        if (!is_array($cur) || !array_key_exists($seg, $cur)) {
            return $default;
        }
        $cur = $cur[$seg];
    }
    return $cur;
}

function tp_is_configured(): bool
{
    return is_file(TEMPESTIAN_APP . '/config.php') && !empty(tp_config('db.name'));
}

/**
 * PDO MySQL bağlantısı (singleton). DB yapılandırılmamışsa null döner.
 */
function tp_db(): ?PDO
{
    static $pdo = false;
    if ($pdo !== false) {
        return $pdo;
    }

    if (!tp_is_configured()) {
        $pdo = null;
        return null;
    }

    $host = (string) tp_config('db.host', 'localhost');
    $port = (int) tp_config('db.port', 3306);
    $name = (string) tp_config('db.name', '');
    $user = (string) tp_config('db.user', '');
    $pass = (string) tp_config('db.pass', '');
    $charset = (string) tp_config('db.charset', 'utf8mb4');

    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $host, $port, $name, $charset);
    try {
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->exec("SET time_zone = '+03:00'");
        return $pdo;
    } catch (Throwable $e) {
        error_log('[Tempestian DB] Bağlantı hatası: ' . $e->getMessage());
        $pdo = null;
        return null;
    }
}

/**
 * Güvenli PHP oturumu başlat
 */
function tp_start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

    session_name('tp_sid');
    session_set_cookie_params([
        'lifetime' => 86400 * 7,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    @session_start();

    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
}

function tp_csrf_token(): string
{
    tp_start_session();
    return (string) ($_SESSION['csrf_token'] ?? '');
}

function tp_verify_csrf(): bool
{
    tp_start_session();
    $expected = (string) ($_SESSION['csrf_token'] ?? '');
    if ($expected === '') {
        return false;
    }
    $provided = (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? $_POST['_csrf'] ?? '');
    return $provided !== '' && hash_equals($expected, $provided);
}

function tp_current_admin(): ?array
{
    tp_start_session();
    if (empty($_SESSION['admin_user']) || !is_array($_SESSION['admin_user'])) {
        return null;
    }
    return $_SESSION['admin_user'];
}

function tp_require_admin(bool $checkCsrf = true): array
{
    $admin = tp_current_admin();
    if (!$admin) {
        tp_json(['ok' => false, 'error' => 'Yönetici oturumu gerekli.'], 401);
    }
    if ($checkCsrf && !tp_verify_csrf()) {
        tp_json(['ok' => false, 'error' => 'CSRF güvenlik doğrulaması başarısız.'], 403);
    }
    return $admin;
}

/**
 * JSON yanıt yardımcısı
 */
function tp_json(mixed $data, int $status = 200, array $extraHeaders = []): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    foreach ($extraHeaders as $k => $v) {
        header("$k: $v");
    }
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Ham JSON gövdesi oku
 */
function tp_read_json_body(int $maxBytes = 5_242_880): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    if (strlen($raw) > $maxBytes) {
        tp_json(['ok' => false, 'error' => 'İstek boyutu çok büyük.'], 413);
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        tp_json(['ok' => false, 'error' => 'Geçersiz JSON gövdesi.'], 400);
    }
    return $decoded;
}

/**
 * Gizlilik dostu IP / ziyaretçi özeti (ham IP asla saklanmaz)
 */
function tp_client_ip(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return (string) $ip;
}

function tp_ip_hash(string $salt = ''): string
{
    $secret = (string) tp_config('app_secret', 'tempestian-default-salt');
    return hash('sha256', tp_client_ip() . '|' . $salt . '|' . $secret);
}

function tp_visitor_hash(): string
{
    $ua = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
    return tp_ip_hash('visitor:' . substr($ua, 0, 80));
}

function tp_sanitize_text(?string $str, int $maxLen = 1000): string
{
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', (string) ($str ?? ''));
    $s = trim((string) $s);
    if (mb_strlen($s, 'UTF-8') > $maxLen) {
        $s = mb_substr($s, 0, $maxLen, 'UTF-8');
    }
    return $s;
}

function tp_sanitize_url(?string $url): string
{
    $u = tp_sanitize_text($url, 500);
    if ($u === '') {
        return '';
    }
    if (!preg_match('#^https?://#i', $u)) {
        return '';
    }
    return filter_var($u, FILTER_VALIDATE_URL) ? $u : '';
}

function tp_slugify(string $text): string
{
    $map = [
        'ç' => 'c', 'Ç' => 'c', 'ğ' => 'g', 'Ğ' => 'g',
        'ı' => 'i', 'İ' => 'i', 'ö' => 'o', 'Ö' => 'o',
        'ş' => 's', 'Ş' => 's', 'ü' => 'u', 'Ü' => 'u',
    ];
    $s = strtr($text, $map);
    $s = strtolower($s);
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    $s = trim((string) $s, '-');
    return $s !== '' ? substr($s, 0, 120) : ('yazi-' . time());
}

/**
 * Veri kümesini oku: Önce MySQL, yoksa/boşsa yerel data/<slug>.json dosyası
 */
function tp_get_dataset(string $slug): ?array
{
    if (!in_array($slug, ALLOWED_DATASETS, true)) {
        return null;
    }

    $pdo = tp_db();
    if ($pdo) {
        try {
            $stmt = $pdo->prepare('SELECT slug, payload, sha, updated_at, updated_by FROM datasets WHERE slug = ? LIMIT 1');
            $stmt->execute([$slug]);
            $row = $stmt->fetch();
            if ($row && !empty($row['payload'])) {
                return [
                    'slug' => $row['slug'],
                    'payload' => (string) $row['payload'],
                    'sha' => (string) $row['sha'],
                    'updated_at' => (string) $row['updated_at'],
                    'source' => 'mysql',
                ];
            }
        } catch (Throwable $e) {
            error_log('[Tempestian Dataset Read] ' . $e->getMessage());
        }
    }

    $file = TEMPESTIAN_DATA . '/' . $slug . '.json';
    if (is_file($file)) {
        $raw = (string) file_get_contents($file);
        return [
            'slug' => $slug,
            'payload' => $raw,
            'sha' => sha1($raw),
            'updated_at' => gmdate('Y-m-d H:i:s', (int) filemtime($file)),
            'source' => 'file',
        ];
    }

    return null;
}

/**
 * Veri kümesini kaydet: MySQL + sürüm geçmişi + isteğe bağlı data/<slug>.json yansısı
 */
function tp_save_dataset(string $slug, string $jsonPayload, string $message = '', string $author = 'admin', ?string $expectedSha = null): array
{
    if (!in_array($slug, ALLOWED_DATASETS, true)) {
        throw new InvalidArgumentException('Geçersiz veri kümesi: ' . $slug);
    }

    $decoded = json_decode($jsonPayload, true);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
        throw new InvalidArgumentException('Geçersiz JSON içeriği: ' . json_last_error_msg());
    }

    $pretty = json_encode($decoded, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n";
    $newSha = sha1($pretty);
    $schemaVersion = (int) ($decoded['schemaVersion'] ?? 1);

    $pdo = tp_db();
    if (!$pdo) {
        throw new RuntimeException('Veritabanı bağlantısı yok.');
    }

    $pdo->beginTransaction();
    try {
        if ($expectedSha !== null && $expectedSha !== '') {
            $curStmt = $pdo->prepare('SELECT sha FROM datasets WHERE slug = ? FOR UPDATE');
            $curStmt->execute([$slug]);
            $cur = $curStmt->fetch();
            if ($cur && !hash_equals((string) $cur['sha'], $expectedSha)) {
                $pdo->rollBack();
                throw new RuntimeException('CONFLICT:' . $cur['sha']);
            }
        }

        $upsert = $pdo->prepare(
            'INSERT INTO datasets (slug, payload, sha, schema_version, updated_by)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               payload = VALUES(payload),
               sha = VALUES(sha),
               schema_version = VALUES(schema_version),
               updated_by = VALUES(updated_by),
               updated_at = CURRENT_TIMESTAMP'
        );
        $upsert->execute([$slug, $pretty, $newSha, $schemaVersion, $author]);

        $rev = $pdo->prepare(
            'INSERT INTO dataset_revisions (slug, sha, message, payload, author) VALUES (?, ?, ?, ?, ?)'
        );
        $rev->execute([$slug, $newSha, mb_substr($message ?: "$slug güncellendi", 0, 250, 'UTF-8'), $pretty, $author]);

        // Her veri kümesi için son 40 sürümü tut (disk şişmesini önle)
        $cleanup = $pdo->prepare(
            'DELETE FROM dataset_revisions
             WHERE slug = ? AND id NOT IN (
               SELECT id FROM (
                 SELECT id FROM dataset_revisions WHERE slug = ? ORDER BY id DESC LIMIT 40
               ) AS keep_ids
             )'
        );
        $cleanup->execute([$slug, $slug]);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    // Yedek amaçlı yerel JSON dosyasına da yaz (yazma izni varsa)
    $file = TEMPESTIAN_DATA . '/' . $slug . '.json';
    if (is_dir(TEMPESTIAN_DATA) && is_writable(TEMPESTIAN_DATA)) {
        @file_put_contents($file, $pretty, LOCK_EX);
    }

    return [
        'slug' => $slug,
        'sha' => $newSha,
        'updated_at' => date('c'),
    ];
}

/**
 * Harici HTTP GET/POST (cURL ile güvenli zaman aşımı)
 */
function tp_http_request(string $url, array $opts = []): array
{
    $ch = curl_init($url);
    $headers = $opts['headers'] ?? [];
    $method = strtoupper((string) ($opts['method'] ?? 'GET'));
    $timeout = (int) ($opts['timeout'] ?? 12);

    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_MAXREDIRS => 3,
        CURLOPT_TIMEOUT => $timeout,
        CURLOPT_CONNECTTIMEOUT => 6,
        CURLOPT_USERAGENT => 'TempestianBot/2.0 (+https://tempestian.com)',
        CURLOPT_HTTPHEADER => $headers,
    ]);

    if ($method === 'POST') {
        curl_setopt($ch, CURLOPT_POST, true);
        if (isset($opts['body'])) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $opts['body']);
        }
    }

    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);

    return [
        'ok' => $body !== false && $status >= 200 && $status < 300,
        'status' => $status,
        'body' => $body === false ? '' : (string) $body,
        'error' => $err,
    ];
}
