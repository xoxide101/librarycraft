<?php
// LibraryCraft export: streams the database (everything, or one section) as SQL, CSV or JSON Lines, optionally gzipped.
//   export.php?action=list                          sections with row counts (JSON)
//   export.php?action=table&name=wiktionary&format=csv|sql|jsonl[&gz=1]
//   export.php?action=all[&gz=0]                    the whole database as one SQL file (gzipped by default)
// Once an admin account has been claimed, only a signed-in admin may export. Accounts and password hashes are never exported.
declare(strict_types=1);

require __DIR__ . '/db.php';

const EXPORT_SECTIONS = [
    ['words', 'Headwords', 'Every headword with its source flags'],
    ['webster', 'Webster 1913', 'Definitions'],
    ['oxford', 'Concise Oxford', 'Definitions (private copy)'],
    ['senses', 'WordNet senses', 'Synonym sets and meanings'],
    ['modern', 'Specialist terms', 'Technical and environmental glossary'],
    ['wordlists', 'Word lists', 'Oxford 3000/5000, Longman, OPAL'],
    ['moby', 'Moby thesaurus', 'Related words'],
    ['roget', 'Roget\'s thesaurus', 'Headwords with meaning hints (private copy)'],
    ['roget_concepts', 'Roget concepts', 'The 837 numbered concepts and their words'],
    ['wiktionary', 'Wiktionary', 'Definitions, synonyms, origins'],
    ['pron', 'Pronunciations', 'IPA, respelling and syllables'],
    ['ref_terms', 'Reference terms', 'Chat, slang, email, social, gaming, computing'],
    ['ref_emoji', 'Emoji', 'Names, groups and notes'],
    ['ref_urban', 'Urban slang', 'Top definitions (private copy)'],
    ['meta', 'Build info', 'Version and counts'],
    ['user_records', 'My records', 'Definitions and notes saved on the server'],
];

$secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
$base = rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/'))), '/');
session_name('lcsess');
session_set_cookie_params(['lifetime' => 0, 'path' => $base === '' ? '/' : $base, 'httponly' => true, 'samesite' => 'Lax', 'secure' => $secure]);
session_start();
session_write_close();

function deny(string $msg, int $code): void { http_response_code($code); header('Content-Type: text/plain; charset=utf-8'); echo $msg; exit; }

try { $claimed = (int)all($pdo, 'SELECT COUNT(*) FROM users')[0][0] > 0; } catch (Throwable $e) { $claimed = false; }
if ($claimed) {
    $ok = false;
    if (!empty($_SESSION['uid'])) {
        $r = all($pdo, 'SELECT role, pw_version, active FROM users WHERE id = ?', [(int)$_SESSION['uid']]);
        $ok = $r && $r[0][0] === 'admin' && (int)$r[0][1] === (int)($_SESSION['pwv'] ?? 0) && (int)$r[0][2] === 1;
    }
    if (!$ok) deny('Sign in as an admin (Data > Account & users) to export.', 401);
}

$sqlite = $driver === 'SQLite';
$q = fn(string $id): string => $sqlite ? '"' . str_replace('"', '""', $id) . '"' : '`' . str_replace('`', '``', $id) . '`';
$known = array_column(EXPORT_SECTIONS, 0);

$present = [];
$names = $sqlite ? all($pdo, "SELECT name FROM sqlite_master WHERE type = 'table'") : all($pdo, 'SHOW TABLES');
foreach ($names as $r) if (in_array($r[0], $known, true)) $present[] = $r[0];

$action = $_GET['action'] ?? 'list';
if ($action === 'list') {
    $out = [];
    foreach (EXPORT_SECTIONS as [$t, $label, $about]) {
        if (!in_array($t, $present, true)) continue;
        $out[] = ['table' => $t, 'label' => $label, 'about' => $about, 'rows' => (int)all($pdo, 'SELECT COUNT(*) FROM ' . $q($t))[0][0]];
    }
    out(['ok' => true, 'db' => $driver, 'tables' => $out]);
}

