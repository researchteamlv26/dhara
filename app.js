const D = window.DHARA, $ = id => document.getElementById(id);
const NAMES = {
  S1: ['জমি তৈরি / চারা', 'Land preparation / Seedling'], S2: ['কুশি গজানো', 'Tillering'], S3: ['থোড় / ফুল', 'Heading / Flowering'],
  S4: ['ধান পাকছে', 'Ripening'], PRE: ['কাটার আগে', 'Pre-harvesting'], FALLOW: ['পতিত জমি', 'Off-season / Fallow'] };
const SEASON = { Boro: 'বোরো', Aman: 'আমন' };
const M2_BIGHA = 1337.8, SURE = 0.5, MAYBE = 0.4, FLAT = 6;
const num = (v, d = 0) => v.toLocaleString('bn-BD', { minimumFractionDigits: d, maximumFractionDigits: d });
const upTo = v => v.toLocaleString('bn-BD', { maximumFractionDigits: 2 });
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
const addDay = (s, n) => { const d = new Date(s + 'T00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nice = s => new Intl.DateTimeFormat('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(s + 'T00:00Z'));
const st = { url: null, px: null, date: today(), dateFrom: 'today', season: null, probs: null, stage: null, flat: false, busy: false, token: 0 };

/* ---------- model ---------- */
let worker, ready, progress = 0, jobs = {}, seq = 0;
function startWorker() {
  progress = 0; worker = new Worker('worker.js');
  ready = new Promise((ok, no) => {
    worker.onmessage = ({ data: m }) => {
      if (m.t === 'progress') { progress = m.p; paintButton(); }
      if (m.t === 'ready') { progress = 100; ok(); paintButton(); }
      if (m.t === 'loadfail') no(Error('load'));
      if (m.t === 'result') { jobs[m.id]?.ok(m); delete jobs[m.id]; }
      if (m.t === 'fail') { jobs[m.id]?.no(Error('run')); delete jobs[m.id]; }
    };
    worker.onerror = () => no(Error('load'));
  });
  ready.catch(() => {});
}
const predict = px => new Promise((ok, no) => { const id = ++seq; jobs[id] = { ok, no }; worker.postMessage({ id, px: px.data.buffer.slice(0), w: px.width, h: px.height }); });

/* ---------- weather ---------- */
async function getJSON(url) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(t); }
}
const wxMem = {};
function weather(day) {
  if (D.wx[day]) { const [et0, peff, rain, next] = D.wx[day]; return Promise.resolve({ et0, peff, rain, next, src: 'ধারা FAO-56 দৈনিক ফাইল' }); }
  return wxMem[day] ??= live(day).catch(e => { delete wxMem[day]; throw e; });
}
async function live(day) {
  const t = today(), key = 'dhara-wx-' + day;
  if (day > addDay(t, 14)) throw Error('future');
  try { const s = JSON.parse(localStorage.getItem(key)); if (s && Date.now() - s.at < 3 * 36e5) return s.w; } catch {}
  const base = `latitude=${D.lat}&longitude=${D.lon}&timezone=Asia%2FDhaka&daily=et0_fao_evapotranspiration,precipitation_sum`;
  const j = await getJSON(day >= addDay(t, -90) ? `https://api.open-meteo.com/v1/forecast?${base}&past_days=92&forecast_days=16`
    : `https://archive-api.open-meteo.com/v1/archive?${base}&start_date=${day}&end_date=${addDay(day, 1)}`);
  const i = j.daily.time.indexOf(day), et0 = i < 0 ? null : j.daily.et0_fao_evapotranspiration[i];
  if (et0 == null) throw Error('nodata');
  const rain = j.daily.precipitation_sum[i] || 0, w = { et0, rain, peff: D.peff_factor * rain, next: j.daily.precipitation_sum[i + 1] || 0, src: 'Open-Meteo' };
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), w })); } catch {}
  return w;
}

