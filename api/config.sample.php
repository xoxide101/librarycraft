<?php
// Copy to config.php and edit. config.php is git-ignored and must not be committed.
// The API only reads, so give the database user SELECT rights only.
return [
    // SQLite file produced by build/build_data.py (path is relative to this folder):
    'dsn' => 'sqlite:../data/librarycraft.db',

    // MariaDB / MySQL (see docs/DATABASES.md):
    // 'dsn'  => 'mysql:host=DB_HOST;port=3306;dbname=librarycraft;charset=utf8mb4',
    // 'user' => 'librarycraft_ro',
    // 'pass' => 'CHANGE_ME',
];
