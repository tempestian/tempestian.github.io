<?php
declare(strict_types=1);

/**
 * Tempestian.com — Unified PHP 8.2 REST API Router
 */

require_once dirname(__DIR__) . '/app/bootstrap.php';
require_once dirname(__DIR__) . '/app/sync_steam.php';

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$route = trim((string) ($_GET['_route'] ?? ''), '/');

if ($route === '') {
    $uriPath = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
    $route = trim((string) preg_replace('#^/api/?#', '', $uriPath), '/');
}

$parts = $route === '' ? [] : explode('/', $route);

// ============================================================================
// 1. HEALTH CHECK
// ============================================================================
if ($route === 'health' && $method === 'GET') {
    $pdo = tp_db();
    $counts = [];
    if ($pdo) {
        try {
            $counts['datasets'] = (int) $pdo->query('SELECT COUNT(*) FROM datasets')->fetchColumn();
            $counts['posts'] = (int) $pdo->query("SELECT COUNT(*) FROM posts WHERE status = 'published'")->fetchColumn();
            $counts['comments'] = (int) $pdo->query("SELECT COUNT(*) FROM comments WHERE status = 'approved'")->fetchColumn();
            $counts['views'] = (int) $pdo->query('SELECT COALESCE(SUM(views), 0) FROM page_views')->fetchColumn();
        } catch (Throwable $e) {
            // Kurulum tamamlanmamış olabilir
        }
    }
    tp_json([
        'ok' => true,
        'php' => PHP_VERSION,
        'configured' => tp_is_configured(),
        'db' => $pdo !== null,
        'counts' => $counts,
        'time' => date('c'),
    ]);
}

// ============================================================================
// 2. PUBLIC DATASETS (GET /api/data/{slug} ve /data/{slug}.json rewrite)
// ============================================================================
if (($parts[0] ?? '') === 'data' && isset($parts[1]) && $method === 'GET') {
    $slug = strtolower(trim($parts[1]));
    if (!in_array($slug, ALLOWED_DATASETS, true)) {
        tp_json(['ok' => false, 'error' => 'Veri kümesi bulunamadı.'], 404);
    }

    // steam-status isteğinde arka planda 5 dakikayı geçtiyse yenile
    if ($slug === 'steam-status' && tp_is_configured()) {
        try {
            tp_sync_steam_now(false);
        } catch (Throwable $e) {
            // Sessizce mevcut veriyi sun
        }
    }

    $ds = tp_get_dataset($slug);
    if (!$ds) {
        tp_json(['ok' => false, 'error' => 'Veri bulunamadı.'], 404);
    }

    $etag = '"' . $ds['sha'] . '"';
    if (isset($_SERVER['HTTP_IF_NONE_MATCH']) && trim((string) $_SERVER['HTTP_IF_NONE_MATCH']) === $etag) {
        http_response_code(304);
        header('ETag: ' . $etag);
        exit;
    }

    http_response_code(200);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-cache, must-revalidate');
    header('ETag: ' . $etag);
    header('X-Data-Source: ' . $ds['source']);
    header('X-Data-Sha: ' . $ds['sha']);
    echo $ds['payload'];
    exit;
}

// ============================================================================
// 3. LIVE STEAM ENDPOINT (GET /api/steam)
// ============================================================================
if ($route === 'steam' && $method === 'GET') {
    $res = tp_sync_steam_now(false);
    tp_json($res['data'] ?? [], 200, ['X-Steam-Cached' => !empty($res['cached']) ? '1' : '0']);
}

