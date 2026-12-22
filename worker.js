// Runs the stage model off the main thread. Preprocessing copies Pillow/torchvision so results match app.py.
importScripts('assets/ort.wasm.min.js');
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('assets/', self.location.href).href;
const IMG = 224, SHORT = 255, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];

async function load() {
  const r = await fetch('assets/stage.onnx?v=1');
  if (!r.ok) throw Error('model ' + r.status);
  const total = +r.headers.get('content-length') || 33985844, rd = r.body.getReader(), parts = [];
  let n = 0, last = 0;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    parts.push(value); n += value.length;
    const p = Math.min(99, Math.floor(n / total * 100)); if (p > last) postMessage({ t: 'progress', p: last = p });
  }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  const s = await ort.InferenceSession.create(buf, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  postMessage({ t: 'ready' });
  return s;
}
let session = load();
session.catch(e => postMessage({ t: 'loadfail', m: String(e) }));

// antialiased bilinear, horizontal then vertical, rounding to 8 bits after each pass (as Pillow does)
function coeffs(inn, out) {
  const scale = inn / out, fs = Math.max(scale, 1), res = [];
  for (let i = 0; i < out; i++) {
    const c = (i + .5) * scale, a = Math.max(0, Math.trunc(c - fs + .5)), b = Math.min(inn, Math.trunc(c + fs + .5)), k = [];
    let s = 0; for (let x = a; x < b; x++) { const w = Math.max(0, 1 - Math.abs((x + .5 - c) / fs)); k.push(w); s += w; }
    res.push([a, k.map(v => v / s)]);
  }
  return res;
}
function resize(src, w, h, W, H) {
  const t = new Uint8ClampedArray(W * h * 3), cx = coeffs(w, W), cy = coeffs(h, H), d = new Uint8ClampedArray(W * H * 3);
  for (let x = 0; x < W; x++) { const [a, k] = cx[x], n = k.length;
    for (let y = 0; y < h; y++) { let r = 0, g = 0, b = 0, p = (y * w + a) * 4;
      for (let i = 0; i < n; i++, p += 4) { const v = k[i]; r += src[p] * v; g += src[p + 1] * v; b += src[p + 2] * v; }
      const q = (y * W + x) * 3; t[q] = Math.floor(r + .5); t[q + 1] = Math.floor(g + .5); t[q + 2] = Math.floor(b + .5); } }
  for (let y = 0; y < H; y++) { const [a, k] = cy[y], n = k.length;
    for (let x = 0; x < W * 3; x++) { let s = 0, p = a * W * 3 + x; for (let i = 0; i < n; i++, p += W * 3) s += t[p] * k[i]; d[y * W * 3 + x] = Math.floor(s + .5); } }
  return d;
}
const even = v => { const f = Math.floor(v); return v - f === .5 ? (f % 2 ? f + 1 : f) : Math.round(v); };

onmessage = async ({ data: { id, px, w, h } }) => {
  try {
    const s = await session, src = new Uint8ClampedArray(px);
    const W = w <= h ? SHORT : Math.trunc(SHORT * w / h), H = w <= h ? Math.trunc(SHORT * h / w) : SHORT;
    const im = resize(src, w, h, W, H), ox = even((W - IMG) / 2), oy = even((H - IMG) / 2), N = IMG * IMG, x = new Float32Array(3 * N);
    let sum = 0, sq = 0;
    for (let y = 0; y < IMG; y++) for (let c = 0; c < IMG; c++) { let g = 0;
      for (let ch = 0; ch < 3; ch++) { const v = im[((y + oy) * W + c + ox) * 3 + ch]; g += v; x[ch * N + y * IMG + c] = (v / 255 - MEAN[ch]) / STD[ch]; }
      g /= 3; sum += g; sq += g * g; }
    const sd = Math.sqrt(Math.max(0, sq / N - (sum / N) ** 2)), out = new Float64Array(6);
    for (const flip of [0, 1, 2]) {
      let f = x;
      if (flip) { f = new Float32Array(x.length);
        for (let ch = 0; ch < 3; ch++) for (let y = 0; y < IMG; y++) for (let c = 0; c < IMG; c++)
          f[ch * N + y * IMG + c] = x[ch * N + (flip === 2 ? IMG - 1 - y : y) * IMG + (flip === 1 ? IMG - 1 - c : c)]; }
      const r = (await s.run({ x: new ort.Tensor('float32', f, [1, 3, IMG, IMG]) })).p.data;
      for (let i = 0; i < 6; i++) out[i] += r[i] / 3;
    }
    postMessage({ t: 'result', id, p: [...out], sd });
  } catch (e) { postMessage({ t: 'fail', id, m: String(e) }); }
};
