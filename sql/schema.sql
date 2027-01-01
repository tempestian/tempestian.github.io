-- ============================================================================
-- TEMPESTIAN.COM — MySQL 8 / MariaDB Veritabanı Şeması
-- ============================================================================
SET NAMES utf8mb4;
SET time_zone = '+03:00';

-- 1. Yönetici Kullanıcıları
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'editor') NOT NULL DEFAULT 'admin',
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Giriş Deneme Koruması (Brute-Force Rate Limit)
CREATE TABLE IF NOT EXISTS login_attempts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ip_hash CHAR(64) NOT NULL,
  attempted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_login_attempts_ip_time (ip_hash, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Dinamik Veri Kümeleri (anime, series, movies, books, manga, projects, sections, overrides, tensura-watch-order, steam-status)
CREATE TABLE IF NOT EXISTS datasets (
  slug VARCHAR(64) NOT NULL PRIMARY KEY,
  payload LONGTEXT NOT NULL,
  sha CHAR(40) NOT NULL,
  schema_version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by VARCHAR(64) NOT NULL DEFAULT 'system',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Veri Kümesi Sürüm Geçmişi (Anlık Geri Alma / Rollback)
CREATE TABLE IF NOT EXISTS dataset_revisions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(64) NOT NULL,
  sha CHAR(40) NOT NULL,
  message VARCHAR(255) NOT NULL DEFAULT '',
  payload LONGTEXT NOT NULL,
  author VARCHAR(64) NOT NULL DEFAULT 'admin',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_revisions_slug_created (slug, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Yazılar & İncelemeler (Blog)
CREATE TABLE IF NOT EXISTS posts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(140) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  excerpt VARCHAR(400) NOT NULL DEFAULT '',
  content_md MEDIUMTEXT NOT NULL,
  cover_image VARCHAR(500) NOT NULL DEFAULT '',
  category VARCHAR(64) NOT NULL DEFAULT 'Genel',
  tags_json TEXT NULL,
  status ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  views INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  published_at DATETIME NULL,
  INDEX idx_posts_status_pub (status, published_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Ziyaretçi Yorumları & Ziyaretçi Defteri
CREATE TABLE IF NOT EXISTS comments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  target_type VARCHAR(32) NOT NULL DEFAULT 'guestbook',
  target_id VARCHAR(120) NOT NULL DEFAULT 'main',
  author_name VARCHAR(80) NOT NULL,
  author_url VARCHAR(255) NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  ip_hash CHAR(64) NOT NULL,
  status ENUM('approved', 'pending', 'spam') NOT NULL DEFAULT 'approved',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_comments_target (target_type, target_id, status, created_at),
  INDEX idx_comments_ip_time (ip_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Tepkiler / Beğeniler
CREATE TABLE IF NOT EXISTS reactions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  target_type VARCHAR(32) NOT NULL,
  target_id VARCHAR(120) NOT NULL,
  emoji VARCHAR(16) NOT NULL,
  visitor_hash CHAR(64) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_reaction (target_type, target_id, emoji, visitor_hash),
  INDEX idx_reactions_target (target_type, target_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Gizlilik Dostu Sayfa Görüntülenme İstatistikleri
CREATE TABLE IF NOT EXISTS page_views (
  path VARCHAR(180) NOT NULL,
  view_date DATE NOT NULL,
  views INT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (path, view_date),
  INDEX idx_page_views_date (view_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