// ============================================================================
// 4. ADMIN AUTHENTICATION (/api/auth/*)
// ============================================================================
if (($parts[0] ?? '') === 'auth') {
    $action = $parts[1] ?? '';

    if ($action === 'me' && $method === 'GET') {
        $admin = tp_current_admin();
        tp_json([
            'ok' => true,
            'configured' => tp_is_configured(),
            'authenticated' => $admin !== null,
            'user' => $admin,
            'csrfToken' => tp_csrf_token(),
        ]);
    }

    if ($action === 'login' && $method === 'POST') {
        $pdo = tp_db();
        if (!$pdo) {
            tp_json(['ok' => false, 'error' => 'Veritabanı bağlantısı yapılandırılmamış. Önce setup.php çalıştırın.'], 503);
        }

        // Brute-force koruması: 15 dakikada en fazla 6 başarısız deneme
        $ipHash = tp_ip_hash('login');
        $rlStmt = $pdo->prepare(
            'SELECT COUNT(*) FROM login_attempts WHERE ip_hash = ? AND attempted_at >= (NOW() - INTERVAL 15 MINUTE)'
        );
        $rlStmt->execute([$ipHash]);
        if ((int) $rlStmt->fetchColumn() >= 6) {
            tp_json(['ok' => false, 'error' => 'Çok fazla başarısız giriş denemesi. Lütfen 15 dakika sonra tekrar deneyin.'], 429);
        }

        $body = tp_read_json_body(16_384);
        $username = strtolower(tp_sanitize_text($body['username'] ?? '', 64));
        $password = (string) ($body['password'] ?? '');

        if ($username === '' || $password === '') {
            tp_json(['ok' => false, 'error' => 'Kullanıcı adı ve parola zorunludur.'], 400);
        }

        $stmt = $pdo->prepare('SELECT id, username, password_hash, role FROM users WHERE LOWER(username) = ? LIMIT 1');
        $stmt->execute([$username]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, (string) $user['password_hash'])) {
            $pdo->prepare('INSERT INTO login_attempts (ip_hash) VALUES (?)')->execute([$ipHash]);
            tp_json(['ok' => false, 'error' => 'Kullanıcı adı veya parola hatalı.'], 401);
        }

        // Başarılı giriş: eski denemeleri temizle, session ID yenile
        $pdo->prepare('DELETE FROM login_attempts WHERE ip_hash = ?')->execute([$ipHash]);
        $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute([$user['id']]);

        tp_start_session();
        session_regenerate_id(true);
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        $_SESSION['admin_user'] = [
            'id' => (int) $user['id'],
            'username' => (string) $user['username'],
            'role' => (string) $user['role'],
            'loggedInAt' => date('c'),
        ];

        tp_json([
            'ok' => true,
            'user' => $_SESSION['admin_user'],
            'csrfToken' => $_SESSION['csrf_token'],
        ]);
    }

    if ($action === 'logout' && $method === 'POST') {
        tp_start_session();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $p = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
        }
        session_destroy();
        tp_json(['ok' => true]);
    }

    if ($action === 'password' && $method === 'POST') {
        $admin = tp_require_admin(true);
        $pdo = tp_db();
        if (!$pdo) {
            tp_json(['ok' => false, 'error' => 'Veritabanı yok.'], 503);
        }
        $body = tp_read_json_body(16_384);
        $current = (string) ($body['currentPassword'] ?? '');
        $next = (string) ($body['newPassword'] ?? '');
        if (strlen($next) < 8) {
            tp_json(['ok' => false, 'error' => 'Yeni parola en az 8 karakter olmalıdır.'], 400);
        }
        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = ?');
        $stmt->execute([$admin['id']]);
        $row = $stmt->fetch();
        if (!$row || !password_verify($current, (string) $row['password_hash'])) {
            tp_json(['ok' => false, 'error' => 'Mevcut parola hatalı.'], 401);
        }
        $newHash = password_hash($next, PASSWORD_DEFAULT);
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([$newHash, $admin['id']]);
        tp_json(['ok' => true, 'message' => 'Parola güncellendi.']);
    }
}

