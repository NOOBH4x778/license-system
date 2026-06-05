const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('./db');
const path = require('path');

const app = express();
const SECRET = 'your-super-secret-key-change-this';

app.use(cors());
app.use(express.json());
app.use(cookieParser());
app.use(express.static('public'));

function adminAuth(req, res, next) {
  const token = req.cookies.adminToken || req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const decoded = jwt.verify(token, SECRET);
    if (decoded.role !== 'admin') throw new Error();
    req.admin = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

app.post('/api/admin/login', async (req, res) => {
  const { username, password } = req.body;
  const user = db.getUser(username);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const match = bcrypt.compareSync(password, user.password);
  if (!match) return res.status(401).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user.id, role: 'admin' }, SECRET, { expiresIn: '7d' });
  res.cookie('adminToken', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 });
  res.json({ success: true });
});

app.post('/api/admin/generate', adminAuth, (req, res) => {
  const { device_id, expiry_days = 30, notes = '' } = req.body;
  if (!device_id) return res.status(400).json({ error: 'device_id required' });
  const license_key = crypto.createHash('sha256')
    .update(`${device_id}-${Date.now()}-${Math.random()}`)
    .digest('hex')
    .substring(0, 16);
  const expires_at = new Date(Date.now() + expiry_days * 24 * 60 * 60 * 1000).toISOString();
  const keyObj = {
    device_id,
    license_key,
    status: 'active',
    created_at: new Date().toISOString(),
    expires_at,
    notes
  };
  db.saveKey(keyObj);
  res.json({ license_key, device_id, expires_at });
});

app.get('/api/admin/keys', adminAuth, (req, res) => {
  const keys = db.getAllKeys();
  res.json(keys);
});

app.post('/api/admin/revoke', adminAuth, (req, res) => {
  const { license_key } = req.body;
  db.updateKeyStatus(license_key, 'revoked');
  res.json({ success: true });
});

app.post('/api/admin/delete', adminAuth, (req, res) => {
  const { license_key } = req.body;
  db.deleteKey(license_key);
  res.json({ success: true });
});

app.post('/api/verify', (req, res) => {
  const { device_id, license_key } = req.body;
  if (!device_id || !license_key) return res.status(400).json({ valid: false, reason: 'Missing data' });
  const row = db.getKeyByDeviceAndLicense(device_id, license_key);
  if (!row) return res.json({ valid: false, reason: 'Invalid key' });
  if (row.status !== 'active') return res.json({ valid: false, reason: 'Revoked' });
  if (new Date(row.expires_at) < new Date()) return res.json({ valid: false, reason: 'Expired' });
  res.json({ valid: true, expires_at: row.expires_at });
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => console.log(`Admin panel running on http://localhost:${PORT}/admin`));
