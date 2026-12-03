<?php
// LibraryCraft database setup. Creates the MariaDB/MySQL database, loads the dictionary from data/librarycraft.db,
// optionally creates a SELECT-only app user and writes librarycraft.server.php.
// The admin login typed here is used for this setup only and is never stored. Delete this file when you are done.
declare(strict_types=1);

$root = __DIR__;
$cfgPath = $root . '/librarycraft.server.php';
$sqlite = $root . '/data/librarycraft.db';
$schemaFile = $root . '/data/sql/schema.sql';

function private_client(): bool {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    if ($ip === '::1' || strpos($ip, '127.') === 0) return true;
    if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) && !filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return true;
    return (bool)preg_match('/^(fc|fd)/i', $ip);
}
if (!private_client()) { http_response_code(403); exit('Setup is only available from the local network.'); }

function jout($d, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function ident(string $s): string {
    if (!preg_match('/^[A-Za-z0-9_]{1,64}$/', $s)) throw new RuntimeException('Names may only use letters, numbers and underscores.');
    return '`' . $s . '`';
}

function connect(array $p, bool $withDb): PDO {
    $sock = trim((string)($p['socket'] ?? ''));
    $dsn = 'mysql:' . ($sock !== '' ? 'unix_socket=' . $sock : 'host=' . ($p['host'] ?: '127.0.0.1') . ';port=' . (int)($p['port'] ?: 3306));
    if ($withDb) $dsn .= ';dbname=' . $p['db'];
    $dsn .= ';charset=utf8mb4';
    return new PDO($dsn, (string)$p['admin'], (string)($p['apass'] ?? ''), [
        PDO::ATTR_ERRMODE => PDO::ATTR_ERRMODE === 3 ? PDO::ERRMODE_EXCEPTION : PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_TIMEOUT => 6,
        PDO::MYSQL_ATTR_USE_BUFFERED_QUERY => true,
    ]);
}

function clean_err(Throwable $e, array $p): string {
    $m = $e->getMessage();
    foreach (['apass', 'upass'] as $k) if (!empty($p[$k])) $m = str_replace((string)$p[$k], '***', $m);
    return preg_replace('/\s+/', ' ', $m);
}

const TABLES = ['words', 'webster', 'oxford', 'senses', 'modern', 'wordlists', 'moby', 'roget', 'roget_concepts', 'wiktionary', 'pron', 'ref_terms', 'ref_emoji', 'ref_urban', 'meta'];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $p = $_POST;
    $action = (string)($p['action'] ?? '');
    try {
        if (!extension_loaded('pdo_mysql')) throw new RuntimeException('The PHP pdo_mysql extension is not enabled on this server.');
        $db = ident((string)($p['db'] ?? ''));
        $dbRaw = trim($db, '`');
        $p['db'] = $dbRaw;

        if ($action === 'test') {
            $pdo = connect($p, false);
            $ver = (string)$pdo->query('SELECT VERSION()')->fetchColumn();
            $exists = (bool)$pdo->query('SHOW DATABASES LIKE ' . $pdo->quote($dbRaw))->fetchColumn();
            $have = [];
            if ($exists) {
                $pdo->exec('USE ' . $db);
                foreach (TABLES as $t) {
                    $has = $pdo->query('SHOW TABLES LIKE ' . $pdo->quote($t))->fetchColumn();
                    if ($has) $have[$t] = (int)$pdo->query('SELECT COUNT(*) FROM ' . ident($t))->fetchColumn();
                }
            }
            $src = null;
            if (is_file($GLOBALS['sqlite']) && extension_loaded('pdo_sqlite')) {
                $s = new PDO('sqlite:' . $GLOBALS['sqlite']);
                $src = [];
                foreach (TABLES as $t) { try { $src[$t] = (int)$s->query('SELECT COUNT(*) FROM ' . $t)->fetchColumn(); } catch (Throwable $e) {} }
            }
            jout(['ok' => true, 'version' => $ver, 'dbExists' => $exists, 'existing' => $have, 'source' => $src, 'configExists' => is_file($GLOBALS['cfgPath'])]);
        }

        if ($action === 'schema') {
            $pdo = connect($p, false);
            $pdo->exec('CREATE DATABASE IF NOT EXISTS ' . $db . ' CHARACTER SET utf8mb4 COLLATE utf8mb4_bin');
            $pdo->exec('ALTER DATABASE ' . $db . ' CHARACTER SET utf8mb4 COLLATE utf8mb4_bin');
            $pdo->exec('USE ' . $db);
            if (!is_file($GLOBALS['schemaFile'])) throw new RuntimeException('data/sql/schema.sql is missing.');
            $n = 0;
            foreach (preg_split('/;\s*\n/', (string)file_get_contents($GLOBALS['schemaFile'])) as $st) {
                $st = trim($st);
                if ($st === '' || preg_match('/^(--|CREATE DATABASE|USE )/i', $st)) { $st = preg_replace('/^(--[^\n]*\n)+/', '', $st); if ($st === '' || preg_match('/^(CREATE DATABASE|USE )/i', $st)) continue; }
                $pdo->exec(preg_replace('/ENGINE=InnoDB\s*$/i', 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin', $st)); $n++;
            }
            jout(['ok' => true, 'statements' => $n]);
        }

        if ($action === 'schema_missing') {
            $pdo = connect($p, true);
            $made = [];
            foreach (preg_split('/;\s*\n/', (string)file_get_contents($GLOBALS['schemaFile'])) as $st) {
                if (preg_match('/CREATE TABLE\s+(?:IF NOT EXISTS\s+)?`?(\w+)`?/i', $st, $m) && !$pdo->query('SHOW TABLES LIKE ' . $pdo->quote($m[1]))->fetchColumn()) {
                    $pdo->exec(preg_replace('/ENGINE=InnoDB\s*$/i', 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin', substr($st, strpos($st, 'CREATE TABLE')))); $made[] = $m[1];
                }
            }
            jout(['ok' => true, 'created' => $made]);
        }

        if ($action === 'recreate') {
            // Drop and recreate one table from schema.sql, so a table whose columns changed gets its new layout.
            $t = (string)($p['table'] ?? '');
            if (!in_array($t, TABLES, true)) throw new RuntimeException('Unknown table.');
            $pdo = connect($p, true);
            $made = false;
            foreach (preg_split('/;\s*\n/', (string)file_get_contents($GLOBALS['schemaFile'])) as $st) {
                if (preg_match('/CREATE TABLE\s+(?:IF NOT EXISTS\s+)?`?(\w+)`?/i', $st, $m) && $m[1] === $t) {
                    $pdo->exec('DROP TABLE IF EXISTS ' . ident($t));
                    $pdo->exec(preg_replace('/ENGINE=InnoDB\s*$/i', 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin', substr($st, strpos($st, 'CREATE TABLE'))));
                    $made = true;
                }
            }
            if (!$made) throw new RuntimeException('That table is not in schema.sql.');
            jout(['ok' => true]);
        }

        if ($action === 'truncate') {
            $t = (string)($p['table'] ?? '');
            if (!in_array($t, TABLES, true)) throw new RuntimeException('Unknown table.');
            $pdo = connect($p, true);
            $pdo->exec('TRUNCATE TABLE ' . ident($t));
            jout(['ok' => true]);
        }

        if ($action === 'import') {
            $t = (string)($p['table'] ?? '');
            if (!in_array($t, TABLES, true)) throw new RuntimeException('Unknown table.');
            set_time_limit(120);
            $pdo = connect($p, true);
            $s = new PDO('sqlite:' . $GLOBALS['sqlite']);
            $s->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
            $last = (int)($p['last'] ?? 0);
            $limit = max(100, min(5000, (int)($p['limit'] ?? 3000)));
            $cols = array_map(fn($r) => $r['name'], $s->query("PRAGMA table_info($t)")->fetchAll(PDO::FETCH_ASSOC));
            $st = $s->prepare("SELECT rowid AS _rid, * FROM $t WHERE rowid > ? ORDER BY rowid LIMIT $limit");
            $st->execute([$last]);
            $rows = $st->fetchAll(PDO::FETCH_ASSOC);
            $done = count($rows) < $limit;
            $pdo->beginTransaction();
            $ph = '(' . implode(',', array_fill(0, count($cols), '?')) . ')';
            $head = 'INSERT INTO ' . ident($t) . ' (' . implode(',', array_map('ident', $cols)) . ') VALUES ';
            foreach (array_chunk($rows, 400) as $chunk) {
                $args = [];
                foreach ($chunk as $r) foreach ($cols as $c) $args[] = $r[$c];
                $pdo->prepare($head . implode(',', array_fill(0, count($chunk), $ph)))->execute($args);
                $last = (int)end($chunk)['_rid'];
            }
            $pdo->commit();
            jout(['ok' => true, 'last' => $last, 'done' => $done, 'rows' => count($rows)]);
        }

        if ($action === 'user') {
            $pdo = connect($p, false);
            $u = trim((string)($p['user'] ?? ''));
            $host = trim((string)($p['uhost'] ?? '%')) ?: '%';
            if (!preg_match('/^[A-Za-z0-9_]{1,32}$/', $u)) throw new RuntimeException('The app user name may only use letters, numbers and underscores.');
            if (!preg_match('/^[A-Za-z0-9_.%:-]{1,60}$/', $host)) throw new RuntimeException('Invalid host for the app user.');
            if ((string)($p['upass'] ?? '') === '') throw new RuntimeException('Give the app user a password.');
            $acct = $pdo->quote($u) . '@' . $pdo->quote($host);
            $pdo->exec('CREATE USER IF NOT EXISTS ' . $acct . ' IDENTIFIED BY ' . $pdo->quote($p['upass']));
            $pdo->exec('ALTER USER ' . $acct . ' IDENTIFIED BY ' . $pdo->quote($p['upass']));
            $pdo->exec('GRANT SELECT ON ' . $db . '.* TO ' . $acct);
            $pdo->exec('FLUSH PRIVILEGES');
            jout(['ok' => true]);
        }

        if ($action === 'save') {
            $u = trim((string)($p['user'] ?? ''));
            $sock = trim((string)($p['socket'] ?? ''));
            $dsn = 'mysql:' . ($sock !== '' ? 'unix_socket=' . $sock : 'host=' . ($p['host'] ?: '127.0.0.1') . ';port=' . (int)($p['port'] ?: 3306)) . ';dbname=' . $dbRaw . ';charset=utf8mb4';
            if ($u === '') throw new RuntimeException('No app user to save.');
            $body = "<?php\n// LibraryCraft server settings (written by setup.php). Keep this file private; it is git-ignored.\n"
                . "if (realpath(\$_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(403); exit; }\n\n"
                . 'return ' . var_export(['dsn' => $dsn, 'user' => $u, 'pass' => (string)($p['upass'] ?? '')], true) . ";\n";
            if (is_file($cfgPath)) @copy($cfgPath, $cfgPath . '.backup');
            if (file_put_contents($cfgPath, $body, LOCK_EX) === false) throw new RuntimeException('Could not write librarycraft.server.php. Check the folder permissions.');
            @chmod($cfgPath, 0640);
            jout(['ok' => true]);
        }

        jout(['ok' => false, 'error' => 'Unknown action.'], 400);
    } catch (Throwable $e) {
        jout(['ok' => false, 'error' => clean_err($e, $p)], 200);
    }
}
?><!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>LibraryCraft database setup</title>
<style>
:root{color-scheme:light dark;--bg:#fffaf0;--fg:#241c00;--panel:#fff;--line:#d9c98a;--amber:#f5b800;--dim:#6b5d28}
@media (prefers-color-scheme:dark){:root{--bg:#1d1a10;--fg:#f3ecd0;--panel:#2a2615;--line:#5a4e22;--dim:#b5a874}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 "Segoe UI",system-ui,sans-serif}
main{max-width:760px;margin:0 auto;padding:20px}
h1{margin:0 0 4px}h2{font-size:1.05rem;margin:22px 0 6px;border-bottom:2px solid var(--amber);padding-bottom:3px}
fieldset{border:1px solid var(--line);border-radius:10px;background:var(--panel);margin:8px 0;padding:10px 14px}
label{display:block;margin:8px 0 2px;font-weight:600;font-size:.9rem}
input[type=text],input[type=password],input[type=number]{width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit}
.row{display:grid;grid-template-columns:2fr 1fr;gap:10px}
.hint{color:var(--dim);font-size:.82rem;margin:2px 0}
button{background:var(--amber);color:#2a2000;border:0;border-radius:7px;padding:8px 16px;font:inherit;font-weight:700;cursor:pointer;margin:10px 8px 0 0}
button.alt{background:transparent;color:var(--fg);border:1px solid var(--line)}
button:disabled{opacity:.5;cursor:default}
#log{white-space:pre-wrap;font:13px/1.5 ui-monospace,Consolas,monospace;background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:10px;margin-top:12px;max-height:340px;overflow:auto}
.bar{height:10px;background:var(--line);border-radius:6px;overflow:hidden;margin-top:10px}.bar i{display:block;height:100%;width:0;background:var(--amber)}
.ok{color:#2a8a2a}.bad{color:#c0392b}
</style></head><body><main>
<h1>LibraryCraft database setup</h1>
<p class="hint">Creates the database, loads the dictionary, makes a read-only app user and saves the connection. The admin login is used for this page only and is not stored. Delete <code>setup.php</code> when you are finished.</p>
<form id="f" autocomplete="off">
<h2>1. Database server</h2>
<fieldset>
 <div class="row"><div><label for="host">Host</label><input id="host" type="text" value="127.0.0.1"></div><div><label for="port">Port</label><input id="port" type="number" value="3306"></div></div>
 <p class="hint">QNAP MariaDB 10 uses port <b>3307</b>.</p>
 <label for="socket">Socket (optional, used instead of host and port)</label><input id="socket" type="text" placeholder="/var/run/mariadb10.sock">
 <label for="db">Database name</label><input id="db" type="text" value="librarycraft">
</fieldset>
<h2>2. Admin login (used once)</h2>
<fieldset>
 <div class="row"><div><label for="admin">Admin user</label><input id="admin" type="text" value="root"></div><div><label for="apass">Admin password</label><input id="apass" type="password"></div></div>
</fieldset>
<h2>3. App user (read only)</h2>
<fieldset>
 <div class="row"><div><label for="user">User name</label><input id="user" type="text" value="librarycraft"></div><div><label for="upass">Password</label><input id="upass" type="password"></div></div>
 <label for="uhost">Allowed from</label><input id="uhost" type="text" value="%"><p class="hint">% means any host. Use localhost to limit it to this server.</p>
 <label style="font-weight:400"><input id="mkuser" type="checkbox" checked> Create or update this user with SELECT only, and save it to <code>librarycraft.server.php</code></label>
</fieldset>
<label style="font-weight:400"><input id="replace" type="checkbox"> Replace existing LibraryCraft tables if they are already there</label>
<button type="button" id="test" class="alt">Test connection</button><button type="button" id="go">Set up database</button><button type="button" id="sync" class="alt" title="Compare the server database with the built data and reload only the tables that differ">Sync with built data</button>
</form>
<div class="bar"><i id="pb"></i></div>
<div id="log" aria-live="polite">Ready.</div>
</main>
<script>
const $ = id => document.getElementById(id), log = $('log');
const say = (m, c) => { const d = document.createElement('div'); if (c) d.className = c; d.textContent = m; log.append(d); log.scrollTop = log.scrollHeight; };
const vals = () => ({ host: $('host').value.trim(), port: $('port').value, socket: $('socket').value.trim(), db: $('db').value.trim(), admin: $('admin').value, apass: $('apass').value, user: $('user').value.trim(), upass: $('upass').value, uhost: $('uhost').value.trim() || '%' });
async function call(action, extra) {
  const body = new URLSearchParams(Object.assign({ action }, vals(), extra || {}));
  const r = await fetch(location.pathname, { method: 'POST', body, cache: 'no-store' });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'Request failed');
  return j;
}
let busy = false;
const lock = b => { busy = b; $('go').disabled = b; $('test').disabled = b; $('sync').disabled = b; };
async function loadTable(tbl, n, total, doneRef) {
  let last = 0, got = 0;
  for (;;) {
    const r = await call('import', { table: tbl, last });
    last = r.last; got += r.rows; doneRef.n += r.rows;
    $('pb').style.width = Math.min(100, doneRef.n / total * 100).toFixed(1) + '%';
    if (r.done) break;
  }
  say('Loaded ' + tbl + ': ' + got.toLocaleString() + ' rows.');
}
$('sync').onclick = async () => {
  if (busy) return; lock(true); $('pb').style.width = '0';
  try {
    const t = await test();
    if (!t.source) throw new Error('No source data to compare with.');
    if (!Object.keys(t.existing).length) throw new Error('Nothing to sync yet. Use "Set up database" first.');
    const diff = Object.entries(t.source).filter(([k, v]) => t.existing[k] !== v);
    if (!diff.length) { say('Already in sync: every table has the same number of rows as the built data.', 'ok'); lock(false); return; }
    say('Differences found:');
    diff.forEach(([k, v]) => say('  ' + k + ': server ' + (t.existing[k] === undefined ? 'missing' : t.existing[k].toLocaleString()) + ' \u2192 built data ' + v.toLocaleString()));
    await call('schema_missing');
    const total = diff.reduce((a, [, v]) => a + v, 0), ref = { n: 0 };
    for (const [tbl, n] of diff) { say('Reloading ' + tbl + '...'); await call('recreate', { table: tbl }); if (n) await loadTable(tbl, n, total, ref); }
    $('pb').style.width = '100%';
    say('Sync complete. Run it again later whenever the built data changes.', 'ok');
    try { const r = await fetch('api/api.php?action=info', { cache: 'no-store' }); say('API check: ' + (await r.text()), r.ok ? 'ok' : 'bad'); } catch (e) {}
  } catch (e) { say(e.message, 'bad'); }
  lock(false);
};
async function test() {
  log.textContent = '';
  const r = await call('test');
  say('Connected. Server version ' + r.version + '.', 'ok');
  if (!r.source) say('Source data/librarycraft.db (or pdo_sqlite) is missing, so nothing can be imported.', 'bad');
  else say('Source data ready: ' + Object.entries(r.source).map(([k, v]) => k + ' ' + v.toLocaleString()).join(', ') + '.');
  if (r.dbExists) say('Database exists' + (Object.keys(r.existing).length ? ' with: ' + Object.entries(r.existing).map(([k, v]) => k + ' ' + v.toLocaleString()).join(', ') : ' and is empty') + '.');
  else say('Database does not exist yet; it will be created.');
  if (r.configExists) say('A librarycraft.server.php already exists; it will be backed up before it is replaced.');
  return r;
}
$('test').onclick = async () => { if (busy) return; lock(true); try { await test(); } catch (e) { say(e.message, 'bad'); } lock(false); };
$('go').onclick = async () => {
  if (busy) return; lock(true); $('pb').style.width = '0';
  try {
    const t = await test();
    if (!t.source) throw new Error('No source data to import.');
    if (Object.keys(t.existing).length && !$('replace').checked) throw new Error('LibraryCraft tables already exist. Tick "Replace existing tables" to rebuild them.');
    if ($('mkuser').checked && !$('upass').value) throw new Error('Give the app user a password.');
    say('Creating database and tables...');
    await call('schema');
    const total = Object.values(t.source).reduce((a, b) => a + b, 0); let done = 0;
    for (const [tbl, n] of Object.entries(t.source)) {
      if (!n) continue;
      let last = 0, got = 0;
      for (;;) {
        const r = await call('import', { table: tbl, last });
        last = r.last; got += r.rows; done += r.rows;
        $('pb').style.width = Math.min(100, done / total * 100).toFixed(1) + '%';
        if (r.done) break;
      }
      say('Loaded ' + tbl + ': ' + got.toLocaleString() + ' rows.');
    }
    if ($('mkuser').checked) {
      say('Creating the read-only app user...'); await call('user');
      say('Saving librarycraft.server.php...'); await call('save');
    }
    $('pb').style.width = '100%';
    say('Done. In LibraryCraft choose Data > Server database > api/api.php > Test and use.', 'ok');
    try { const r = await fetch('api/api.php?action=info', { cache: 'no-store' }); say('API check: ' + (await r.text()), r.ok ? 'ok' : 'bad'); } catch (e) {}
  } catch (e) { say(e.message, 'bad'); }
  lock(false);
};
</script></body></html>
