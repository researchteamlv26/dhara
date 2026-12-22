# ধারা (DHARA)

ধানক্ষেতের একটি ছবি থেকে বৃদ্ধির ধাপ চেনে, তারপর FAO-56 পদ্ধতিতে সেচের পানির হিসাব দেয়। ফোন ও ল্যাপটপ দুটোতেই চলে।

DHARA (AUST) reads the rice growth stage from one field photo and turns it into an irrigation amount.

- The model (ConvNeXt-Tiny, 6 classes) runs in the visitor's browser. Photos are never uploaded.
- Net irrigation = max(max(Kc x ET0 - Peff, 0) - 0.8 x next-day rain, 0), with Kc by season and stage.
- Weather: `assets/data.js` (5 Feb to 28 Nov 2026), and Open-Meteo for every other date, at 23.8583 N, 90.2667 E.
- Leave-visit-out accuracy of the stage model: 59% per photo. This is a research demo.

Run locally: `python3 -m http.server 8000`, then open http://localhost:8000

To change the logo, replace `assets/logo.png` and `assets/icon.png`.
