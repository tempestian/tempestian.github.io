<?php
declare(strict_types=1);

/**
 * Tempestian.com — cPanel Cron Job: Canlı Steam Senkronu
 *
 * cPanel Cron komutu (her 5 dakikada bir):
 *   *\/5 * * * * /usr/local/bin/php /home/tempesti/public_html/cron/sync-steam.php >/dev/null 2>&1
 */

require_once dirname(__DIR__) . '/app/sync_steam.php';

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only');
}

$res = tp_sync_steam_now(true);
echo json_encode($res, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . PHP_EOL;
exit(!empty($res['ok']) ? 0 : 1);
