<?php
// LibraryCraft accounts: first-time admin claim, sign in, password change and reset, user management, and saving your own
// records in the database. Passwords are stored only as hashes. See docs/DATABASES.md.
declare(strict_types=1);

require __DIR__ . '/db.php';

const MIN_PW = 10;
const RESET_FILE = 'reset.allow';      // create this empty file in the LibraryCraft folder to allow a password reset
const RESET_TTL = 1800;                // seconds the reset file stays valid
const CLAIM_FILE = 'librarycraft.claim.php';
$root = dirname(__DIR__);

// ---- session (cookie scoped to this app's folder so other apps on the same host never see it)
$secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
$base = rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/'))), '/');
session_name('lcsess');
session_set_cookie_params(['lifetime' => 0, 'path' => $base === '' ? '/' : $base, 'httponly' => true, 'samesite' => 'Lax', 'secure' => $secure]);
session_start();
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));

function fail(string $msg, int $code = 400): void { out(['ok' => false, 'error' => $msg], $code); }

function input(): array {
    $raw = file_get_contents('php://input');
    $j = $raw !== '' && $raw !== false ? json_decode($raw, true) : null;
    return is_array($j) ? $j : $_POST;
}

function ensure_schema(PDO $pdo, string $driver): void {
    $sqlite = $driver === 'SQLite';
    $pk = $sqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
    $tail = $sqlite ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin';
    $v64 = $sqlite ? 'TEXT' : 'VARCHAR(64)'; $v191 = $sqlite ? 'TEXT' : 'VARCHAR(191)'; $v255 = $sqlite ? 'TEXT' : 'VARCHAR(255)'; $v16 = $sqlite ? 'TEXT' : 'VARCHAR(16)';
    $mt = $sqlite ? 'TEXT' : 'MEDIUMTEXT'; $tx = 'TEXT'; $big = $sqlite ? 'INTEGER' : 'BIGINT';
    $pdo->exec("CREATE TABLE IF NOT EXISTS users (id $pk, username $v64 NOT NULL UNIQUE, email $v191 NOT NULL UNIQUE, pw_hash $v255 NOT NULL, role $v16 NOT NULL DEFAULT 'user', created INT NOT NULL DEFAULT 0, last_login INT NOT NULL DEFAULT 0, fails INT NOT NULL DEFAULT 0, locked_until INT NOT NULL DEFAULT 0, pw_version INT NOT NULL DEFAULT 1, active INT NOT NULL DEFAULT 1)$tail");
    try { $pdo->exec($sqlite ? 'ALTER TABLE users ADD COLUMN active INTEGER NOT NULL DEFAULT 1' : 'ALTER TABLE users ADD COLUMN IF NOT EXISTS active INT NOT NULL DEFAULT 1'); } catch (Throwable $e) { /* already there */ }
    $pdo->exec("CREATE TABLE IF NOT EXISTS user_records (word $v191 NOT NULL PRIMARY KEY, pos $v16 NOT NULL DEFAULT '', def $mt NOT NULL, syn $mt NOT NULL, ant $mt NOT NULL, ex $tx NOT NULL, note $tx NOT NULL, updated $big NOT NULL DEFAULT 0, updated_by $v64 NOT NULL DEFAULT '')$tail");
    try { $pdo->exec($sqlite ? "ALTER TABLE user_records ADD COLUMN updated_by TEXT NOT NULL DEFAULT ''" : "ALTER TABLE user_records ADD COLUMN IF NOT EXISTS updated_by VARCHAR(64) NOT NULL DEFAULT ''"); } catch (Throwable $e) { /* already there */ }
}

function user_count(PDO $pdo): int {
    try { return (int)all($pdo, 'SELECT COUNT(*) FROM users')[0][0]; } catch (Throwable $e) { return 0; }
}

const ROLES = ['admin', 'editor', 'viewer'];   // admin: everything; editor: can save records; viewer: can sign in and read
function role_of($r): string { return in_array($r, ROLES, true) ? $r : 'viewer'; }

function public_user(array $r): array { return ['id' => (int)$r[0], 'username' => $r[1], 'email' => $r[2], 'role' => $r[3]]; }

