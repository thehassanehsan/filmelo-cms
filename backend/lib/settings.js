const { pool } = require('../db/schema');
const getSetting = async (key, fallback = null) => (await pool.query('SELECT value FROM app_settings WHERE key=$1', [key])).rows[0]?.value ?? fallback;
const setSetting = (key, value) => pool.query(`INSERT INTO app_settings (key,value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=NOW()`, [key, JSON.stringify(value)]);
const dropSetting = (key) => pool.query('DELETE FROM app_settings WHERE key=$1', [key]);
module.exports = { getSetting, setSetting, dropSetting };
