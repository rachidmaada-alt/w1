// إعداد بسيط: ضع USE_PROXY = true إذا استخدمت خادم Node (موصى به).
// إذا أردت الاستدعاء المباشر من المتصفح فعيّن USE_PROXY = false و ضع API_KEY.
// ملاحظة: وضع المفتاح مباشرة في هذا الملف يعرضه للمستخدمين — لا ترفع هذا إلى مستودع عام إذا لم تكن تريد كشف المفتاح.
const USE_PROXY = false; // true => fetch('/api/...'), false => استدعاء مباشر إلى OpenWeatherMap
const API_KEY = "cbf0bf8b9762d0c25b600d9ee832174d"; // تم وضع مفتاحك هنا (مباشر من المتصفح)

const el = id => document.getElementById(id);
const searchBtn = el('searchBtn');
const cityInput = el('cityInput');
const locBtn = el('locBtn');
const errorBox = el('error');
const currentCard = el('current');
const forecastSection = el('forecast');

searchBtn.addEventListener('click', () => {
  const q = cityInput.value.trim();
  if (!q) return showError('أدخل اسم مدينة للبحث.');
  getWeatherByCity(q);
});
cityInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') searchBtn.click();
});

locBtn.addEventListener('click', () => {
  if (!navigator.geolocation) return showError('المتصفح لا يدعم تحديد الموقع.');
  navigator.geolocation.getCurrentPosition(
    pos => {
      const { latitude, longitude } = pos.coords;
      getWeatherByCoords(latitude, longitude);
    },
    err => showError('فشل الحصول على الموقع: ' + (err.message || err.code))
  );
});

function showError(msg){
  errorBox.textContent = msg;
  errorBox.classList.remove('hidden');
}
function clearError(){
  errorBox.classList.add('hidden');
  errorBox.textContent = '';
}

async function getJSON(url){
  const res = await fetch(url);
  if (!res.ok) {
    const t = await res.text();
    throw new Error(t || res.statusText);
  }
  return res.json();
}

async function getWeatherByCity(city){
  clearError();
  try{
    const current = await fetchCurrent(city);
    const forecast = await fetchForecast(city);
    renderCurrent(current);
    renderForecast(forecast);
  }catch(e){
    showError('خطأ عند جلب البيانات: ' + e.message);
  }
}

async function getWeatherByCoords(lat, lon){
  clearError();
  try{
    const current = await fetchCurrentByCoords(lat, lon);
    const forecast = await fetchForecastByCoords(lat, lon);
    renderCurrent(current);
    renderForecast(forecast);
  }catch(e){
    showError('خطأ عند جلب البيانات: ' + e.message);
  }
}

function apiUrl(path){
  if (USE_PROXY){
    return `/api/${path}`;
  } else {
    // direct OpenWeatherMap endpoint
    if (path.startsWith('weather')) {
      // weather?q=City
      return `https://api.openweathermap.org/data/2.5/${path}&appid=${API_KEY}&units=metric&lang=ar`;
    } else if (path.startsWith('forecast')){
      return `https://api.openweathermap.org/data/2.5/${path}&appid=${API_KEY}&units=metric&lang=ar`;
    } else {
      return path;
    }
  }
}

async function fetchCurrent(city){
  const p = USE_PROXY ? `weather?city=${encodeURIComponent(city)}` : `weather?q=${encodeURIComponent(city)}`;
  return getJSON(apiUrl(p));
}
async function fetchForecast(city){
  const p = USE_PROXY ? `forecast?city=${encodeURIComponent(city)}` : `forecast?q=${encodeURIComponent(city)}`;
  return getJSON(apiUrl(p));
}
async function fetchCurrentByCoords(lat, lon){
  const p = USE_PROXY ? `weather?lat=${lat}&lon=${lon}` : `weather?lat=${lat}&lon=${lon}`;
  return getJSON(apiUrl(p));
}
async function fetchForecastByCoords(lat, lon){
  const p = USE_PROXY ? `forecast?lat=${lat}&lon=${lon}` : `forecast?lat=${lat}&lon=${lon}`;
  return getJSON(apiUrl(p));
}

