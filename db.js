const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'data.json');

function initDB() {
  if (!fs.existsSync(DB_PATH)) {
    const defaultData = {
      users: [{ id: 1, username: 'admin', password: bcrypt.hashSync('admin123', 10) }],
      license_keys: []
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(defaultData, null, 2));
  }
}

function readDB() {
  const data = fs.readFileSync(DB_PATH);
  return JSON.parse(data);
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function getUser(username) {
  const db = readDB();
  return db.users.find(u => u.username === username);
}

function getAllKeys() {
  const db = readDB();
  return db.license_keys.sort((a,b) => new Date(b.created_at) - new Date(a.created_at));
}

function saveKey(keyObj) {
  const db = readDB();
  const existingIndex = db.license_keys.findIndex(k => k.device_id === keyObj.device_id);
  if (existingIndex !== -1) {
    db.license_keys[existingIndex] = keyObj;
  } else {
    db.license_keys.push(keyObj);
  }
  writeDB(db);
}

function updateKeyStatus(license_key, status) {
  const db = readDB();
  const key = db.license_keys.find(k => k.license_key === license_key);
  if (key) key.status = status;
  writeDB(db);
}

function deleteKey(license_key) {
  const db = readDB();
  db.license_keys = db.license_keys.filter(k => k.license_key !== license_key);
  writeDB(db);
}

function getKeyByDeviceAndLicense(device_id, license_key) {
  const db = readDB();
  return db.license_keys.find(k => k.device_id === device_id && k.license_key === license_key);
}

initDB();

module.exports = { getUser, getAllKeys, saveKey, updateKeyStatus, deleteKey, getKeyByDeviceAndLicense };