// ============================================================================
// 5. ADMIN DATASETS & REVISIONS (/api/admin/data/*, /api/admin/revisions/*)
// ============================================================================
if (($parts[0] ?? '') === 'admin') {
    $sub = $parts[1] ?? '';

    // PUT /api/admin/data/{slug}
    if ($sub === 'data' && isset($parts[2]) && ($method === 'PUT' || $method === 'POST')) {
        $admin = tp_require_admin(true);
        $slug = strtolower(trim($parts[2]));
        if (!in_array($slug, ALLOWED_DATASETS, true)) {
            tp_json(['ok' => false, 'error' => 'Geçersiz veri kümesi.'], 400);
        }
        $body = tp_read_json_body(8_388_608);
        $content = $body['content'] ?? null;
        if (is_array($content)) {
            $content = json_encode($content, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
        }
        if (!is_string($content) || trim($content) === '') {
            tp_json(['ok' => false, 'error' => 'Veri içeriği boş olamaz.'], 400);
        }
        $message = tp_sanitize_text($body['message'] ?? '', 240);
        $expectedSha = isset($body['expectedSha']) && $body['expectedSha'] !== '' ? (string) $body['expectedSha'] : null;

        try {
            $saved = tp_save_dataset($slug, $content, $message, $admin['username'], $expectedSha);
            tp_json(['ok' => true, 'content' => $saved]);
        } catch (RuntimeException $e) {
            if (str_starts_with($e->getMessage(), 'CONFLICT:')) {
                tp_json([
                    'ok' => false,
                    'error' => 'Veri siz düzenlerken başka bir oturum tarafından güncellendi. Sayfayı yenileyip tekrar deneyin.',
                    'remoteSha' => substr($e->getMessage(), 9),
                ], 409);
            }
            tp_json(['ok' => false, 'error' => $e->getMessage()], 500);
        } catch (InvalidArgumentException $e) {
            tp_json(['ok' => false, 'error' => $e->getMessage()], 400);
        }
    }

    // GET /api/admin/revisions/{slug} veya GET /api/admin/revisions/{slug}/{id}
    if ($sub === 'revisions' && isset($parts[2]) && $method === 'GET') {
        tp_require_admin(false);
        $pdo = tp_db();
        if (!$pdo) {
            tp_json(['ok' => false, 'error' => 'Veritabanı yok.'], 503);
        }
        $slug = strtolower(trim($parts[2]));
        if (!in_array($slug, ALLOWED_DATASETS, true)) {
            tp_json(['ok' => false, 'error' => 'Geçersiz veri kümesi.'], 400);
        }

        if (isset($parts[3]) && ctype_digit($parts[3])) {
            $stmt = $pdo->prepare('SELECT id, slug, sha, message, payload, author, created_at FROM dataset_revisions WHERE slug = ? AND id = ? LIMIT 1');
            $stmt->execute([$slug, (int) $parts[3]]);
            $row = $stmt->fetch();
            if (!$row) {
                tp_json(['ok' => false, 'error' => 'Sürüm bulunamadı.'], 404);
            }
            tp_json(['ok' => true, 'revision' => $row]);
        }

        $stmt = $pdo->prepare('SELECT id, slug, sha, message, author, created_at FROM dataset_revisions WHERE slug = ? ORDER BY id DESC LIMIT 25');
        $stmt->execute([$slug]);
        tp_json(['ok' => true, 'revisions' => $stmt->fetchAll()]);
    }

    // POST /api/admin/sync/steam
    if ($sub === 'sync' && ($parts[2] ?? '') === 'steam' && $method === 'POST') {
        tp_require_admin(true);
        $res = tp_sync_steam_now(true);
        tp_json($res, $res['ok'] ? 200 : 502);
    }

    // ADMIN BLOG POSTS CRUD (/api/admin/posts[/{id}])
    if ($sub === 'posts') {
        $admin = tp_require_admin($method !== 'GET');
        $pdo = tp_db();
        if (!$pdo) {
            tp_json(['ok' => false, 'error' => 'Veritabanı yok.'], 503);
        }

        if ($method === 'GET') {
            $stmt = $pdo->query('SELECT id, slug, title, excerpt, content_md, cover_image, category, tags_json, status, views, created_at, updated_at, published_at FROM posts ORDER BY COALESCE(published_at, created_at) DESC');
            $rows = $stmt->fetchAll();
            foreach ($rows as &$r) {
                $r['tags'] = json_decode((string) ($r['tags_json'] ?? '[]'), true) ?: [];
                unset($r['tags_json']);
            }
            tp_json(['ok' => true, 'posts' => $rows]);
        }

        if ($method === 'POST') {
            $b = tp_read_json_body(2_097_152);
            $title = tp_sanitize_text($b['title'] ?? '', 200);
            $contentMd = trim((string) ($b['content_md'] ?? ''));
            if ($title === '' || $contentMd === '') {
                tp_json(['ok' => false, 'error' => 'Başlık ve içerik zorunludur.'], 400);
            }
            $slug = tp_slugify((string) ($b['slug'] ?? '') ?: $title);
            $excerpt = tp_sanitize_text($b['excerpt'] ?? '', 400);
            if ($excerpt === '') {
                $excerpt = tp_sanitize_text(strip_tags(preg_replace('/[#*_`>\[\]()]/', '', $contentMd)), 200);
            }
            $cover = tp_sanitize_url($b['cover_image'] ?? '');
            $category = tp_sanitize_text($b['category'] ?? 'Genel', 64) ?: 'Genel';
            $tags = array_values(array_filter(array_map(fn($t) => tp_sanitize_text((string) $t, 32), is_array($b['tags'] ?? null) ? $b['tags'] : [])));
            $status = ($b['status'] ?? 'published') === 'draft' ? 'draft' : 'published';
            $pubAt = $status === 'published' ? date('Y-m-d H:i:s') : null;

            $stmt = $pdo->prepare(
                'INSERT INTO posts (slug, title, excerpt, content_md, cover_image, category, tags_json, status, published_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            try {
                $stmt->execute([$slug, $title, $excerpt, $contentMd, $cover, $category, json_encode($tags, JSON_UNESCAPED_UNICODE), $status, $pubAt]);
            } catch (PDOException $e) {
                if ((int) $e->errorInfo[1] === 1062) {
                    $slug .= '-' . substr((string) time(), -4);
                    $stmt->execute([$slug, $title, $excerpt, $contentMd, $cover, $category, json_encode($tags, JSON_UNESCAPED_UNICODE), $status, $pubAt]);
                } else {
                    throw $e;
                }
            }
            tp_json(['ok' => true, 'id' => (int) $pdo->lastInsertId(), 'slug' => $slug], 201);
        }

        if ($method === 'PUT' && isset($parts[2]) && ctype_digit($parts[2])) {
            $id = (int) $parts[2];
            $b = tp_read_json_body(2_097_152);
            $title = tp_sanitize_text($b['title'] ?? '', 200);
            $contentMd = trim((string) ($b['content_md'] ?? ''));
            if ($title === '' || $contentMd === '') {
                tp_json(['ok' => false, 'error' => 'Başlık ve içerik zorunludur.'], 400);
            }
            $slug = tp_slugify((string) ($b['slug'] ?? '') ?: $title);
            $excerpt = tp_sanitize_text($b['excerpt'] ?? '', 400);
            $cover = tp_sanitize_url($b['cover_image'] ?? '');
            $category = tp_sanitize_text($b['category'] ?? 'Genel', 64) ?: 'Genel';
            $tags = array_values(array_filter(array_map(fn($t) => tp_sanitize_text((string) $t, 32), is_array($b['tags'] ?? null) ? $b['tags'] : [])));
            $status = ($b['status'] ?? 'published') === 'draft' ? 'draft' : 'published';

            $stmt = $pdo->prepare(
                "UPDATE posts
                 SET slug = ?, title = ?, excerpt = ?, content_md = ?, cover_image = ?, category = ?, tags_json = ?, status = ?,
                     published_at = CASE WHEN ? = 'published' AND published_at IS NULL THEN NOW() ELSE published_at END
                 WHERE id = ?"
            );
            $stmt->execute([$slug, $title, $excerpt, $contentMd, $cover, $category, json_encode($tags, JSON_UNESCAPED_UNICODE), $status, $status, $id]);
            tp_json(['ok' => true, 'id' => $id, 'slug' => $slug]);
        }

        if ($method === 'DELETE' && isset($parts[2]) && ctype_digit($parts[2])) {
            $pdo->prepare('DELETE FROM posts WHERE id = ?')->execute([(int) $parts[2]]);
            tp_json(['ok' => true]);
        }
    }

    // ADMIN COMMENTS MODERATION (/api/admin/comments[/{id}])
    if ($sub === 'comments') {
        tp_require_admin($method !== 'GET');
        $pdo = tp_db();
        if (!$pdo) {
            tp_json(['ok' => false, 'error' => 'Veritabanı yok.'], 503);
        }

        if ($method === 'GET') {
            $stmt = $pdo->query('SELECT id, target_type, target_id, author_name, author_url, content, status, created_at FROM comments ORDER BY id DESC LIMIT 100');
            tp_json(['ok' => true, 'comments' => $stmt->fetchAll()]);
        }

        if (($method === 'PATCH' || $method === 'PUT') && isset($parts[2]) && ctype_digit($parts[2])) {
            $b = tp_read_json_body(8_192);
            $status = in_array($b['status'] ?? '', ['approved', 'pending', 'spam'], true) ? $b['status'] : 'approved';
            $pdo->prepare('UPDATE comments SET status = ? WHERE id = ?')->execute([$status, (int) $parts[2]]);
            tp_json(['ok' => true]);
        }

        if ($method === 'DELETE' && isset($parts[2]) && ctype_digit($parts[2])) {
            $pdo->prepare('DELETE FROM comments WHERE id = ?')->execute([(int) $parts[2]]);
            tp_json(['ok' => true]);
        }
    }
}

// ============================================================================
// 6. PUBLIC BLOG POSTS (/api/posts, /api/posts/{slug})
// ============================================================================
if (($parts[0] ?? '') === 'posts' && $method === 'GET') {
    $pdo = tp_db();
    if (!$pdo) {
        tp_json(['ok' => true, 'posts' => [], 'db' => false]);
    }

    if (isset($parts[1]) && $parts[1] !== '') {
        $slug = tp_slugify($parts[1]);
        $stmt = $pdo->prepare("SELECT id, slug, title, excerpt, content_md, cover_image, category, tags_json, views, created_at, updated_at, published_at FROM posts WHERE slug = ? AND status = 'published' LIMIT 1");
        $stmt->execute([$slug]);
        $post = $stmt->fetch();
        if (!$post) {
            tp_json(['ok' => false, 'error' => 'Yazı bulunamadı.'], 404);
        }
        $pdo->prepare('UPDATE posts SET views = views + 1 WHERE id = ?')->execute([$post['id']]);
        $post['views'] = (int) $post['views'] + 1;
        $post['tags'] = json_decode((string) ($post['tags_json'] ?? '[]'), true) ?: [];
        unset($post['tags_json']);
        tp_json(['ok' => true, 'post' => $post]);
    }

    $category = tp_sanitize_text($_GET['category'] ?? '', 64);
    if ($category !== '') {
        $stmt = $pdo->prepare("SELECT id, slug, title, excerpt, cover_image, category, tags_json, views, published_at, created_at FROM posts WHERE status = 'published' AND category = ? ORDER BY COALESCE(published_at, created_at) DESC LIMIT 50");
        $stmt->execute([$category]);
    } else {
        $stmt = $pdo->query("SELECT id, slug, title, excerpt, cover_image, category, tags_json, views, published_at, created_at FROM posts WHERE status = 'published' ORDER BY COALESCE(published_at, created_at) DESC LIMIT 50");
    }
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['tags'] = json_decode((string) ($r['tags_json'] ?? '[]'), true) ?: [];
        unset($r['tags_json']);
    }
    tp_json(['ok' => true, 'posts' => $rows]);
}