// ---- the Craft account (one login for every Craft app): the page sends its login as x-craft-token, we ask AccountCraft
// who that is (cached a minute). The Craft owner (main site admin) is a LibraryCraft admin; everyone else has the right
// set for them in AccountCraft › People › Apps › Rights in the apps (viewer until then). One place for every app's people.
function craft_account_url(): string {
    $cfg = $GLOBALS['cfg'] ?? [];
    if (is_array($cfg) && !empty($cfg['account'])) return rtrim((string)$cfg['account'], '/');
    $base = rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/'))), '/');   // /craft/librarycraft
    return rtrim(str_replace('\\', '/', dirname($base)), '/') . '/accountcraft/account.php';
}
function craft_user(): ?array {
    $tok = (string)($_SERVER['HTTP_X_CRAFT_TOKEN'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $tok)) return null;
    $dir = sys_get_temp_dir() . '/librarycraft-acct'; $f = "$dir/" . hash('sha256', $tok) . '.json';
    if (is_file($f) && filemtime($f) > time() - 60) { $u = json_decode((string)file_get_contents($f), true); return is_array($u) && $u ? $u : null; }
    $url = craft_account_url();
    $full = preg_match('#^https?://#', $url) ? $url : 'http://127.0.0.1:' . ($_SERVER['SERVER_PORT'] ?? 80) . $url;
    $ctx = stream_context_create(['http' => ['method' => 'GET', 'timeout' => 4, 'ignore_errors' => true, 'header' => "x-craft-token: $tok\r\nHost: " . ($_SERVER['HTTP_HOST'] ?? 'localhost') . "\r\n"]]);
    $j = json_decode((string)@file_get_contents("$full/api/me", false, $ctx), true);
    $u = is_array($j) && isset($j['user']['id']) && ($j['user']['status'] ?? '') === 'active' ? $j['user'] : null;
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    @file_put_contents($f, json_encode($u ?: false));
    if (mt_rand(1, 50) === 1) foreach ((array)glob("$dir/*.json") as $g) if (filemtime($g) < time() - 3600) @unlink($g);
    return $u;
}
function craft_member(array $c): ?array {
    $apps = $c['apps'] ?? null;                                  // null = every app
    if (is_array($apps) && !in_array('librarycraft', $apps, true)) return null;
    $right = (string)(((array)($c['approles'] ?? []))['librarycraft'] ?? 'viewer');
    $role = ($c['role'] ?? '') === 'owner' ? 'admin' : role_of($right);
    return ['id' => 0, 'craftId' => (string)$c['id'], 'username' => (string)($c['name'] ?? ''), 'email' => (string)($c['email'] ?? ''), 'role' => $role, 'craft' => true, 'craftRole' => (string)($c['role'] ?? 'user'), 'display' => (string)($c['display'] ?? '')];
}

function current_user(PDO $pdo): ?array {
    if (empty($_SESSION['uid'])) { $c = craft_user(); return $c ? craft_member($c) : null; }
    try {
        $r = all($pdo, 'SELECT id, username, email, role, pw_version, active FROM users WHERE id = ?', [(int)$_SESSION['uid']]);
    } catch (Throwable $e) { return null; }
    if (!$r || (int)$r[0][4] !== (int)($_SESSION['pwv'] ?? 0) || (int)$r[0][5] !== 1) { $_SESSION = []; return null; }
    return public_user($r[0]);
}

function need_user(PDO $pdo, array $roles = []): array {
    $u = current_user($pdo);
    if (!$u) fail('Sign in first.', 401);
    if ($roles && !in_array($u['role'], $roles, true)) fail('Your account does not have permission for that.', 403);
    $h = $_SERVER['HTTP_X_LC_CSRF'] ?? '';
    if (empty($u['craft']) && !hash_equals($_SESSION['csrf'], (string)$h)) fail('Session expired. Reload the page.', 403);   // a header login cannot be forged by another site
    return $u;
}

function check_password(string $pw, string $username): void {
    if (strlen($pw) < MIN_PW) fail('Use a password of at least ' . MIN_PW . ' characters.');
    if (strtolower($pw) === strtolower($username)) fail('The password must not be the same as the user name.');
}

function clean_name(string $s): string { return strtolower(trim($s)); }

function claim_code(string $root, bool $create): ?string {
    $f = $root . '/' . CLAIM_FILE;
    if (is_file($f)) { $c = @include $f; return is_string($c) ? $c : null; }
    if (!$create) return null;
    $code = strtoupper(substr(bin2hex(random_bytes(4)), 0, 4) . '-' . substr(bin2hex(random_bytes(4)), 0, 4));
    $body = "<?php\n// One-time code for claiming the LibraryCraft admin account. Deleted automatically once the account exists.\nif (realpath(\$_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(403); exit; }\nreturn '" . $code . "';\n";
    return @file_put_contents($f, $body, LOCK_EX) === false ? null : $code;
}

