<?php
// LibraryCraft read-only API. Works with SQLite, MariaDB or MySQL through PDO. See docs/DATABASES.md.
declare(strict_types=1);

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

$action = (string)($_GET['action'] ?? 'info');

try {
    if ($action === 'info') {
        $n = (int)all($pdo, 'SELECT COUNT(*) FROM words')[0][0];
        out(['ok' => true, 'db' => $driver, 'words' => $n]);
    }

    if ($action === 'index') {
        // Streamed: the index has over a million words, so it is never held in memory as a whole.
        if ($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql') $pdo->setAttribute(PDO::MYSQL_ATTR_USE_BUFFERED_QUERY, false);
        set_time_limit(300);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: public, max-age=300');
        if (function_exists('ob_gzhandler') && !ini_get('zlib.output_compression')) ob_start('ob_gzhandler');
        $flush = function () { if (ob_get_level()) ob_flush(); flush(); };
        $jf = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE;
        echo '{"words":"';
        $st = $pdo->query('SELECT word, flags FROM words ORDER BY word');
        $n = 0; $fl = '';
        while ($r = $st->fetch(PDO::FETCH_NUM)) {
            echo ($n ? '\n' : '') . substr(json_encode($r[0], $jf), 1, -1);
            $cp = 48 + (int)$r[1];
            $fl .= $cp < 128 ? chr($cp) : chr(0xC0 | ($cp >> 6)) . chr(0x80 | ($cp & 63));
            if ((++$n & 8191) === 0) $flush();
        }
        $st->closeCursor();
        echo '","flags":' . json_encode($fl, $jf);
        echo ',"splits":[],"stats":{"words":' . $n . '}}';
        exit;
    }

    if ($action === 'lists') {
        $res = ['ox3' => [], 'ox5' => [], 'lm' => [], 'opw' => [], 'ops' => []];
        foreach (all($pdo, 'SELECT word, list, level FROM wordlists ORDER BY word') as [$w, $l, $lv]) {
            if (!isset($res[$l])) continue;
            foreach ($l === 'lm' ? explode(',', $lv) : [$lv] as $lvl) $res[$l][$lvl][] = $w;
        }
        foreach ($res as $k => $by) {
            if ($k === 'opw' || $k === 'ops') uksort($by, fn($a, $b) => (int)$a <=> (int)$b); else ksort($by);
            $res[$k] = (object)$by;
        }
        out($res, 200, 300);
    }

    if ($action === 'entry') {
        $w = (string)($_GET['word'] ?? '');
        if ($w === '' || strlen($w) > 190) out(['error' => 'bad word'], 400);
        $head = all($pdo, 'SELECT head FROM words WHERE word = ?', [$w]);
        if (!$head) out(null, 404);
        $e = [];
        if ($head[0][0] !== '') $e['h'] = $head[0][0];
        $x = all($pdo, 'SELECT wtype, def FROM webster WHERE word = ?', [$w]); if ($x) $e['w'] = $x;
        $x = all($pdo, 'SELECT def, etym FROM oxford WHERE word = ?', [$w]); if ($x) $e['o'] = $x;
        $x = all($pdo, 'SELECT pos, synonyms, gloss, ant FROM senses WHERE word = ? ORDER BY sense', [$w]);
        if ($x) $e['t'] = array_map(fn($r) => array_merge([$r[0], split_tabs($r[1]), split_tabs($r[2])], $r[3] !== '' ? [split_tabs($r[3])] : []), $x);
        $x = all($pdo, 'SELECT pos, synonyms, ant FROM roget WHERE word = ?', [$w]);
        if ($x) $e['r'] = array_map(fn($r) => [$r[0], split_tabs($r[1]), split_tabs($r[2])], $x);
        $x = all($pdo, 'SELECT pos, glosses, syn, ant, ipa, etym FROM wiktionary WHERE word = ?', [$w]);
        if ($x) $e['x'] = array_map(fn($r) => [$r[0], split_tabs($r[1]), split_tabs($r[2]), split_tabs($r[3]), $r[4], $r[5]], $x);
        $x = all($pdo, 'SELECT def FROM modern WHERE word = ?', [$w]); if ($x) $e['g'] = array_column($x, 0);
        foreach (all($pdo, 'SELECT kind, terms FROM moby WHERE word = ?', [$w]) as [$kind, $terms]) $e[$kind === 'root' ? 'm' : 'mr'] = split_tabs($terms);
        $l = [];
        foreach (all($pdo, 'SELECT list, level FROM wordlists WHERE word = ?', [$w]) as [$list, $lv]) {
            $l[$list] = $list === 'lm' ? explode(',', $lv) : (($list === 'opw' || $list === 'ops') ? (int)$lv : $lv);
        }
        if ($l) $e['l'] = $l;
        if (!$e) $e['v'] = 1;
        out($e, 200, 3600);
    }

    out(['error' => 'unknown action'], 400);
} catch (Throwable $e) {
    error_log('LibraryCraft API: query failed');
    out(['error' => 'query failed'], 500);
}