function renderCurrent(data){
  if (!data) return;
  currentCard.classList.remove('hidden');
  el('cityName').textContent = `${data.name || ''} ${data.sys && data.sys.country ? ', ' + data.sys.country : ''}`;
  el('temp').textContent = Math.round(data.main.temp) + '°C';
  el('desc').textContent = data.weather && data.weather[0] ? data.weather[0].description : '';
  const feels = data.main ? `يشعر كـ ${Math.round(data.main.feels_like)}°C` : '';
  const humidity = data.main ? `رطوبة ${data.main.humidity}%` : '';
  const wind = data.wind ? `رياح ${Math.round(data.wind.speed)} م/ث` : '';
  el('details').textContent = [feels, humidity, wind].filter(Boolean).join(' · ');
  const icon = data.weather && data.weather[0] ? data.weather[0].icon : '';
  el('weatherIcon').src = icon ? `https://openweathermap.org/img/wn/${icon}@2x.png` : '';
  el('weatherIcon').alt = data.weather && data.weather[0] ? data.weather[0].description : '';
}

function renderForecast(data){
  if (!data) return;
  forecastSection.classList.remove('hidden');
  const grid = el('forecastGrid');
  grid.innerHTML = '';
  // OpenWeatherMap forecast يعطي بيانات كل 3 ساعات. نأخذ ملخّص لكل يوم (نقطة منتصف اليوم إن وُجد)
  const daily = aggregateDaily(data);
  daily.forEach(day => {
    const it = document.createElement('div');
    it.className = 'forecast-item';
    it.innerHTML = `
      <div class="date">${day.date}</div>
      <img src="${day.iconUrl}" alt="${day.desc}" />
      <div class="temp">${day.tempMax}° / ${day.tempMin}°</div>
      <div class="desc">${day.desc}</div>
    `;
    grid.appendChild(it);
  });
}

// تحويل بيانات forecast (قائمة) إلى مصفوفة أيام مع ملخّص بسيط
function aggregateDaily(forecast){
  if (!forecast.list) return [];
  const byDay = {};
  forecast.list.forEach(item => {
    const d = new Date(item.dt * 1000);
    // Use local date string day-month
    const key = d.toISOString().slice(0,10);
    if (!byDay[key]) byDay[key] = { temps: [], items: [] };
    byDay[key].temps.push(item.main.temp);
    byDay[key].items.push(item);
  });
  const days = Object.keys(byDay).slice(0,5).map(key => {
    const rec = byDay[key];
    const tempMin = Math.round(Math.min(...rec.temps));
    const tempMax = Math.round(Math.max(...rec.temps));
    // اختر العنصر الأقرب للساعة 12:00 أو أول عنصر
    const midday = rec.items.find(i => new Date(i.dt*1000).getHours() === 12) || rec.items[0];
    const icon = midday.weather && midday.weather[0] ? midday.weather[0].icon : '';
    const desc = midday.weather && midday.weather[0] ? midday.weather[0].description : '';
    return {
      date: formatDateKey(key),
      tempMin,
      tempMax,
      icon,
      desc,
      iconUrl: icon ? `https://openweathermap.org/img/wn/${icon}@2x.png` : ''
    };
  });
  return days;
}
function formatDateKey(isoKey){
  // isoKey like 2025-10-22
  const d = new Date(isoKey);
  return d.toLocaleDateString('ar-EG', { weekday: 'short', day:'numeric', month:'short' });
}

// عند التحميل: مثال افتراضي لمدينة
document.addEventListener('DOMContentLoaded', () => {
  // يمكنك تغيير المدينة الافتراضية هنا
  const defaultCity = 'Cairo';
  cityInput.value = defaultCity;
  // جلب تلقائي عند التحميل
  getWeatherByCity(defaultCity);
});