// ============================================================================
// 7. PUBLIC COMMENTS & GUESTBOOK (/api/comments)
// ============================================================================
if ($route === 'comments') {
    $pdo = tp_db();
    if (!$pdo) {
        tp_json(['ok' => true, 'comments' => [], 'db' => false]);
    }

    if ($method === 'GET') {
        $type = tp_sanitize_text($_GET['type'] ?? 'guestbook', 32) ?: 'guestbook';
        $targetId = tp_sanitize_text($_GET['id'] ?? 'main', 120) ?: 'main';
        $stmt = $pdo->prepare(
            "SELECT id, author_name, author_url, content, created_at
             FROM comments
             WHERE target_type = ? AND target_id = ? AND status = 'approved'
             ORDER BY id DESC LIMIT 100"
        );
        $stmt->execute([$type, $targetId]);
        tp_json(['ok' => true, 'comments' => $stmt->fetchAll()]);
    }

    if ($method === 'POST') {
        $b = tp_read_json_body(32_768);
        // Honeypot spam tuzağı
        if (!empty($b['website_hp'])) {
            tp_json(['ok' => true, 'status' => 'approved'], 201);
        }

        $type = tp_sanitize_text($b['target_type'] ?? 'guestbook', 32) ?: 'guestbook';
        $targetId = tp_sanitize_text($b['target_id'] ?? 'main', 120) ?: 'main';
        $author = tp_sanitize_text($b['author_name'] ?? '', 60);
        $authorUrl = tp_sanitize_url($b['author_url'] ?? '');
        $content = tp_sanitize_text($b['content'] ?? '', 1200);

        if (mb_strlen($author, 'UTF-8') < 2) {
            tp_json(['ok' => false, 'error' => 'İsim en az 2 karakter olmalıdır.'], 400);
        }
        if (mb_strlen($content, 'UTF-8') < 3) {
            tp_json(['ok' => false, 'error' => 'Mesaj çok kısa.'], 400);
        }

        // Rate limit: 10 dakikada en fazla 4 yorum
        $ipHash = tp_ip_hash('comment');
        $rl = $pdo->prepare('SELECT COUNT(*) FROM comments WHERE ip_hash = ? AND created_at >= (NOW() - INTERVAL 10 MINUTE)');
        $rl->execute([$ipHash]);
        if ((int) $rl->fetchColumn() >= 4) {
            tp_json(['ok' => false, 'error' => 'Çok hızlı mesaj gönderiyorsunuz. Lütfen birkaç dakika bekleyin.'], 429);
        }

        $defaultStatus = tp_config('comments_default_status', 'approved') === 'pending' ? 'pending' : 'approved';
        $stmt = $pdo->prepare(
            'INSERT INTO comments (target_type, target_id, author_name, author_url, content, ip_hash, status)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$type, $targetId, $author, $authorUrl, $content, $ipHash, $defaultStatus]);

        tp_json([
            'ok' => true,
            'id' => (int) $pdo->lastInsertId(),
            'status' => $defaultStatus,
            'comment' => [
                'id' => (int) $pdo->lastInsertId(),
                'author_name' => $author,
                'author_url' => $authorUrl,
                'content' => $content,
                'created_at' => date('Y-m-d H:i:s'),
            ],
        ], 201);
    }
}

// ============================================================================
// 8. PUBLIC REACTIONS (/api/reactions)
// ============================================================================
if ($route === 'reactions') {
    $pdo = tp_db();
    if (!$pdo) {
        tp_json(['ok' => true, 'counts' => [], 'mine' => []]);
    }

    if ($method === 'GET') {
        $type = tp_sanitize_text($_GET['type'] ?? 'post', 32) ?: 'post';
        $targetId = tp_sanitize_text($_GET['id'] ?? 'home', 120) ?: 'home';
        $vHash = tp_visitor_hash();

        $cStmt = $pdo->prepare('SELECT emoji, COUNT(*) AS cnt FROM reactions WHERE target_type = ? AND target_id = ? GROUP BY emoji');
        $cStmt->execute([$type, $targetId]);
        $counts = [];
        foreach ($cStmt->fetchAll() as $r) {
            $counts[$r['emoji']] = (int) $r['cnt'];
        }

        $mStmt = $pdo->prepare('SELECT emoji FROM reactions WHERE target_type = ? AND target_id = ? AND visitor_hash = ?');
        $mStmt->execute([$type, $targetId, $vHash]);
        $mine = array_column($mStmt->fetchAll(), 'emoji');

        tp_json(['ok' => true, 'counts' => $counts, 'mine' => $mine]);
    }

    if ($method === 'POST') {
        $b = tp_read_json_body(4_096);
        $type = tp_sanitize_text($b['target_type'] ?? 'post', 32) ?: 'post';
        $targetId = tp_sanitize_text($b['target_id'] ?? 'home', 120) ?: 'home';
        $emoji = (string) ($b['emoji'] ?? '');
        if (!in_array($emoji, ALLOWED_EMOJIS, true)) {
            tp_json(['ok' => false, 'error' => 'Geçersiz tepki.'], 400);
        }

        $vHash = tp_visitor_hash();
        $chk = $pdo->prepare('SELECT id FROM reactions WHERE target_type = ? AND target_id = ? AND emoji = ? AND visitor_hash = ? LIMIT 1');
        $chk->execute([$type, $targetId, $emoji, $vHash]);
        $existingId = $chk->fetchColumn();

        if ($existingId) {
            $pdo->prepare('DELETE FROM reactions WHERE id = ?')->execute([$existingId]);
            $toggled = false;
        } else {
            $pdo->prepare('INSERT IGNORE INTO reactions (target_type, target_id, emoji, visitor_hash) VALUES (?, ?, ?, ?)')->execute([$type, $targetId, $emoji, $vHash]);
            $toggled = true;
        }

        $cStmt = $pdo->prepare('SELECT emoji, COUNT(*) AS cnt FROM reactions WHERE target_type = ? AND target_id = ? GROUP BY emoji');
        $cStmt->execute([$type, $targetId]);
        $counts = [];
        foreach ($cStmt->fetchAll() as $r) {
            $counts[$r['emoji']] = (int) $r['cnt'];
        }
        tp_json(['ok' => true, 'active' => $toggled, 'counts' => $counts]);
    }
}

// ============================================================================
// 9. LIGHTWEIGHT ANALYTICS (/api/analytics/hit, /api/analytics/summary)
// ============================================================================
if (($parts[0] ?? '') === 'analytics') {
    $pdo = tp_db();
    if (!$pdo) {
        tp_json(['ok' => true, 'totalViews' => 0, 'todayViews' => 0]);
    }

    if (($parts[1] ?? '') === 'hit' && $method === 'POST') {
        $b = tp_read_json_body(4_096);
        $path = '/' . ltrim(tp_sanitize_text($b['path'] ?? '/', 160), '/');
        if (str_starts_with($path, '/admin')) {
            tp_json(['ok' => true, 'skipped' => true]);
        }
        $pdo->prepare(
            'INSERT INTO page_views (path, view_date, views) VALUES (?, CURDATE(), 1)
             ON DUPLICATE KEY UPDATE views = views + 1'
        )->execute([$path]);
        tp_json(['ok' => true]);
    }

    if (($parts[1] ?? '') === 'summary' && $method === 'GET') {
        $total = (int) $pdo->query('SELECT COALESCE(SUM(views), 0) FROM page_views')->fetchColumn();
        $today = (int) $pdo->query('SELECT COALESCE(SUM(views), 0) FROM page_views WHERE view_date = CURDATE()')->fetchColumn();
        $last7 = (int) $pdo->query('SELECT COALESCE(SUM(views), 0) FROM page_views WHERE view_date >= (CURDATE() - INTERVAL 6 DAY)')->fetchColumn();

        $topPages = [];
        if (tp_current_admin() !== null) {
            $topPages = $pdo->query('SELECT path, SUM(views) AS views FROM page_views GROUP BY path ORDER BY views DESC LIMIT 15')->fetchAll();
        }
        tp_json([
            'ok' => true,
            'totalViews' => $total,
            'todayViews' => $today,
            'last7DaysViews' => $last7,
            'topPages' => $topPages,
        ]);
    }
}

tp_json(['ok' => false, 'error' => 'API uç noktası bulunamadı.', 'route' => $route], 404);
