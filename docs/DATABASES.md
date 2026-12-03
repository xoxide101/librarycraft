# Choosing where LibraryCraft reads its data

LibraryCraft always keeps the word list in memory. Only the entries differ by backend. Pick one under **Data** in the app.

| Backend | Setup | Notes |
|---|---|---|
| Built-in files | none | Static shards in `data/s/`. Works from any web server and offline. |
| Server database | `api/api.php` + a database | SQLite, MariaDB or MySQL through PDO. Tested with SQLite and MariaDB 11. |
| Browser database | planned | sql.js/OPFS, for people with no server at all. |

## SQLite (simplest server option)

`data/librarycraft.db` is built by `build/build_data.py`. Copy `api/config.sample.php` to `api/config.php`
(the default already points at that file), then in the app choose **Server database** and enter `api/api.php`.
PHP needs `pdo_sqlite`.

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
