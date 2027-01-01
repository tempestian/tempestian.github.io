<?php
declare(strict_types=1);

/**
 * Tempestian.com — Sunucu Yapılandırma Şablonu
 *
 * Kurulum sihirbazı (setup.php) bu dosyayı otomatik olarak app/config.php
 * adıyla oluşturur. Elle kurmak isterseniz bu dosyayı app/config.php olarak
 * kopyalayıp cPanel MySQL bilgilerinizi girin.
 */
return [
    'env' => 'production',
    'site_url' => 'https://tempestian.com',
    'timezone' => 'Europe/Istanbul',

    // Netlen cPanel MySQL bilgileri
    'db' => [
        'host' => 'localhost',
        'port' => 3306,
        'name' => 'tempesti_main',
        'user' => 'tempesti_user',
        'pass' => 'BURAYA_GUCLU_DB_SIFRESI',
        'charset' => 'utf8mb4',
    ],

    // Güvenlik & Oturum
    'app_secret' => 'BURAYA_64_KARAKTERLIK_RASTGELE_HEX_ANAHTAR',
    'cron_secret' => 'BURAYA_CRON_GIZLI_ANAHTARI',

    // Harici API Entegrasyonları (Sunucuda gizli tutulur)
    'steam' => [
        'steam_id' => '76561199415059525',
        'api_key' => '', // Opsiyonel: Steam Web API anahtarı (boşsa herkese açık XML kullanılır)
        'cache_ttl' => 300, // 5 dakika
    ],
    'anilist' => [
        'username' => 'TurkTempestian',
    ],

    // Yorum ayarları: 'approved' (anında yayında) veya 'pending' (admin onaylı)
    'comments_default_status' => 'approved',
];