function reset_allowed(string $root): bool {
    $f = $root . '/' . RESET_FILE;
    return is_file($f) && (time() - (int)filemtime($f)) <= RESET_TTL;
}

$action = (string)($_GET['action'] ?? 'status');
$in = $_SERVER['REQUEST_METHOD'] === 'POST' ? input() : [];

try {
    ensure_schema($pdo, $driver);
} catch (Throwable $e) {
    if ($action === 'status') out(['ok' => true, 'available' => false, 'reason' => 'The database user cannot create the accounts tables.']);
    fail('Accounts are not available: the database user cannot create tables.', 503);
}

try {
    $users = user_count($pdo);

    if ($action === 'status') {
        $u = current_user($pdo);
        $res = ['ok' => true, 'available' => true, 'configured' => $users > 0, 'claimable' => $users === 0, 'signed' => (bool)$u, 'user' => $u, 'csrf' => $_SESSION['csrf'],
                'roles' => ROLES, 'minPassword' => MIN_PW, 'resetFile' => RESET_FILE, 'resetReady' => reset_allowed($root), 'craftAccounts' => true];
        if ($users === 0) { $res['claimFile'] = CLAIM_FILE; $res['claimCodeReady'] = claim_code($root, true) !== null; }
        out($res);
    }

    if ($action === 'claim') {
        if ($users > 0) fail('An admin account already exists.', 409);
        $name = clean_name((string)($in['username'] ?? '')); $email = clean_name((string)($in['email'] ?? '')); $pw = (string)($in['password'] ?? ''); $code = strtoupper(trim((string)($in['code'] ?? '')));
        $real = claim_code($root, false);
        usleep(400000);
        if ($real === null || !hash_equals($real, $code)) fail('The claim code is wrong. It is inside ' . CLAIM_FILE . ' in the LibraryCraft folder on the server.', 403);
        if (!preg_match('/^[a-z0-9._-]{3,32}$/', $name)) fail('The user name needs 3 to 32 letters, numbers, dots, dashes or underscores.');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) fail('Enter a valid email address.');
        check_password($pw, $name);
        $pdo->prepare('INSERT INTO users (username, email, pw_hash, role, created, last_login) VALUES (?,?,?,?,?,?)')->execute([$name, $email, password_hash($pw, PASSWORD_DEFAULT), 'admin', time(), time()]);
        @unlink($root . '/' . CLAIM_FILE);
        $r = all($pdo, 'SELECT id, username, email, role, pw_version FROM users WHERE username = ?', [$name])[0];
        session_regenerate_id(true);
        $_SESSION['uid'] = (int)$r[0]; $_SESSION['pwv'] = (int)$r[4]; $_SESSION['csrf'] = bin2hex(random_bytes(16));
        out(['ok' => true, 'user' => public_user($r), 'csrf' => $_SESSION['csrf']]);
    }

    if ($action === 'login') {
        $ident = clean_name((string)($in['username'] ?? '')); $pw = (string)($in['password'] ?? '');
        $r = $ident === '' ? [] : all($pdo, 'SELECT id, username, email, role, pw_hash, fails, locked_until, pw_version, active FROM users WHERE username = ? OR email = ?', [$ident, $ident]);
        $now = time();
        if ($r && (int)$r[0][6] > $now) fail('Too many failed attempts. Try again in ' . max(1, (int)ceil(((int)$r[0][6] - $now) / 60)) . ' minutes.', 429);
        if (!$r || !password_verify($pw, (string)$r[0][4]) || (int)$r[0][8] !== 1) {
            if ($r) {
                $f = (int)$r[0][5] + 1;
                $pdo->prepare('UPDATE users SET fails = ?, locked_until = ? WHERE id = ?')->execute([$f >= 5 ? 0 : $f, $f >= 5 ? $now + 900 : 0, (int)$r[0][0]]);
            }
            usleep(500000);
            fail('That user name or password is not right.', 401);
        }
        $pdo->prepare('UPDATE users SET fails = 0, locked_until = 0, last_login = ? WHERE id = ?')->execute([$now, (int)$r[0][0]]);
        if (password_needs_rehash((string)$r[0][4], PASSWORD_DEFAULT)) $pdo->prepare('UPDATE users SET pw_hash = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), (int)$r[0][0]]);
        session_regenerate_id(true);
        $_SESSION['uid'] = (int)$r[0][0]; $_SESSION['pwv'] = (int)$r[0][7]; $_SESSION['csrf'] = bin2hex(random_bytes(16));
        out(['ok' => true, 'user' => public_user($r[0]), 'csrf' => $_SESSION['csrf']]);
    }

    if ($action === 'logout') { $_SESSION = []; session_regenerate_id(true); out(['ok' => true]); }

    if ($action === 'change_password') {
        $u = need_user($pdo);
        $cur = (string)($in['current'] ?? ''); $new = (string)($in['password'] ?? '');
        $h = (string)all($pdo, 'SELECT pw_hash FROM users WHERE id = ?', [$u['id']])[0][0];
        if (!password_verify($cur, $h)) { usleep(500000); fail('The current password is not right.', 403); }
        check_password($new, $u['username']);
        $pdo->prepare('UPDATE users SET pw_hash = ?, pw_version = pw_version + 1 WHERE id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), $u['id']]);
        $_SESSION['pwv'] = (int)all($pdo, 'SELECT pw_version FROM users WHERE id = ?', [$u['id']])[0][0];
        out(['ok' => true]);
    }

    // Reset: proof of access to the server's files. Create an empty reset.allow file in the LibraryCraft folder, then submit this.
    if ($action === 'reset_apply') {
        usleep(400000);
        if (!reset_allowed($root)) fail('Create an empty file named ' . RESET_FILE . ' in the LibraryCraft folder on the server (it stays valid for ' . (RESET_TTL / 60) . ' minutes), then try again.', 403);
        $ident = clean_name((string)($in['username'] ?? '')); $new = (string)($in['password'] ?? '');
        $r = $ident === '' ? [] : all($pdo, 'SELECT id, username FROM users WHERE username = ? OR email = ?', [$ident, $ident]);
        if (!$r) fail('No account has that user name or email.', 404);
        check_password($new, (string)$r[0][1]);
        $pdo->prepare('UPDATE users SET pw_hash = ?, fails = 0, locked_until = 0, pw_version = pw_version + 1 WHERE id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), (int)$r[0][0]]);
        @unlink($root . '/' . RESET_FILE);
        $_SESSION = [];
        out(['ok' => true]);
    }

    if ($action === 'user_list') {
        need_user($pdo, ['admin']);
        out(['ok' => true, 'users' => array_map(fn($r) => ['id' => (int)$r[0], 'username' => $r[1], 'email' => $r[2], 'role' => $r[3], 'created' => (int)$r[4], 'lastLogin' => (int)$r[5], 'active' => (int)$r[6] === 1], all($pdo, 'SELECT id, username, email, role, created, last_login, active FROM users ORDER BY id'))]);
    }

    if ($action === 'user_create') {
        need_user($pdo, ['admin']);
        $name = clean_name((string)($in['username'] ?? '')); $email = clean_name((string)($in['email'] ?? '')); $pw = (string)($in['password'] ?? ''); $role = role_of($in['role'] ?? 'viewer');
        if (!preg_match('/^[a-z0-9._-]{3,32}$/', $name)) fail('The user name needs 3 to 32 letters, numbers, dots, dashes or underscores.');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) fail('Enter a valid email address.');
        check_password($pw, $name);
        if (all($pdo, 'SELECT COUNT(*) FROM users WHERE username = ? OR email = ?', [$name, $email])[0][0] > 0) fail('That user name or email is already used.', 409);
        $pdo->prepare('INSERT INTO users (username, email, pw_hash, role, created) VALUES (?,?,?,?,?)')->execute([$name, $email, password_hash($pw, PASSWORD_DEFAULT), $role, time()]);
        out(['ok' => true]);
    }

    if ($action === 'user_delete') {
        $u = need_user($pdo, ['admin']);
        $id = (int)($in['id'] ?? 0);
        if ($id === $u['id']) fail('You cannot delete your own account.', 400);
        $admins = (int)all($pdo, "SELECT COUNT(*) FROM users WHERE role = 'admin' AND id <> ?", [$id])[0][0];
        $target = all($pdo, 'SELECT role FROM users WHERE id = ?', [$id]);
        if (!$target) fail('No such user.', 404);
        if ($target[0][0] === 'admin' && $admins < 1) fail('At least one admin must remain.', 400);
        $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
        out(['ok' => true]);
    }

    if ($action === 'user_update') {
        $u = need_user($pdo, ['admin']);
        $id = (int)($in['id'] ?? 0);
        $t = all($pdo, 'SELECT id, username, role, active FROM users WHERE id = ?', [$id]);
        if (!$t) fail('No such user.', 404);
        $keepAdmin = (int)all($pdo, "SELECT COUNT(*) FROM users WHERE role = 'admin' AND active = 1 AND id <> ?", [$id])[0][0];
        $sets = []; $args = [];
        if (isset($in['role'])) {
            $role = role_of($in['role']);
            if ($t[0][2] === 'admin' && $role !== 'admin' && $keepAdmin < 1) fail('At least one active admin must remain.');
            $sets[] = 'role = ?'; $args[] = $role;
        }
        if (isset($in['active'])) {
            $on = $in['active'] ? 1 : 0;
            if (!$on && $id === $u['id']) fail('You cannot disable your own account.');
            if (!$on && $t[0][2] === 'admin' && $keepAdmin < 1) fail('At least one active admin must remain.');
            $sets[] = 'active = ?'; $args[] = $on;
        }
        if (isset($in['email'])) {
            $email = clean_name((string)$in['email']);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) fail('Enter a valid email address.');
            if (all($pdo, 'SELECT COUNT(*) FROM users WHERE email = ? AND id <> ?', [$email, $id])[0][0] > 0) fail('That email is already used.', 409);
            $sets[] = 'email = ?'; $args[] = $email;
        }
        if (isset($in['password']) && $in['password'] !== '') {
            check_password((string)$in['password'], (string)$t[0][1]);
            $sets[] = 'pw_hash = ?'; $args[] = password_hash((string)$in['password'], PASSWORD_DEFAULT);
            $sets[] = 'pw_version = pw_version + 1'; $sets[] = 'fails = 0'; $sets[] = 'locked_until = 0';
        }
        if (!$sets) fail('Nothing to change.');
        $args[] = $id;
        $pdo->prepare('UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($args);
        out(['ok' => true]);
    }

    // ---- shared records (your own definitions, synonyms and notes)
    if ($action === 'records_get') {
        need_user($pdo);
        $res = [];
        foreach (all($pdo, 'SELECT word, pos, def, syn, ant, ex, note, updated FROM user_records ORDER BY word') as $r) {
            $res[$r[0]] = ['pos' => $r[1], 'def' => $r[2], 'syn' => split_tabs((string)$r[3]), 'ant' => split_tabs((string)$r[4]), 'ex' => $r[5], 'note' => $r[6], 't' => (int)$r[7]];
        }
        out(['ok' => true, 'records' => (object)$res]);
    }

    if ($action === 'records_put') {
        $u = need_user($pdo, ['admin', 'editor']);
        $recs = $in['records'] ?? [];
        if (!is_array($recs) || count($recs) > 5000) fail('Send up to 5000 records at a time.');
        $st = $pdo->prepare('REPLACE INTO user_records (word, pos, def, syn, ant, ex, note, updated, updated_by) VALUES (?,?,?,?,?,?,?,?,?)');
        $n = 0;
        foreach ($recs as $word => $r) {
            $word = (string)$word;
            if ($word === '' || strlen($word) > 190 || !is_array($r)) continue;
            $tabs = fn($v) => is_array($v) ? implode("\t", array_map('strval', $v)) : '';
            $st->execute([$word, substr((string)($r['pos'] ?? ''), 0, 16), (string)($r['def'] ?? ''), $tabs($r['syn'] ?? []), $tabs($r['ant'] ?? []), (string)($r['ex'] ?? ''), (string)($r['note'] ?? ''), (int)($r['t'] ?? time() * 1000), $u['username']]);
            $n++;
        }
        out(['ok' => true, 'saved' => $n]);
    }

    if ($action === 'records_delete') {
        need_user($pdo, ['admin', 'editor']);
        $pdo->prepare('DELETE FROM user_records WHERE word = ?')->execute([(string)($in['word'] ?? '')]);
        out(['ok' => true]);
    }

    fail('Unknown action.', 400);
} catch (Throwable $e) {
    error_log('LibraryCraft accounts: ' . get_class($e));
    fail('The request failed.', 500);
}
