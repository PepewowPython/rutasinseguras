import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import { DB_CONFIG } from './config.js';
import { createStore } from '../store.js';

const DB_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'db.json');

let pool = null;
let ready = false;

export async function initDatabase() {
  try {
    const configured = [process.env.DB_HOST, process.env.DB_PORT, process.env.DB_USER, process.env.DB_NAME];
    if (!configured.some(Boolean)) {
      console.log('MySQL no configurado: se usa el archivo db.json (modo demo, funciones limitadas).');
      return;
    }
    pool = mysql.createPool(DB_CONFIG);
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    ready = true;
    console.log(`MySQL conectado: ${DB_CONFIG.database}@${DB_CONFIG.host}:${DB_CONFIG.port}`);
  } catch (error) {
    console.warn('MySQL no disponible; se usa db.json:', error.message);
    pool = null;
    ready = false;
  }
}

async function readDB() {
  try {
    return JSON.parse(await fs.readFile(DB_PATH, 'utf-8'));
  } catch (error) {
    console.error('Error leyendo db.json:', error.message);
    return { users: [], incidents: [], zones: [] };
  }
}
const writeDB = (data) => fs.writeFile(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');

export const store = createStore({ getPool: () => pool, isReady: () => ready, readDB, writeDB });
