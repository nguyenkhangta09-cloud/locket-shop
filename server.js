require('dotenv').config();
const express = require('express');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = (process.env.SOURCE_API_URL || 'https://caidat.xyz/api/v1').replace(/\/+$/, '');
const API_KEY = process.env.SOURCE_API_KEY;

app.use(express.json({ limit: '15mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Hàm gọi API nguồn chung
async function callSource(apiPath, { method = 'GET', body = null, idempotencyKey = null } = {}) {
  if (!API_KEY) {
    throw new Error('Thiếu SOURCE_API_KEY trên server');
  }

  const headers = {
    'Authorization': `Bearer ${API_KEY}`,
    'Accept': 'application/json'
  };

  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }
  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  const res = await fetch(`${BASE_URL}${apiPath}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  return { status: res.status, data };
}

function u(username) {
  return encodeURIComponent(String(username || '').trim().replace(/^@/, ''));
}

// --- 1. VÍ, GÓI & NẠP TIỀN ---
app.get('/api/me', async (req, res) => {
  try {
    const r = await callSource('/me');
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/plans', async (req, res) => {
  try {
    const r = await callSource('/plans');
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/wallet/topups', async (req, res) => {
  try {
    const r = await callSource('/wallet/topups', { method: 'POST', body: req.body });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/wallet/topups/:code', async (req, res) => {
  try {
    const r = await callSource(`/wallet/topups/${encodeURIComponent(req.params.code)}`);
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// --- 2. TRA CỨU, MUA GÓI, DÙNG THỬ & DNS ---
app.get('/api/lookup', async (req, res) => {
  try {
    const input = encodeURIComponent(req.query.input || '');
    const r = await callSource(`/lookup?input=${input}`);
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/accounts/:username', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}`);
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/accounts/:username/dns', async (req, res) => {
  try {
    const inc = req.query.include_mobileconfig ? `?include_mobileconfig=${encodeURIComponent(req.query.include_mobileconfig)}` : '';
    const r = await callSource(`/accounts/${u(req.params.username)}/dns${inc}`);
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/accounts/:username/dns/rotate', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/dns/rotate`, { method: 'POST', body: req.body || {} });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const idem = req.headers['idempotency-key'] || `ord-${crypto.randomUUID()}`;
    const r = await callSource('/orders', { method: 'POST', body: req.body, idempotencyKey: idem });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/trials', async (req, res) => {
  try {
    const r = await callSource('/trials', { method: 'POST', body: req.body });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// --- 3. GHI CHÚ GHIM & TUYẾT RƠI ---
app.post('/api/accounts/:username/pinned-note', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/pinned-note`, { method: 'POST', body: req.body });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/accounts/:username/pinned-note/effect', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/pinned-note/effect`, { method: 'POST', body: req.body });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/accounts/:username/pinned-note', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/pinned-note`, { method: 'DELETE' });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/accounts/:username/animated-notes', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/animated-notes`, { method: 'PUT', body: req.body });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// --- 4. KHUNG PHOTOBOOTH ---
app.get('/api/accounts/:username/frames', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/frames`);
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/accounts/:username/frames', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/frames`, { method: 'POST', body: req.body });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.delete('/api/accounts/:username/frames/:frameId', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/frames/${encodeURIComponent(req.params.frameId)}`, { method: 'DELETE' });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/accounts/:username/frames', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/frames`, { method: 'DELETE' });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
// --- 5. KEY AI CLOUDFLARE ---
app.post('/api/accounts/:username/ai-key', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/ai-key`, { method: 'POST', body: req.body });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/accounts/:username/ai-key/test', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/ai-key/test`, { method: 'POST', body: req.body || {} });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// --- 6. CÁ NHÂN HÓA & PREFERENCES ---
app.put('/api/accounts/:username/preferences', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/preferences`, { method: 'PUT', body: req.body });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.get('/api/accounts/:username/preferences', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/preferences`);
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/accounts/:username/preferences/preview', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/preferences/preview`);
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
// --- 7. GÓC VUI XP ---
app.post('/api/fun/checkin', async (req, res) => {
  try {
    const r = await callSource('/fun/checkin', { method: 'POST', body: req.body || {} });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/fun/redeem', async (req, res) => {
  try {
    const r = await callSource('/fun/redeem', { method: 'POST', body: req.body || {} });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// --- 8. 5 APP TẶNG KÈM, WIDGET 7 NGÀY, ĐĨA NHẠC, DIAGNOSE ---
app.get('/api/accounts/:username/bonus-apps', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/bonus-apps`);
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/accounts/:username/bonus-apps/:appName', async (req, res) => {
  try {
    const appSlug = encodeURIComponent(req.params.appName);
    const r = await callSource(`/accounts/${u(req.params.username)}/bonus-apps/${appSlug}`, {
      method: 'PUT',
      body: req.body
    });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/accounts/:username/music-note', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/music-note`, { method: 'PUT', body: req.body });
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/accounts/:username/diagnose', async (req, res) => {
  try {
    const r = await callSource(`/accounts/${u(req.params.username)}/diagnose`);
    res.status(r.status).json(r.data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server chạy tại cổng ${PORT}`);
});
