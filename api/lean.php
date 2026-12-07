<?php
// Optional Lean 4 runner for LibraryCraft.
// Runs `lean --stdin` if Lean 4 is installed on this server; otherwise reports `available: false`
// so the UI gracefully uses its built-in offline checker + live.lean-lang.org link.
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'POST required']);
    exit;
}

$raw = file_get_contents('php://input');
$data = json_decode((string)$raw, true);
$code = isset($data['code']) ? (string)$data['code'] : '';

if ($code === '' || strlen($code) > 32768) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Code must be 1..32768 bytes']);
    exit;
}

// Locate lean binary safely
$candidates = ['lean'];
$home = getenv('HOME') ?: getenv('USERPROFILE') ?: '';
if ($home) {
    $candidates[] = rtrim($home, "/\\") . '/.elan/bin/lean';
    $candidates[] = rtrim($home, "/\\") . '\\.elan\\bin\\lean.exe';
}

$leanBin = null;
foreach ($candidates as $cand) {
    if ($cand === 'lean') {
        $which = strtoupper(substr(PHP_OS, 0, 3)) === 'WIN' ? 'where lean 2>NUL' : 'command -v lean 2>/dev/null';
        $found = trim((string)@shell_exec($which));
        if ($found !== '') { $leanBin = strtok($found, "\r\n"); break; }
    } elseif (@is_file($cand)) {
        $leanBin = $cand; break;
    }
}

if (!$leanBin || !function_exists('proc_open')) {
    echo json_encode(['ok' => true, 'available' => false, 'message' => 'Lean 4 binary not found on server']);
    exit;
}

$spec = [
    0 => ['pipe', 'r'],
    1 => ['pipe', 'w'],
    2 => ['pipe', 'w']
];
$proc = @proc_open([$leanBin, '--stdin'], $spec, $pipes);
if (!is_resource($proc)) {
    echo json_encode(['ok' => true, 'available' => false, 'message' => 'Could not start Lean 4 process']);
    exit;
}

fwrite($pipes[0], $code);
fclose($pipes[0]);

stream_set_blocking($pipes[1], false);
stream_set_blocking($pipes[2], false);
$stdout = '';
$stderr = '';
$deadline = microtime(true) + 10.0;
while (microtime(true) < $deadline) {
    $st = proc_get_status($proc);
    $stdout .= (string)stream_get_contents($pipes[1]);
    $stderr .= (string)stream_get_contents($pipes[2]);
    if (!$st['running']) break;
    usleep(50000);
}
$st = proc_get_status($proc);
if ($st['running']) {
    proc_terminate($proc);
    $stderr .= "\n[Timed out after 10 seconds]";
}
$stdout .= (string)stream_get_contents($pipes[1]);
$stderr .= (string)stream_get_contents($pipes[2]);
fclose($pipes[1]);
fclose($pipes[2]);
$exitCode = proc_close($proc);

echo json_encode([
    'ok' => true,
    'available' => true,
    'exitCode' => $exitCode,
    'stdout' => $stdout,
    'stderr' => $stderr
]);