/* ---------- season ---------- */
function autoSeason() {
  const m = +st.date.slice(5, 7);
  // Boro is only being planted in December and January, so a heading or ripe crop then is Aman.
  if ((m === 12 || m === 1) && st.stage && !unsure() && ['S3', 'S4', 'PRE'].includes(st.stage)) return 'Aman';
  return D.boro_months.includes(m) ? 'Boro' : 'Aman';
}
const season = () => st.season || autoSeason();
function paintInputs() {
  document.querySelectorAll('[name=season]').forEach(r => r.checked = r.value === season());
  $('why').textContent = st.season ? 'আপনি বেছে দিয়েছেন।' : D.boro_months.includes(+st.date.slice(5, 7)) !== (season() === 'Boro') ? 'তারিখ আর ধানের অবস্থা দেখে ধরা হয়েছে। না মিললে বদলে দিন।' : 'তারিখ দেখে ধরা হয়েছে। না মিললে বদলে দিন।';
  $('date').value = st.date; $('date').max = addDay(today(), 14); $('dateText').textContent = nice(st.date);
  $('dateWhy').textContent = { today: 'আজকের তারিখ।', photo: 'ছবি তোলার তারিখ।', you: 'আপনি দিয়েছেন।' }[st.dateFrom];
}
function paintButton() {
  const b = $('go'), wait = st.busy && progress < 100;
  b.setAttribute('aria-disabled', st.busy); b.classList.toggle('busy', st.busy && !wait);
  $('goText').textContent = !st.busy ? 'বিশ্লেষণ করুন' : wait ? `প্রথমবার তৈরি হচ্ছে ${num(progress)}%` : 'ছবি দেখা হচ্ছে…';
  $('bar').style.width = wait ? progress + '%' : '';
}
function fail(msg) { $('err').textContent = msg || ''; $('err').hidden = !msg; if (msg) $('err').scrollIntoView({ block: 'nearest' }); }

/* ---------- photo ---------- */
async function setPhoto(file) {
  if (!file) return;
  fail(); const url = URL.createObjectURL(file), img = new Image();
  try { img.src = url; await img.decode(); } catch { URL.revokeObjectURL(url); return fail('এই ছবিটি খোলা যাচ্ছে না। অন্য একটি ছবি (JPG বা PNG) দিন।'); }
  const s = Math.min(1, Math.sqrt(12.6e6 / (img.naturalWidth * img.naturalHeight))), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  if (st.probs) st.season = null;
  if (st.url) URL.revokeObjectURL(st.url);
  st.px = g.getImageData(0, 0, c.width, c.height); st.url = url; st.probs = st.stage = null; st.token++;
  st.date = today(); st.dateFrom = 'today';
  try { // the camera writes local time; read it as text so no time zone shifts the day
    const x = await exifr.parse(file, { exif: true, reviveValues: false }), m = /^(\d{4})[:-](\d\d)[:-](\d\d)/.exec(x?.DateTimeOriginal || x?.CreateDate || '');
    if (m) { const d = m.slice(1).join('-'); if (d > '2000-01-01' && d < today()) { st.date = d; st.dateFrom = 'photo'; } }
  } catch {}
  $('preview').src = url; $('preview').hidden = $('change').hidden = false;
  $('result').hidden = true; $('guide').hidden = false; paintInputs(); weather(st.date).catch(() => {});
}
$('photo').onclick = () => $('sheet').showModal();
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
const pick = e => { const f = e.target.files[0]; e.target.value = ''; setPhoto(f); };
$('fCam').onchange = $('fGal').onchange = pick;
$('gal').onclick = () => { $('sheet').close(); $('fGal').click(); };
let stream;
$('cam').onclick = async () => {
  $('sheet').close();
  if (matchMedia('(pointer:coarse)').matches || !navigator.mediaDevices) return $('fCam').click();
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } }); $('vid').srcObject = stream; $('live').showModal(); await $('vid').play(); }
  catch { fail('ক্যামেরা চালু করা যায়নি। ব্রাউজারে ক্যামেরার অনুমতি দিন, অথবা গ্যালারি থেকে ছবি দিন।'); }
};
$('live').addEventListener('close', () => stream?.getTracks().forEach(t => t.stop()));
$('snap').onclick = () => { const v = $('vid'), c = document.createElement('canvas'); if (!v.videoWidth) return; c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); $('live').close(); c.toBlob(setPhoto, 'image/jpeg', .95); };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); setPhoto(e.dataTransfer.files[0]); });

