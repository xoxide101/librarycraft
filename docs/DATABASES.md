# Choosing where LibraryCraft reads its data

LibraryCraft always keeps the word list in memory. Only the entries differ by backend. Pick one under **Data** in the app.

| Backend | Setup | Notes |
|---|---|---|
| Built-in files | none | Static shards in `data/s/`. Works from any web server and offline. |
| Server database | `api/api.php` + a database | SQLite, MariaDB or MySQL through PDO. Tested with SQLite and MariaDB (10.5 and 11). |
| Browser database | planned | sql.js/OPFS, for people with no server at all. |

## The stand-alone database

Everything lives in one database: the dictionary and thesaurus tables, the Reference tables (`ref_terms`, `ref_emoji`, `ref_urban`), a `meta` table, and `user_records` for entries you add yourself.

- `data/librarycraft.db` is the SQLite copy.
- `data/sql/librarycraft_full.sql` (and `.sql.gz`) is a complete MariaDB / MySQL dump. Import with `mariadb -u USER -p < librarycraft_full.sql`. It drops and recreates the data tables, and only creates `user_records` if it is missing, so re-importing a newer dump updates the dictionary and keeps your records.
- `python build/dbdump.py` rewrites the dump from the SQLite file.

### Updating, and refreshing the offline copy

1. **Server database:** open `setup.php`, enter the admin login, and use **Sync**. It reloads only the tables whose row counts differ and never touches `user_records`.
2. **Your own entries:** in the app, Fill in (or Data) > **Export SQL** gives a `.sql` file of `REPLACE INTO user_records` statements. Import it into the database.
3. **Back to the offline files:** `python build/export_static.py` rebuilds `data/` and `ref/` from the database, with your records merged in as My additions. For a server database use `--mysql HOST:PORT:DB:USER:PASS` (needs `pip install pymysql`). Use `--out FOLDER` to write somewhere else.

An export from the SQLite file reproduces the original offline files exactly (all shards, lists and Reference data compare equal).


## SQLite (simplest server option)

`data/librarycraft.db` is built by `build/build_data.py`. Copy `api/config.sample.php` to `api/config.php`
(the default already points at that file), then in the app choose **Server database** and enter `api/api.php`.
PHP needs `pdo_sqlite`.

## Accounts and permissions

The server database can hold accounts (tables `users` and `user_records`, created automatically). Open **Data › Account & users** in the app.

- **Claim the admin:** the first time, the page offers "Claim the admin account". You need the one-time code from `librarycraft.claim.php` in the LibraryCraft folder on the server. It cannot be read through the web, only by someone with file access, so a stranger on the network cannot claim your library. The file is deleted once the account exists.
- **Roles:** *admin* (everything, adds and manages users), *editor* (saves and changes records), *viewer* (signs in and reads records). Admins can change roles, disable accounts, set passwords and delete users; the last active admin cannot be removed.
- **Records on the server:** signed-in admins and editors can save their own entries to `user_records` (or turn on automatic saving) and load what others saved.
- **Passwords:** stored only as hashes (PHP `password_hash`), at least 10 characters. Five wrong attempts lock an account for 15 minutes.
- **Reset:** create an empty file named `reset.allow` in the LibraryCraft folder on the server (valid 30 minutes, deleted after one use), then use "Forgot the password?" on the sign-in page. Proof of server access replaces email, so no mail server is needed.
- The database user needs permission to create tables and to insert, update and delete in `users` and `user_records`.

## MariaDB / MySQL (QNAP, Proxmox, container)

On a QNAP, the MariaDB 10 package listens on **port 3307** (not 3306) and on the socket `/var/run/mariadb10.sock`. Use `host=127.0.0.1;port=3307` in `librarycraft.server.php`, or `unix_socket=/var/run/mariadb10.sock`.

1. Create the schema and load the data. From `data/sql/`:
   - Linux/QNAP: `./import.sh -h DB_HOST -u root -p`
   - Windows: `./import.ps1`
   The database uses `utf8mb4_bin` so that `Cafe` and `Café` stay different words. The server must allow `local_infile`.
2. Create a read-only user:
   ```sql
   CREATE USER 'librarycraft_ro'@'%' IDENTIFIED BY 'a-long-random-password';
   GRANT SELECT ON librarycraft.* TO 'librarycraft_ro'@'%';
   ```
3. Copy `api/config.sample.php` to `api/config.php` and set the `mysql:` DSN, user and password. Keep `config.php` out of git.
   PHP needs `pdo_mysql`.
4. In the app: **Data → Server database → `api/api.php` → Test and use**.

## Container

`docs/docker-compose.yml` starts MariaDB. In `docs/`:

```
cp .env.example .env          # set LC_ROOT_PASSWORD
docker compose up -d
docker compose exec -T db sh -c 'cd /import && mariadb --local-infile=1 -uroot -p"$MARIADB_ROOT_PASSWORD" < schema.sql && mariadb --local-infile=1 -uroot -p"$MARIADB_ROOT_PASSWORD" < load.sql'
```

Then create the read-only user above. The same file works on Docker in a Proxmox VM/LXC and in QNAP Container Station.

## API

Read-only, prepared statements only; database errors are logged, never returned.
`?action=info`, `index`, `lists`, `entry&word=...`.
