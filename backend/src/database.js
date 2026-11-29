require("dotenv").config();

const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

const defaultDataDir = path.join(__dirname, "../data");
const databasePath = process.env.HELP_DESK_DB_PATH || path.join(defaultDataDir, "helpdesk.db");
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const db = new sqlite3.Database(databasePath);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      requester TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Outros',
      priority TEXT NOT NULL DEFAULT 'Média',
      status TEXT NOT NULL DEFAULT 'Aberto',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.run("CREATE INDEX IF NOT EXISTS idx_tickets_status_created_at ON tickets(status, created_at)");
  db.run("CREATE INDEX IF NOT EXISTS idx_tickets_priority_created_at ON tickets(priority, created_at)");
});

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows));
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => err ? reject(err) : resolve(row));
  });
}

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

function close() {
  return new Promise((resolve, reject) => {
    db.close(err => err ? reject(err) : resolve());
  });
}

module.exports = { db, all, get, run, close };