/* ---------- analyse ---------- */
$('go').onclick = async () => {
  if (st.busy) return;
  if (!st.px) return $('sheet').showModal();
  fail(); st.busy = true; paintButton(); const token = st.token;
  try {
    await ready; paintButton(); const r = await predict(st.px);
    if (token !== st.token) return;
    st.probs = r.p; st.flat = r.sd < FLAT; st.stage = D.classes[r.p.indexOf(Math.max(...r.p))];
    paintInputs(); paintStage(); await paintWater();
    $('out').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: innerWidth < 860 ? 'start' : 'nearest' });
  } catch (e) {
    if (e.message === 'load') { startWorker(); fail('অ্যাপটি পুরো নামেনি। ইন্টারনেট দেখে আবার “বিশ্লেষণ করুন” চাপুন।'); } else fail('ছবিটি বিশ্লেষণ করা যায়নি। আবার চেষ্টা করুন।');
  } finally { st.busy = false; paintButton(); }
};
// The model only knows six rice stages, so a photo of anything else comes out with a low top score.
const unsure = () => st.flat || Math.max(...st.probs) < SURE;
function paintStage() {
  const top = Math.max(...st.probs), u = unsure(), notRice = u && (st.flat || top < MAYBE);
  $('guide').hidden = true; $('result').hidden = false;
  $('lead').textContent = u ? 'ছবি দেখে' : 'ধান এখন যে ধাপে';
  $('stage').textContent = notRice ? 'ধানক্ষেত চেনা গেল না' : u ? 'নিশ্চিত হওয়া গেল না' : NAMES[st.stage][0]; $('stageEn').textContent = u ? '' : NAMES[st.stage][1];
  $('note').hidden = !(u || top < .6);
  $('note').textContent = notRice ? 'এটি ধানক্ষেতের ছবি বলে মনে হচ্ছে না। ধানক্ষেতের একটি পরিষ্কার ছবি দিন।' : u ? 'ধানক্ষেতের একটি পরিষ্কার ছবি দিনের আলোয়, একটু কাছ থেকে তুলে আবার দিন।' : 'এই ফলটি পুরো নিশ্চিত নয়। আরেকটি ছবি দিয়ে মিলিয়ে নিন।';
  $('again').hidden = !u; $('bars').hidden = u;
  $('bars').innerHTML = D.classes.map((c, i) => `<div class="b${c === st.stage ? ' top' : ''}"><span>${NAMES[c][0]} <small lang="en">${NAMES[c][1]}</small></span><b>${num(st.probs[i] * 100)}%</b><div><i data-w="${st.probs[i] * 100}"></i></div></div>`).join('');
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('.b i').forEach(i => i.style.width = i.dataset.w + '%')));
}
const toNum = s => parseFloat(String(s).replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)).replace(/,/g, ''));
let drawn = 0;
async function paintWater() {
  if (!st.probs) return;
  const me = ++drawn, u = unsure(); $('water').hidden = $('how').hidden = u; if (u) return;
  const s = season(), kc = D.kc[s][st.stage] ?? D.kc_any[st.stage], isToday = st.date === today(), day = isToday ? 'আজ' : nice(st.date);
  let w = null, why = '';
  try { w = await weather(st.date); } catch (e) { why = e.message; }
  if (me !== drawn) return;
  const dry = kc === 0, area = toNum($('areaIn').value), okA = area > 0 && area <= 10000, bigha = $('unit').value === 'bigha' ? area : area / 33;
  $('retry').hidden = !(!w && !dry && why !== 'future'); $('area').hidden = true; $('water').classList.add('none'); $('how').hidden = !w;
  if (!w && !dry) {
    $('wLead').textContent = 'পানির হিসাব হয়নি'; $('wBig').textContent = 'আবহাওয়া পাওয়া যায়নি';
    $('wSub').textContent = why === 'future' ? '১৪ দিনের বেশি পরের তারিখের পূর্বাভাস নেই। কাছের তারিখ দিন।' : why === 'nodata' ? 'এই তারিখের তথ্য এখনো আসেনি। অন্য তারিখ দিন।' : 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।';
    return;
  }
  const etc = w ? kc * w.et0 : 0, iwr = w ? Math.max(etc - w.peff, 0) : 0, net = w ? Math.max(iwr - D.rain_forecast_factor * w.next, 0) : 0;
  $('wLead').textContent = `${SEASON[s]} ধান, ${day}`;
  if (net > .05) {
    $('water').classList.remove('none'); $('area').hidden = false;
    $('wBig').textContent = okA ? `${num(Math.round(net / 1000 * bigha * M2_BIGHA * 1000))} লিটার` : 'জমির পরিমাণ লিখুন';
    $('wSub').textContent = `পানি দিন। জমিতে প্রায় ${num(net, 1)} মিলিমিটার গভীর।`;
  } else {
    $('wBig').textContent = 'সেচ লাগবে না';
    $('wSub').textContent = st.stage === 'PRE' ? 'ধান কাটার সময় হয়ে এসেছে, এখন জমিতে পানি দেবেন না।' : st.stage === 'FALLOW' ? 'জমিতে এখন ধান নেই।'
      : iwr <= .05 ? 'বৃষ্টির পানিতেই চলবে।' : 'পরের দিন বৃষ্টির পূর্বাভাস আছে, অপেক্ষা করুন।';
  }
  if (!w) return;
  const mm = v => num(v, 2) + ' মিমি';
  $('rows').innerHTML = [['ফসলের গুণাঙ্ক (Kc)', num(kc, 2)], ['বাষ্পীভবন (ET₀)', mm(w.et0)], ['ধানের পানির চাহিদা (ETc = Kc × ET₀)', mm(etc)], ['বৃষ্টি', mm(w.rain)], ['কাজে লাগা বৃষ্টি (Pₑ)', mm(w.peff)],
    ['সেচের চাহিদা (IWR = ETc − Pₑ)', mm(iwr)], ['পরের দিনের বৃষ্টি', mm(w.next)], [`নিট সেচ (IWR − ${num(D.rain_forecast_factor, 1)} × পরের দিনের বৃষ্টি)`, mm(net)], ['প্রতি হেক্টরে', num(net * 10, 0) + ' ঘনমিটার']]
    .map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  $('src').textContent = `আবহাওয়া: ${w.src}, সাভার এলাকা। এটি গবেষণার মডেল; নতুন মাঠে পরীক্ষায় প্রতি ছবিতে ধাপ চেনার নির্ভুলতা ${num(D.acc * 100)}%।`;
}
$('again').onclick = () => $('sheet').showModal();
$('retry').onclick = paintWater;
document.querySelectorAll('[name=season]').forEach(r => r.onchange = () => { st.season = r.value; paintInputs(); paintWater(); });
$('date').onclick = e => { try { e.target.showPicker(); } catch {} };
$('date').onchange = e => { if (!e.target.value) return paintInputs(); st.date = e.target.value; st.dateFrom = 'you'; paintInputs(); paintWater(); };
$('areaIn').oninput = $('unit').onchange = paintWater;
const step = d => { const v = toNum($('areaIn').value) || 0; $('areaIn').value = upTo(Math.max(1, v + d)); paintWater(); };
$('less').onclick = () => step(-1); $('more').onclick = () => step(1);

startWorker(); paintInputs(); weather(st.date).catch(() => {});
addEventListener('visibilitychange', () => { if (!document.hidden && st.dateFrom === 'today' && st.date !== today() && !st.probs) { st.date = today(); paintInputs(); } });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
