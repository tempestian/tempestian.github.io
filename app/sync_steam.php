<?php
declare(strict_types=1);

/**
 * Tempestian.com — Sunucu Tarafı Canlı Steam Telemetri Senkronu
 * Steam Web API anahtarı varsa onu, yoksa Steam Community XML profilini kullanır.
 */

require_once __DIR__ . '/bootstrap.php';

function tp_sync_steam_now(bool $force = false): array
{
    $steamId = (string) tp_config('steam.steam_id', '76561199415059525');
    $apiKey = (string) tp_config('steam.api_key', '');
    $ttl = (int) tp_config('steam.cache_ttl', 300);

    $existing = tp_get_dataset('steam-status');
    $prevData = [];
    if ($existing && !empty($existing['payload'])) {
        $decoded = json_decode($existing['payload'], true);
        if (is_array($decoded)) {
            $prevData = $decoded;
            if (!$force && !empty($decoded['updatedAt'])) {
                $age = time() - (int) strtotime((string) $decoded['updatedAt']);
                if ($age >= 0 && $age < $ttl) {
                    return ['ok' => true, 'cached' => true, 'data' => $decoded];
                }
            }
        }
    }

    $result = [
        'steamId' => $steamId,
        'personaName' => $prevData['personaName'] ?? 'Tempestian',
        'avatar' => $prevData['avatar'] ?? '',
        'onlineState' => 'offline',
        'stateMessage' => 'Offline',
        'inGame' => null,
        'recentGames' => $prevData['recentGames'] ?? [],
        'profileUrl' => "https://steamcommunity.com/profiles/{$steamId}/",
        'updatedAt' => gmdate('Y-m-d\TH:i:s.000\Z'),
    ];

    $fetched = false;

    // 1) Steam Web API (API anahtarı varsa en doğru ve hızlı kaynak)
    if ($apiKey !== '') {
        $summaryUrl = sprintf(
            'https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=%s&steamids=%s',
            urlencode($apiKey),
            urlencode($steamId)
        );
        $res = tp_http_request($summaryUrl, ['timeout' => 10]);
        if ($res['ok']) {
            $json = json_decode($res['body'], true);
            $player = $json['response']['players'][0] ?? null;
            if (is_array($player)) {
                $fetched = true;
                $result['personaName'] = (string) ($player['personaname'] ?? $result['personaName']);
                $result['avatar'] = (string) ($player['avatarfull'] ?? $result['avatar']);
                $stateCode = (int) ($player['personastate'] ?? 0);
                $stateMap = [
                    0 => ['offline', 'Offline'],
                    1 => ['online', 'Online'],
                    2 => ['online', 'Busy'],
                    3 => ['online', 'Away'],
                    4 => ['online', 'Snooze'],
                    5 => ['online', 'Looking to trade'],
                    6 => ['online', 'Looking to play'],
                ];
                [$onlineState, $stateMessage] = $stateMap[$stateCode] ?? ['offline', 'Offline'];
                $result['onlineState'] = $onlineState;
                $result['stateMessage'] = $stateMessage;

                if (!empty($player['gameextrainfo'])) {
                    $gameId = (string) ($player['gameid'] ?? '');
                    $result['onlineState'] = 'in-game';
                    $result['stateMessage'] = 'In-Game: ' . (string) $player['gameextrainfo'];
                    $result['inGame'] = [
                        'appid' => $gameId,
                        'name' => (string) $player['gameextrainfo'],
                        'header' => $gameId !== '' ? "https://cdn.cloudflare.steamstatic.com/steam/apps/{$gameId}/header.jpg" : '',
                    ];
                }
            }
        }

        // Son oynanan oyunlar
        $recentUrl = sprintf(
            'https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v1/?key=%s&steamid=%s&count=6',
            urlencode($apiKey),
            urlencode($steamId)
        );
        $recRes = tp_http_request($recentUrl, ['timeout' => 10]);
        if ($recRes['ok']) {
            $recJson = json_decode($recRes['body'], true);
            $games = $recJson['response']['games'] ?? null;
            if (is_array($games) && count($games) > 0) {
                $recentList = [];
                foreach (array_slice($games, 0, 6) as $g) {
                    $appid = (string) ($g['appid'] ?? '');
                    if ($appid === '') {
                        continue;
                    }
                    $recentList[] = [
                        'appid' => $appid,
                        'name' => (string) ($g['name'] ?? 'Bilinmeyen Oyun'),
                        'playtime2Weeks' => (int) ($g['playtime_2weeks'] ?? 0),
                        'playtimeForever' => (int) ($g['playtime_forever'] ?? 0),
                        'header' => "https://cdn.cloudflare.steamstatic.com/steam/apps/{$appid}/header.jpg",
                    ];
                }
                if (count($recentList) > 0) {
                    $result['recentGames'] = $recentList;
                }
            }
        }
    }

    // 2) Fallback: Herkese açık Steam Community XML profili
    if (!$fetched) {
        $xmlRes = tp_http_request("https://steamcommunity.com/profiles/{$steamId}/?xml=1", ['timeout' => 10]);
        if ($xmlRes['ok'] && str_contains($xmlRes['body'], '<profile>')) {
            $prevErrors = libxml_use_internal_errors(true);
            $xml = simplexml_load_string($xmlRes['body'], 'SimpleXMLElement', LIBXML_NOCDATA);
            libxml_clear_errors();
            libxml_use_internal_errors($prevErrors);

            if ($xml !== false) {
                $fetched = true;
                $result['personaName'] = trim((string) ($xml->steamID ?? $result['personaName']));
                $result['avatar'] = trim((string) ($xml->avatarFull ?? $result['avatar']));
                $onlineState = trim((string) ($xml->onlineState ?? 'offline'));
                $stateMsg = strip_tags(trim((string) ($xml->stateMessage ?? 'Offline')));
                $result['onlineState'] = $onlineState;
                $result['stateMessage'] = $stateMsg;

                if ($onlineState === 'in-game' && isset($xml->inGameInfo)) {
                    $gameName = trim((string) ($xml->inGameInfo->gameName ?? ''));
                    $gameLink = trim((string) ($xml->inGameInfo->gameLink ?? ''));
                    $appid = '';
                    if (preg_match('#/app/(\d+)#', $gameLink, $m)) {
                        $appid = $m[1];
                    }
                    if ($gameName !== '') {
                        $result['inGame'] = [
                            'appid' => $appid,
                            'name' => $gameName,
                            'header' => $appid !== '' ? "https://cdn.cloudflare.steamstatic.com/steam/apps/{$appid}/header.jpg" : '',
                        ];
                    }
                }

                if (isset($xml->mostPlayedGames->mostPlayedGame)) {
                    $recentList = [];
                    foreach ($xml->mostPlayedGames->mostPlayedGame as $g) {
                        $name = trim((string) ($g->gameName ?? ''));
                        $link = trim((string) ($g->gameLink ?? ''));
                        $appid = '';
                        if (preg_match('#/app/(\d+)#', $link, $m)) {
                            $appid = $m[1];
                        }
                        if ($name !== '' && $appid !== '') {
                            $recentList[] = [
                                'appid' => $appid,
                                'name' => $name,
                                'header' => "https://cdn.cloudflare.steamstatic.com/steam/apps/{$appid}/header.jpg",
                            ];
                        }
                    }
                    if (count($recentList) > 0) {
                        $result['recentGames'] = array_slice($recentList, 0, 6);
                    }
                }
            }
        }
    }

    if (!$fetched) {
        return ['ok' => false, 'cached' => true, 'error' => 'Steam sunucusuna erişilemedi.', 'data' => $prevData ?: $result];
    }

    $jsonPayload = json_encode($result, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n";
    if (tp_db() !== null) {
        tp_save_dataset('steam-status', $jsonPayload, 'Steam canlı telemetri senkronu', 'cron');
    } elseif (is_dir(TEMPESTIAN_DATA) && is_writable(TEMPESTIAN_DATA)) {
        @file_put_contents(TEMPESTIAN_DATA . '/steam-status.json', $jsonPayload, LOCK_EX);
    }

    return ['ok' => true, 'cached' => false, 'data' => $result];
}
