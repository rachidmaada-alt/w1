// خادم بسيط بـ Express يعمل كبروكسي لمفتاح OpenWeatherMap
// يتوقع وجود ملف .env يحتوي على OPENWEATHER_API_KEY=مفتاحك
const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.static('public')); // ضع ملفات الواجهة في مجلد public إن أردت

const API_KEY = process.env.OPENWEATHER_API_KEY;
if (!API_KEY) {
  console.warn('تحذير: لا يوجد OPENWEATHER_API_KEY في المتغيرات البيئية. تأكد من إعداد .env');
}

const BASE = 'https://api.openweathermap.org/data/2.5';

function buildUrl(path, params = {}) {
  const url = new URL(BASE + path);
  Object.entries({ ...params, appid: API_KEY, units: 'metric', lang: 'ar' }).forEach(([k,v]) => {
    if (v !== undefined && v !== null) url.searchParams.set(k, v);
  });
  return url.toString();
}

app.get('/api/weather', async (req, res) => {
  try {
    const { city, lat, lon } = req.query;
    let url;
    if (lat && lon) {
      url = buildUrl('/weather', { lat, lon });
    } else if (city) {
      url = buildUrl('/weather', { q: city });
    } else {
      return res.status(400).json({ message: 'مطلوب city أو lat+lon' });
    }
    const r = await fetch(url);
    const data = await r.json();
    res.status(r.status).json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/forecast', async (req, res) => {
  try {
    const { city, lat, lon } = req.query;
    let url;
    if (lat && lon) {
      url = buildUrl('/forecast', { lat, lon });
    } else if (city) {
      url = buildUrl('/forecast', { q: city });
    } else {
      return res.status(400).json({ message: 'مطلوب city أو lat+lon' });
    }
    const r = await fetch(url);
    const data = await r.json();
    res.status(r.status).json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));