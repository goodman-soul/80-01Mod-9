const path = require('path');
const fs = require('fs');

class Database {
  constructor() {
    const dbDir = path.resolve(__dirname, '../../data');
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    
    const Database = require('better-sqlite3');
    const dbPath = process.env.DB_PATH || './data/elderly_platform.db';
    this.db = new Database(path.resolve(__dirname, '../../', dbPath));
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');
  }

  getConnection() {
    return this.db;
  }

  close() {
    this.db.close();
  }
}

module.exports = new Database();