@set_time_limit(0);
@ini_set('zlib.output_compression', '0');
while (ob_get_level()) ob_end_clean();
if (!$sqlite) $pdo->setAttribute(PDO::MYSQL_ATTR_USE_BUFFERED_QUERY, false);

if ($action === 'all') { $tables = $present; $format = 'sql'; $gz = ($_GET['gz'] ?? '1') !== '0'; $label = 'librarycraft-full'; }
elseif ($action === 'table') {
    $t = (string)($_GET['name'] ?? '');
    if (!in_array($t, $present, true)) deny('Unknown section.', 404);
    $tables = [$t]; $format = in_array($_GET['format'] ?? '', ['csv', 'sql', 'jsonl'], true) ? $_GET['format'] : 'csv';
    $gz = ($_GET['gz'] ?? '0') === '1'; $label = 'librarycraft-' . $t;
} else deny('Unknown action.', 400);

$ext = ['sql' => 'sql', 'csv' => 'csv', 'jsonl' => 'jsonl'][$format];
$defl = $gz ? deflate_init(ZLIB_ENCODING_GZIP) : null;
header('Content-Type: ' . ($gz ? 'application/gzip' : 'text/plain; charset=utf-8'));
header('Content-Disposition: attachment; filename="' . $label . '-' . date('Ymd') . '.' . $ext . ($gz ? '.gz' : '') . '"');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$buf = '';
$emit = function (string $s, bool $final = false) use (&$buf, $defl): void {
    $buf .= $s;
    if (!$final && strlen($buf) < 262144) return;
    if ($defl) echo deflate_add($defl, $buf, $final ? ZLIB_FINISH : ZLIB_NO_FLUSH); else echo $buf;
    $buf = '';
    flush();
};

if ($format === 'sql') {
    $emit('-- LibraryCraft export ' . date('c') . ' (' . $driver . ")\n" . ($sqlite ? '' : "SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS=0;\n") . "\n");
}
foreach ($tables as $t) {
    $ddl = '';
    if ($format === 'sql') {      // before the SELECT: MySQL refuses other queries while an unbuffered one is open
        if ($sqlite) $ddl = (string)all($pdo, "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?", [$t])[0][0];
        else $ddl = (string)all($pdo, 'SHOW CREATE TABLE ' . $q($t))[0][1];
    }
    $st = $pdo->query('SELECT * FROM ' . $q($t));
    $cols = [];
    for ($i = 0; $i < $st->columnCount(); $i++) $cols[] = $st->getColumnMeta($i)['name'];
    if ($format === 'csv') {
        $emit(csvline($cols));
        while ($r = $st->fetch(PDO::FETCH_NUM)) $emit(csvline($r));
    } elseif ($format === 'jsonl') {
        while ($r = $st->fetch(PDO::FETCH_NUM)) $emit(json_encode(array_combine($cols, $r), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE) . "\n");
    } else {
        $emit('DROP TABLE IF EXISTS ' . $q($t) . ";\n" . $ddl . ";\n");
        $head = 'INSERT INTO ' . $q($t) . ' (' . implode(', ', array_map($q, $cols)) . ') VALUES';
        $rows = []; $size = 0;
        $flush = function () use (&$rows, &$size, $head, $emit): void { if ($rows) $emit($head . "\n" . implode(",\n", $rows) . ";\n"); $rows = []; $size = 0; };
        while ($r = $st->fetch(PDO::FETCH_NUM)) {
            $v = '(' . implode(',', array_map(fn($x) => $x === null ? 'NULL' : $pdo->quote((string)$x), $r)) . ')';
            $rows[] = $v; $size += strlen($v);
            if (count($rows) >= 500 || $size > 900000) $flush();
        }
        $flush();
        $emit("\n");
    }
    $st->closeCursor();
}
$emit('', true);

function csvline(array $f): string {
    $o = fopen('php://memory', 'w+');
    fputcsv($o, array_map(fn($x) => $x === null ? '' : (string)$x, $f), ',', '"', '\\', "\n");
    rewind($o); $s = (string)stream_get_contents($o); fclose($o);
    return $s;
}
