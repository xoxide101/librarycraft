/* LibraryCraft Technical & AI Documentation Reference:
 * Searchable, click-to-copy command & code handbooks for:
 *   - Python
 *   - Linux / Bash
 *   - PowerShell (Windows 5.1 & 7+)
 *   - AI Agents, MCP & Local LLMs
 *   - Git, SQL & Docker
 * Plus user-documented custom snippets saved in localStorage (`lc.techdocs.custom`).
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  const DOCS = {
    python: {
      title: 'Python Reference',
      sub: 'Core syntax, virtual environments, file/JSON I/O, and standard library one-liners.',
      items: [
        ['Virtual Environment (venv)', 'Create and activate an isolated Python environment.', 'python -m venv .venv\n# Windows:\n.venv\\Scripts\\activate\n# Linux/macOS:\nsource .venv/bin/activate'],
        ['Instant Local Web Server', 'Serve the current folder over HTTP on port 8000.', 'python -m http.server 8000'],
        ['Read & Write JSON', 'Load and save UTF-8 JSON cleanly with pathlib.', 'import json\nfrom pathlib import Path\ndata = json.loads(Path("data.json").read_text(encoding="utf-8"))\nPath("out.json").write_text(json.dumps(data, indent=2), encoding="utf-8")'],
        ['List & Dict Comprehensions', 'Concise filtering and mapping in Python.', 'squares = [x * x for x in range(10) if x % 2 == 0]\nby_len = {w: len(w) for w in ["alpha", "beta", "gamma"]}'],
        ['SQLite Quick Query', 'Built-in SQL database with zero external packages.', 'import sqlite3\ncon = sqlite3.connect("app.db")\nrows = con.execute("SELECT word, def FROM words WHERE word LIKE ?", ("lib%",)).fetchall()'],
        ['HTTP Request (urllib / requests)', 'Call a REST API or OpenAI-compatible endpoint.', 'import urllib.request, json\nwith urllib.request.urlopen("http://192.168.43.8/craft/librarycraft/api/api.php?action=info") as r:\n    print(json.loads(r.read()))'],
        ['Run External Command (subprocess)', 'Execute a shell command safely and capture output.', 'import subprocess\nres = subprocess.run(["git", "status", "--short"], capture_output=True, text=True)\nprint(res.stdout)'],
        ['pip & requirements.txt', 'Install, upgrade, and lock package versions.', 'pip install -r requirements.txt\npip freeze > requirements.txt\npip install --upgrade pip'],
        ['Read & Write CSV', 'Parse CSV rows as dictionaries and write clean CSV files.', 'import csv\nwith open("in.csv", newline="", encoding="utf-8") as f:\n    rows = list(csv.DictReader(f))\nwith open("out.csv", "w", newline="", encoding="utf-8") as f:\n    w = csv.DictWriter(f, fieldnames=rows[0].keys()); w.writeheader(); w.writerows(rows)'],
        ['Regex Extract & Replace', 'Find all matches or substitute patterns cleanly.', 'import re\nemails = re.findall(r"[\\w.-]+@[\\w.-]+\\.\\w+", text)\nclean = re.sub(r"\\s+", " ", text).strip()'],
        ['CLI Script Boilerplate (argparse)', 'Parse command-line flags with automatic --help.', 'import argparse\np = argparse.ArgumentParser()\np.add_argument("input"); p.add_argument("-o", "--out", default="out.txt")\nargs = p.parse_args()'],
        ['Dataclass & Type Hints', 'Clean structured records with default values.', 'from dataclasses import dataclass\n@dataclass\nclass Item:\n    name: str\n    price: float = 0.0'],
        ['Environment Variables & Logging', 'Read secrets from env and log with timestamps.', 'import os, logging\nlogging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")\napi_key = os.environ.get("API_KEY", "")\nlogging.info("Ready")'],
        ['Async Parallel Tasks (asyncio)', 'Run multiple I/O tasks concurrently.', 'import asyncio\nasync def fetch(n): await asyncio.sleep(0.2); return n * 2\nasync def main(): print(await asyncio.gather(*(fetch(i) for i in range(5))))\nasyncio.run(main())']
      ]
    },
    linux: {
      title: 'Linux & Bash Reference',
      sub: 'Essential shell navigation, text processing, systemd services, permissions, and networking.',
      items: [
        ['Find Files & Search Text', 'Locate files by name or grep recursively inside folders.', 'find . -maxdepth 3 -name "*.php"\ngrep -rn --include="*.js" "LC.math" .'],
        ['Permissions & Ownership', 'Make a script executable or fix web folder ownership.', 'chmod +x deploy.sh\nchmod 644 index.html\nsudo chown -R www-data:www-data /var/www/html/craft'],
        ['Systemd Service Management', 'Start, restart, enable, and inspect service logs.', 'sudo systemctl status mariadb\nsudo systemctl restart apache2\njournalctl -u mariadb -n 50 --no-pager'],
        ['Disk, Memory & Processes', 'Check storage usage, RAM, and running processes.', 'df -h\ndu -sh *\nfree -h\nps aux | grep -i php'],
        ['Listening Ports & Network', 'See open sockets, IP addresses, and test endpoints.', 'ss -tulnp\nip -br addr\ncurl -i http://127.0.0.1/craft/librarycraft/api/api.php?action=info'],
        ['Archive & Sync (tar / rsync)', 'Compress a backup or mirror folders over SSH.', 'tar -czvf backup-$(date +%F).tar.gz librarycraft/\nrsync -avz --delete ./librarycraft/ user@192.168.43.8:/var/www/craft/librarycraft/'],
        ['Text Pipes (awk / sed / sort)', 'Filter columns, replace inline, and count unique values.', 'sort words.txt | uniq -c | sort -nr | head -n 20\nsed -i "s/old/new/g" file.txt'],
        ['SSH Keygen & Passwordless Login', 'Generate an Ed25519 SSH key and install it on a server.', 'ssh-keygen -t ed25519 -C "you@host"\nssh-copy-id user@192.168.43.8'],
        ['Cron Job Schedule (crontab)', 'Edit recurring jobs (min hour day month weekday).', 'crontab -e\n# Every day at 3:15 AM:\n15 3 * * * /usr/local/bin/backup.sh >> /var/log/backup.log 2>&1'],
        ['Kill Process Using a Port', 'Find and stop whatever is holding port 8080.', 'sudo lsof -i :8080\nsudo fuser -k 8080/tcp'],
        ['Live Log Tail & Watch', 'Stream growing log files or repeat a command every 2 seconds.', 'tail -f /var/log/apache2/error.log\nwatch -n 2 "df -h && free -h"'],
        ['Symbolic Links (ln -s)', 'Link a directory or file without duplicating it.', 'ln -s /srv/data/library /var/www/html/library\nls -la /var/www/html/library'],
        ['UFW Firewall Basics', 'Allow SSH/HTTP/HTTPS and check active rules.', 'sudo ufw allow OpenSSH\nsudo ufw allow 80,443/tcp\nsudo ufw status numbered'],
        ['Check SSL Certificate Expiry', 'Inspect a domain’s TLS certificate dates from CLI.', 'echo | openssl s_client -servername example.com -connect example.com:443 2>/dev/null | openssl x509 -noout -dates']
      ]
    },
    powershell: {
      title: 'PowerShell Reference',
      sub: 'Windows PowerShell 5.1 & PowerShell 7+ cmdlets, pipelines, UNC shares, and networking.',
      items: [
        ['List & Filter Files', 'List directory items, filter recursively, or search text.', 'Get-ChildItem -LiteralPath "\\\\192.168.43.8\\Web\\craft\\librarycraft"\nSelect-String -Path "js\\*.js" -Pattern "function render"'],
        ['Windows PowerShell 5.1 Chaining', 'PowerShell 5.1 uses `;` instead of `&&` for chaining commands.', 'git add -A; if ($?) { git commit -m "Update" }'],
        ['Read, Write & JSON', 'Read files and parse/format JSON natively.', '$cfg = Get-Content config.json -Raw | ConvertFrom-Json\n$cfg | ConvertTo-Json -Depth 5 | Set-Content out.json -Encoding UTF8'],
        ['HTTP Requests (Invoke-RestMethod)', 'Call REST APIs or local AI servers from PowerShell.', 'Invoke-RestMethod "http://192.168.43.8/craft/librarycraft/api/api.php?action=info"'],
        ['Network & Port Diagnostics', 'Test TCP port connectivity and inspect listening ports.', 'Test-NetConnection -ComputerName 192.168.43.8 -Port 3307\nGet-NetTCPConnection -State Listen | Select-Object LocalPort, OwningProcess'],
        ['Processes & Services', 'Inspect or restart Windows services and processes.', 'Get-Process node, python -ErrorAction SilentlyContinue\nGet-Service | Where-Object Status -eq "Running" | Select-Object -First 15'],
        ['Copy / Mirror Folders', 'Copy files cleanly including UNC network paths.', 'Copy-Item -LiteralPath ".\\js\\*.js" -Destination "\\\\192.168.43.8\\Web\\craft\\librarycraft\\js\\" -Force'],
        ['Fix Script Execution Policy', 'Allow running local PowerShell scripts for the current user.', 'Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned'],
        ['Find Largest Files in Folder', 'Spot what is eating disk space quickly.', 'Get-ChildItem -Recurse -File -ErrorAction SilentlyContinue | Sort-Object Length -Descending | Select-Object -First 15 Name, @{N="MB";E={[math]::Round($_.Length/1MB,2)}}, DirectoryName'],
        ['Zip & Unzip Archives', 'Compress or extract .zip archives natively.', 'Compress-Archive -Path .\\librarycraft\\* -DestinationPath .\\librarycraft.zip -Force\nExpand-Archive -Path .\\librarycraft.zip -DestinationPath .\\out -Force'],
        ['Download File from URL', 'Save a remote file directly to disk.', 'Invoke-WebRequest -Uri "https://example.com/file.zip" -OutFile ".\\file.zip"'],
        ['Verify SHA-256 File Hash', 'Check integrity of downloaded installers or backups.', 'Get-FileHash -Path ".\\file.zip" -Algorithm SHA256'],
        ['Search & Replace Inside a File', 'Replace text in a UTF-8 file cleanly.', '(Get-Content -Raw -Encoding UTF8 .\\app.js) -replace "oldText", "newText" | Set-Content -Encoding UTF8 .\\app.js'],
        ['Map a Network Drive (UNC)', 'Persist or temporarily mount a Samba/Windows share.', 'net use Z: \\\\192.168.43.8\\Web /persistent:yes\n# Disconnect:\nnet use Z: /delete']
      ]
    },
    agents: {
      title: 'AI Agents, MCP & Local LLMs',
      sub: 'Multi-agent patterns, prompting idioms, tool/MCP conventions, and OpenAI-compatible local model endpoints.',
      items: [
        ['OpenAI-Compatible Chat Request', 'Works with Ollama, LM Studio, vLLM, llama.cpp, OpenAI, and compatible gateways.', 'curl http://localhost:11434/v1/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -d \'{"model":"llama3.2","messages":[{"role":"user","content":"Explain recursion in 2 lines."}]}\''],
        ['Ollama Local Model Commands', 'Pull, list, run, and inspect locally hosted models.', 'ollama list\nollama pull qwen2.5-coder:7b\nollama run llama3.2\nollama ps'],
        ['Structured JSON Output Prompt', 'Force clean, machine-parseable output from any LLM.', 'Return ONLY valid JSON matching this schema:\n{"title": string, "steps": string[], "confidence": number}\nDo not include markdown fences or extra prose.'],
        ['Multi-Agent Handoff Pattern', 'Keep Claude, Copilot, Gemini, Antigravity & local models in sync.', '1. Keep features in small standalone modules (one concern per file).\n2. Document every module & entry point in README.md.\n3. Keep secrets & local configs in .gitignore.\n4. Always test live before committing or releasing.'],
        ['MCP (Model Context Protocol) Basics', 'Standard way to connect AI agents to local tools, databases, and APIs.', 'MCP exposes 3 primitives to agents:\n• Tools (executable functions like query_db, run_tests)\n• Resources (read-only URIs/files)\n• Prompts (reusable workflow templates)'],
        ['Context & Verification Checklist', 'Avoid hallucinations and broken edits in agentic coding.', '• Read the target file before editing.\n• Prefer small, verifiable edits over huge rewrites.\n• Run a real test or live browser check after every change.\n• Separate exploration (read-only) from execution (writes).'],
        ['Python OpenAI-Compatible Client', 'Call Ollama, LM Studio, vLLM, or cloud APIs with the same code.', 'import urllib.request, json\nreq = urllib.request.Request(\n  "http://localhost:11434/v1/chat/completions",\n  data=json.dumps({"model": "llama3.2", "messages": [{"role": "user", "content": "Hello!"}]}).encode(),\n  headers={"Content-Type": "application/json"}\n)\nprint(json.loads(urllib.request.urlopen(req).read())["choices"][0]["message"]["content"])'],
        ['Tool / Function Calling JSON Schema', 'Standard tool schema accepted by OpenAI, Claude, Gemini & local models.', '{\n  "type": "function",\n  "function": {\n    "name": "lookup_word",\n    "description": "Look up a word in LibraryCraft",\n    "parameters": { "type": "object", "properties": { "word": { "type": "string" } }, "required": ["word"] }\n  }\n}'],
        ['Prompt: Strict Code Reviewer', 'Copy-paste prompt to catch bugs, edge cases, and security flaws.', 'Review the diff below for: (1) logic bugs or edge cases, (2) security/injection risks, (3) regressions. List only concrete issues with file + line number and a minimal fix.'],
        ['Prompt: Multi-Agent Handoff Summary', 'Generate a clean handoff note when switching between Claude, Copilot, Gemini & local models.', 'Summarize: (1) exact files modified/created, (2) what was verified and how, (3) any remaining TODOs or gotchas, (4) exact commands to run or deploy.'],
        ['llama.cpp Local Server Launch', 'Run a local GGUF model with an OpenAI-compatible API.', 'llama-server -m model.gguf --host 0.0.0.0 --port 8080 -c 8192 -ngl 99'],
        ['Prompt: Grounded RAG / Citation Guardrail', 'Prevent fabricated answers when querying your own documents.', 'Answer ONLY using the provided excerpts. Cite the source title for every claim. If the answer is not in the excerpts, reply: "Not found in the provided sources."']
      ]
    },
    devops: {
      title: 'Git, SQL & Docker Quick Reference',
      sub: 'Version control, GitHub CLI releases, MariaDB/SQLite queries, and Docker Compose.',
      items: [
        ['Git Daily Workflow', 'Stage, commit, check diff, and push cleanly.', 'git status --short\ngit diff --stat\ngit add -A\ngit commit -m "Describe the change"\ngit push'],
        ['GitHub CLI (gh) Repo & Release', 'Create repos and publish tagged releases from the terminal.', 'gh auth status\ngh repo create xoxide101/myrepo --public --source=. --remote=origin --push\ngh release create v1.0.0 --title "v1.0.0" --notes "Release notes"'],
        ['MariaDB / MySQL Dump & Restore', 'Back up and restore a database cleanly.', 'mysqldump -h 192.168.43.8 -P 3307 -u librarycraft -p librarycraft > backup.sql\nmysql -h 192.168.43.8 -P 3307 -u librarycraft -p librarycraft < backup.sql'],
        ['SQL Essential Queries', 'Filter, aggregate, join, and index tables.', 'SELECT word, COUNT(*) AS n FROM senses GROUP BY word ORDER BY n DESC LIMIT 20;\nCREATE INDEX idx_word ON senses(word);'],
        ['Docker & Compose Essentials', 'Start stack in background, tail logs, and shell into a container.', 'docker compose up -d\ndocker compose ps\ndocker compose logs -f --tail=100\ndocker exec -it mycontainer sh'],
        ['Git Undo, Restore & Stash', 'Safely unstage files, undo last commit (keeping edits), or stash work.', 'git restore --staged file.js\ngit reset --soft HEAD~1\ngit stash push -m "wip"\ngit stash pop'],
        ['Git Branches & Tags', 'Create a feature branch, merge back, and push annotated tags.', 'git checkout -b feature/my-change\ngit checkout master && git merge feature/my-change\ngit tag -a v1.0.0 -m "Release v1.0.0" && git push --tags'],
        ['SQL Upsert & Table Schema', 'Create a UTF-8 table and insert-or-update safely in MariaDB/MySQL.', 'CREATE TABLE notes (id VARCHAR(32) PRIMARY KEY, title VARCHAR(200), body MEDIUMTEXT) CHARSET=utf8mb4;\nINSERT INTO notes (id, title, body) VALUES ("n1", "Hello", "Text")\n  ON DUPLICATE KEY UPDATE title=VALUES(title), body=VALUES(body);'],
        ['SQLite CLI Quick Inspect', 'Explore any .sqlite / .db file from the terminal.', 'sqlite3 app.db ".tables"\nsqlite3 app.db ".schema words"\nsqlite3 -header -column app.db "SELECT * FROM words LIMIT 10;"'],
        ['Docker Cleanup (Reclaim Disk)', 'Remove stopped containers, dangling images, and unused build cache.', 'docker system df\ndocker system prune -f'],
        ['Minimal Python Dockerfile', 'Lightweight container image for a Python script or API.', 'FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nCMD ["python", "app.py"]']
      ]
    },
    sql: {
      title: 'SQL Reference (MySQL · MariaDB · MS SQL)',
      sub: 'Side-by-side copy-paste SQL & admin commands for MySQL, MariaDB, and Microsoft SQL Server (T-SQL).',
      items: [
        ['SELECT, Filter & Limit (LIMIT vs. TOP)', 'Filter rows, sort, and paginate in MySQL/MariaDB vs. MS SQL Server.', '-- MySQL / MariaDB:\nSELECT id, word, flags FROM words WHERE word LIKE \'lib%\' ORDER BY word ASC LIMIT 25 OFFSET 0;\n\n-- MS SQL Server (T-SQL):\nSELECT TOP 25 id, word, flags FROM words WHERE word LIKE \'lib%\' ORDER BY word ASC;\n-- T-SQL pagination:\nSELECT id, word FROM words ORDER BY word OFFSET 0 ROWS FETCH NEXT 25 ROWS ONLY;'],
        ['JOINs (INNER, LEFT & Anti-Join)', 'Combine tables or find rows in A that have no match in B.', 'SELECT w.word, o.def\nFROM words w\nINNER JOIN oxford o ON o.word = w.word;\n\n-- Anti-join (words with NO oxford definition):\nSELECT w.word FROM words w\nLEFT JOIN oxford o ON o.word = w.word\nWHERE o.word IS NULL;'],
        ['GROUP BY, HAVING & Aggregates', 'Summarize counts, totals, and averages by group.', 'SELECT pos, COUNT(*) AS senses, AVG(LENGTH(gloss)) AS avg_len\nFROM senses\nGROUP BY pos\nHAVING COUNT(*) > 100\nORDER BY senses DESC;'],
        ['Find & Clean Duplicate Rows', 'Detect duplicate values in any table.', 'SELECT email, COUNT(*) AS dupes\nFROM users\nGROUP BY email\nHAVING COUNT(*) > 1;'],
        ['Window Functions (ROW_NUMBER & Running Total)', 'Rank rows per group or compute running sums (MySQL 8+, MariaDB 10.2+, MS SQL).', 'SELECT word, pos, sense,\n  ROW_NUMBER() OVER (PARTITION BY word ORDER BY sense) AS rn\nFROM senses;'],
        ['Safe UPDATE / DELETE with Transaction', 'Always wrap bulk changes in a transaction so you can ROLLBACK if counts look wrong.', '-- MySQL / MariaDB:\nSTART TRANSACTION;\nUPDATE users SET role = \'editor\' WHERE id = 5;\n-- Check result, then COMMIT; or ROLLBACK;\nCOMMIT;\n\n-- MS SQL Server (T-SQL):\nBEGIN TRAN;\nUPDATE users SET role = \'editor\' WHERE id = 5;\nCOMMIT TRAN; -- or ROLLBACK TRAN;'],
        ['Upsert (Insert or Update Existing)', 'MySQL/MariaDB ON DUPLICATE KEY UPDATE vs. MS SQL MERGE.', '-- MySQL / MariaDB:\nINSERT INTO notes (id, title, body) VALUES (\'n1\', \'Title\', \'Text\')\n  ON DUPLICATE KEY UPDATE title = VALUES(title), body = VALUES(body);\n\n-- MS SQL Server (T-SQL):\nMERGE notes AS t USING (VALUES (\'n1\', \'Title\', \'Text\')) AS s(id, title, body)\n  ON t.id = s.id\nWHEN MATCHED THEN UPDATE SET title = s.title, body = s.body\nWHEN NOT MATCHED THEN INSERT (id, title, body) VALUES (s.id, s.title, s.body);'],
        ['CREATE TABLE & Auto-Increment', 'UTF-8 table creation in MySQL/MariaDB vs. MS SQL IDENTITY.', '-- MySQL / MariaDB:\nCREATE TABLE items (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  name VARCHAR(190) NOT NULL,\n  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n\n-- MS SQL Server (T-SQL):\nCREATE TABLE items (\n  id INT IDENTITY(1,1) PRIMARY KEY,\n  name NVARCHAR(190) NOT NULL,\n  created_at DATETIME2 DEFAULT SYSUTCDATETIME()\n);'],
        ['Indexes & Query Plan (EXPLAIN)', 'Speed up slow lookups and inspect whether indexes are used.', 'CREATE INDEX idx_senses_word ON senses(word);\n\n-- MySQL / MariaDB:\nEXPLAIN SELECT * FROM senses WHERE word = \'library\';\n\n-- MS SQL Server (T-SQL):\nSET STATISTICS IO ON;\nSET STATISTICS TIME ON;\nSELECT * FROM senses WHERE word = \'library\';'],
        ['NULLs, Strings & Dates', 'Cross-engine COALESCE vs. IFNULL/ISNULL and date math.', '-- Standard (all 3 engines):\nSELECT COALESCE(nickname, username, \'Guest\') FROM users;\n\n-- MySQL / MariaDB:\nSELECT IFNULL(note, \'\'), DATE_ADD(NOW(), INTERVAL 7 DAY);\n\n-- MS SQL Server (T-SQL):\nSELECT ISNULL(note, \'\'), DATEADD(day, 7, GETDATE());'],
        ['Users & Permissions (MySQL/MariaDB vs. MS SQL)', 'Create a least-privilege application account.', '-- MySQL / MariaDB:\nCREATE USER \'appuser\'@\'%\' IDENTIFIED BY \'StrongPass!\';\nGRANT SELECT, INSERT, UPDATE, DELETE ON librarycraft.* TO \'appuser\'@\'%\';\nFLUSH PRIVILEGES;\n\n-- MS SQL Server (T-SQL):\nCREATE LOGIN appuser WITH PASSWORD = \'StrongPass!\';\nUSE librarycraft; CREATE USER appuser FOR LOGIN appuser;\nALTER ROLE db_datareader ADD MEMBER appuser;\nALTER ROLE db_datawriter ADD MEMBER appuser;'],
        ['Inspect Tables & DB Sizes', 'List databases, tables, columns, and disk usage.', '-- MySQL / MariaDB:\nSHOW DATABASES;\nSHOW TABLES;\nDESCRIBE words;\n\n-- MS SQL Server (T-SQL):\nSELECT name FROM sys.databases;\nSELECT name FROM sys.tables ORDER BY name;\nEXEC sp_help \'words\';'],
        ['Backup & Restore (mysqldump vs. T-SQL BACKUP)', 'Full database backup and restore commands.', '# MySQL / MariaDB (CLI):\nmysqldump -h 192.168.43.8 -P 3307 -u librarycraft -p --single-transaction librarycraft > backup.sql\nmysql -h 192.168.43.8 -P 3307 -u librarycraft -p librarycraft < backup.sql\n\n-- MS SQL Server (T-SQL):\nBACKUP DATABASE librarycraft TO DISK = \'C:\\Backups\\librarycraft.bak\' WITH FORMAT, COMPRESSION;\nRESTORE DATABASE librarycraft FROM DISK = \'C:\\Backups\\librarycraft.bak\' WITH REPLACE;']
      ]
    },
    web: {
      title: 'Web Reference (JavaScript · HTML · CSS)',
      sub: 'Modern vanilla JS, DOM/Fetch, responsive CSS Grid/Flexbox, and HTML5 patterns.',
      items: [
        ['Fetch JSON (GET & POST)', 'Clean async HTTP requests in browser JavaScript.', 'const data = await (await fetch("api/api.php?action=info")).json();\n\nconst resp = await fetch("api/save.php", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify({ key: "value" })\n});'],
        ['DOM & Event Delegation', 'Handle clicks on dynamic elements with one listener.', 'document.addEventListener("click", e => {\n  const btn = e.target.closest("[data-action]");\n  if (!btn) return;\n  console.log(btn.dataset.action);\n});'],
        ['localStorage Safe Helper', 'Read and write JSON safely even in private browsing.', 'const store = {\n  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },\n  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }\n};'],
        ['Responsive CSS Grid & Flexbox', 'Auto-wrapping cards and centered flex rows without media queries.', '.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }\n.row  { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }'],
        ['CSS Variables & Dark Mode', 'Clean light/dark theming with CSS custom properties.', ':root { --bg: #fff; --fg: #222; }\n:root[data-theme="dark"] { --bg: #141414; --fg: #f0f0f0; }\nbody { background: var(--bg); color: var(--fg); }']
      ]
    },
    server: {
      title: 'PHP, Apache & Nginx Reference',
      sub: 'PDO parameterized queries, JSON API headers, Apache .htaccess, and Nginx reverse proxies.',
      items: [
        ['PHP PDO Safe Parameterized Query', 'Always use prepared statements to prevent SQL injection.', '$pdo = new PDO($dsn, $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);\n$st = $pdo->prepare("SELECT word, def FROM oxford WHERE word = ?");\n$st->execute([$word]);\n$rows = $st->fetchAll(PDO::FETCH_ASSOC);'],
        ['PHP JSON API Response Helper', 'Return clean UTF-8 JSON with proper status codes.', 'header("Content-Type: application/json; charset=utf-8");\nheader("X-Content-Type-Options: nosniff");\nhttp_response_code(200);\necho json_encode(["ok" => true, "data" => $rows], JSON_UNESCAPED_UNICODE);'],
        ['Apache .htaccess (CORS & Clean Headers)', 'Enable gzip compression and security headers.', 'Header set X-Content-Type-Options "nosniff"\nHeader set X-Frame-Options "SAMEORIGIN"\nAddOutputFilterByType DEFLATE text/html text/css application/javascript application/json'],
        ['Nginx Reverse Proxy Block', 'Proxy a local app port cleanly behind Nginx.', 'location /app/ {\n  proxy_pass http://127.0.0.1:8080/;\n  proxy_set_header Host $host;\n  proxy_set_header X-Real-IP $remote_addr;\n}']
      ]
    },
    systems: {
      title: 'C, C++ & Rust Quick Reference',
      sub: 'Compiling, memory safety, Cargo/GCC commands, and core templates.',
      items: [
        ['Compile C / C++ with Warnings (GCC/Clang)', 'Build with strict warnings and optimization.', 'gcc -O2 -Wall -Wextra -o app main.c\ng++ -std=c++20 -O2 -Wall -Wextra -o app main.cpp'],
        ['Rust Cargo Daily Commands', 'Create, run, test, lint, and build release binaries.', 'cargo new myapp\ncargo run\ncargo test\ncargo clippy\ncargo build --release'],
        ['Rust Read File & Error Handling', 'Idiomatic Result propagation with ?.', 'use std::{fs, error::Error};\nfn main() -> Result<(), Box<dyn Error>> {\n    let text = fs::read_to_string("notes.txt")?;\n    println!("{} bytes", text.len());\n    Ok(())\n}']
      ]
    }
  };

  function loadCustom() { try { return JSON.parse(localStorage.getItem('lc.techdocs.custom') || '[]'); } catch (e) { return []; } }
  function saveCustom(arr) { try { localStorage.setItem('lc.techdocs.custom', JSON.stringify(arr)); } catch (e) {} }

  const TD = { section: 'python', q: '', custom: loadCustom() };

  function renderTechDocs(host, ctx, sec) {
    if (sec && DOCS[sec]) TD.section = sec;
    const { h, copyText, toast } = ctx;
    host.replaceChildren();
    const cur = DOCS[TD.section] || DOCS.python;

    const page = h('div', { class: 'page basic-page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Tech & AI Documentation Handbook' }),
        h('p', { class: 'sub', text: 'Searchable, click-to-copy guides for Python, Linux/Bash, PowerShell, AI Agents/MCP, and Git/SQL/Docker — plus your own documented snippets.' })
      )
    );

    const tabs = h('div', { class: 'seg-inline' });
    [
      ['python', '🐍 Python'],
      ['linux', '🐧 Linux / Bash'],
      ['powershell', '⚡ PowerShell'],
      ['sql', '🗄 SQL (MySQL · MariaDB · MSSQL)'],
      ['web', '🌐 JS · HTML · CSS'],
      ['server', '🐘 PHP · Apache · Nginx'],
      ['systems', '⚙ C · C++ · Rust'],
      ['agents', '🤖 AI Agents'],
      ['devops', '🛠 Git · Docker']
    ].forEach(([k, lbl]) => {
      tabs.append(h('button', {
        type: 'button', class: TD.section === k ? 'on' : '', text: lbl,
        onclick: () => { TD.section = k; renderTechDocs(host, ctx); if (ctx.syncRibbon) ctx.syncRibbon(); }
      }));
    });

    const qIn = h('input', { type: 'text', class: 'math-in', value: TD.q, placeholder: 'Search commands & snippets across all sections (e.g. venv, rsync, ollama, mysqldump, Invoke-RestMethod)…' });
    const listBox = h('div', { class: 'ref-list' });

    function drawList() {
      listBox.replaceChildren();
      const q = qIn.value.trim().toLowerCase();
      TD.q = qIn.value;
      const entries = [];
      if (q) {
        Object.entries(DOCS).forEach(([k, secObj]) => {
          secObj.items.forEach(it => {
            if (it.join(' ').toLowerCase().includes(q)) entries.push({ sec: k, title: it[0], desc: it[1], code: it[2] });
          });
        });
        TD.custom.forEach((c, idx) => {
          if ((c.title + ' ' + c.desc + ' ' + c.code + ' ' + c.sec).toLowerCase().includes(q)) entries.push(Object.assign({ customIdx: idx }, c));
        });
      } else {
        TD.custom.forEach((c, idx) => { if (c.sec === TD.section) entries.push(Object.assign({ customIdx: idx }, c)); });
        cur.items.forEach(it => entries.push({ sec: TD.section, title: it[0], desc: it[1], code: it[2] }));
      }

      if (!entries.length) { listBox.append(h('p', { class: 'empty', text: 'No matching snippets.' })); return; }
      entries.forEach(it => {
        listBox.append(
          h('div', { class: 'card cf-card' },
            h('div', { class: 'f-head' },
              h('strong', { text: it.title }),
              h('span', { class: 'pill', text: it.sec.toUpperCase() }),
              h('button', { type: 'button', class: 'btn sm pri', style: 'margin-left:auto', text: '📋 Copy', onclick: () => copyText(it.code, 'Copied ' + it.title) }),
              it.customIdx != null ? h('button', { type: 'button', class: 'btn sm', text: '✕', onclick: () => { TD.custom.splice(it.customIdx, 1); saveCustom(TD.custom); drawList(); } }) : null
            ),
            h('p', { class: 'dim', style: 'margin:2px 0 6px', text: it.desc }),
            h('pre', { class: 'st-m', text: it.code })
          )
        );
      });
    }
    qIn.addEventListener('input', drawList);

    // Add Custom Snippet drawer
    const addDet = h('details', { class: 'card', style: 'margin-top:12px' }, h('summary', { style: 'cursor:pointer;font-weight:600', text: '+ Document Your Own Command or Note in This Section' }));
    const cTitle = h('input', { type: 'text', class: 'math-in', placeholder: 'Title (e.g. Deploy LibraryCraft to .8)' });
    const cDesc = h('input', { type: 'text', class: 'math-in', placeholder: 'Short description' });
    const cCode = h('textarea', { class: 'math-ta sharp-code', rows: 3, placeholder: 'Command, script, or reference snippet…' });
    addDet.append(
      h('div', { class: 'math-row', style: 'margin-top:8px' }, cTitle, cDesc),
      cCode,
      h('div', { class: 'math-row' }, h('button', {
        type: 'button', class: 'btn pri sm', text: '💾 Save to ' + TD.section.toUpperCase(),
        onclick: () => {
          if (!cTitle.value.trim() || !cCode.value.trim()) { toast('Enter a title and snippet'); return; }
          TD.custom.unshift({ sec: TD.section, title: cTitle.value.trim(), desc: cDesc.value.trim(), code: cCode.value.trim() });
          saveCustom(TD.custom);
          cTitle.value = ''; cDesc.value = ''; cCode.value = '';
          toast('Saved custom doc snippet');
          drawList();
        }
      }))
    );

    page.append(tabs, h('div', { class: 'math-row' }, qIn), listBox, addDet);
    host.append(page);
    drawList();
  }

  LC.techdocs = { state: TD, DOCS, render: renderTechDocs };
})();
