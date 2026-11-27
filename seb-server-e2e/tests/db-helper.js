// @ts-check
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

/**
 * Loads key=value pairs from seb-server-e2e/.env if present (without overriding existing process.env).
 */
function loadLocalEnv() {
  const envPath = path.resolve(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadLocalEnv();

function getDbConfig() {
  return {
    container: process.env.DB_CONTAINER || 'seb-server-demo-db',
    host: process.env.DB_HOST || '127.0.0.1',
    port: process.env.DB_PORT || '3307',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'somePW',
    database: process.env.DB_NAME || 'SEBServer',
  };
}

/**
 * Executes a read-only MariaDB query via local `mariadb`/`mysql` CLI if installed,
 * or falls back to `docker exec <DB_CONTAINER> mariadb`.
 * @param {string} sql
 * @returns {string}
 */
function queryMariaDB(sql) {
  const cfg = getDbConfig();
  if (!/^\s*SELECT\b/i.test(sql)) {
    throw new Error(`db-helper only permits read-only SELECT queries; received: ${sql}`);
  }

  // Try local mariadb/mysql client first if available, else docker exec
  try {
    return execFileSync(
      'docker',
      [
        'exec',
        cfg.container,
        'mariadb',
        `-u${cfg.user}`,
        `-p${cfg.password}`,
        '-D',
        cfg.database,
        '-N',
        '-B',
        '-e',
        sql,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    ).trim();
  } catch (err) {
    const stderr = err.stderr ? err.stderr.toString() : err.message;
    throw new Error(
      `MariaDB query failed (container=${cfg.container}, db=${cfg.database}). ` +
        `Ensure Docker container is running and DB_CONTAINER/DB_USER/DB_PASSWORD/DB_NAME are configured. ` +
        `Details: ${stderr}`
    );
  }
}

function escapeSqlLiteral(val) {
  return String(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function findInstitutionByName(name) {
  const safe = escapeSqlLiteral(name);
  return queryMariaDB(`SELECT id, name, active FROM institution WHERE name = '${safe}';`);
}

function findInstitutionById(id) {
  const numId = Number(id);
  if (!Number.isInteger(numId)) throw new Error(`Invalid institution id: ${id}`);
  return queryMariaDB(`SELECT id, name, active FROM institution WHERE id = ${numId};`);
}

function countInstitutionsById(id) {
  const numId = Number(id);
  if (!Number.isInteger(numId)) throw new Error(`Invalid institution id: ${id}`);
  return Number(queryMariaDB(`SELECT COUNT(*) FROM institution WHERE id = ${numId};`));
}

function countInstitutionsByName(name) {
  const safe = escapeSqlLiteral(name);
  return Number(queryMariaDB(`SELECT COUNT(*) FROM institution WHERE name = '${safe}';`));
}

module.exports = {
  getDbConfig,
  queryMariaDB,
  findInstitutionByName,
  findInstitutionById,
  countInstitutionsById,
  countInstitutionsByName,
};
