<?php
// Shared by api.php and auth.php: finds the database settings, connects through PDO, and offers out()/all()/split_tabs().
// Works with SQLite, MariaDB or MySQL. See docs/DATABASES.md.
declare(strict_types=1);

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(403); exit; }

$root = dirname(__DIR__);
$cfgFile = is_file($root . '/librarycraft.server.php') ? $root . '/librarycraft.server.php'
    : (is_file(__DIR__ . '/config.php') ? __DIR__ . '/config.php' : __DIR__ . '/config.sample.php');
$cfg = require $cfgFile;

function out($data, int $code = 200, int $cache = 0): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header($cache ? "Cache-Control: public, max-age=$cache" : 'Cache-Control: no-store');
    if (function_exists('ob_gzhandler') && !ini_get('zlib.output_compression')) ob_start('ob_gzhandler');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

try {
    $opt = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_NUM];
    $dsn = (string)($cfg['dsn'] ?? '');
    if (strpos($dsn, 'sqlite:') === 0) {
        $path = substr($dsn, 7);
        if ($path !== '' && $path[0] !== '/' && !preg_match('~^[A-Za-z]:[\\\\/]~', $path)) $path = (basename($cfgFile) === 'librarycraft.server.php' ? $root : __DIR__) . '/' . $path;
        $pdo = new PDO('sqlite:' . $path, null, null, $opt);
        $driver = 'SQLite';
    } else {
        $pdo = new PDO($dsn, (string)($cfg['user'] ?? ''), (string)($cfg['pass'] ?? ''), $opt);
        $driver = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? 'MariaDB/MySQL' : $pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
    }
} catch (Throwable $e) {
    // Never echo the exception: it can contain the DSN or credentials.
    error_log('LibraryCraft API: database connection failed');
    $res = ['error' => 'database unavailable'];
    if (!empty($cfg['debug'])) {
        $res['debug'] = str_replace((string)($cfg['pass'] ?? "\0"), '***', $e->getMessage());
        $res['drivers'] = PDO::getAvailableDrivers();
    }
    out($res, 503);
}

function all(PDO $pdo, string $sql, array $args = []): array {
    $st = $pdo->prepare($sql);
    $st->execute($args);
    return $st->fetchAll();
}

function split_tabs(string $s): array { return $s === '' ? [] : explode("\t", $s); }

