<p align="center"><img src="assets/logo.png" alt="DHARA logo" height="170"></p>

<h1 align="center">DHARA (ধারা)</h1>

<p align="center"><b>IoT and Image Processing–Based Irrigation Scheduling for Water Savings Quantification Across Rice Growth Stages</b></p>

<p align="center">
<a href="https://researchteamlv26.github.io/dhara/"><b>Open the app</b></a> |
<a href="https://researchteamlv26.github.io/dhara/docs/Dhara_Poster_Final.pdf?v=7">Poster</a> |
<a href="https://researchteamlv26.github.io/dhara/docs/DHARA_Defense_Slides.pdf">Slides</a> |
<a href="https://researchteamlv26.github.io/dhara/docs/DHARA_Thesis_Report.pdf">Thesis report</a>
</p>

Most rice farmers in Bangladesh keep their fields flooded on a fixed routine, whatever the crop stage or the weather. DHARA works out how much water a field needs each day: it identifies the growth stage, computes the crop water requirement with FAO-56, and uses rain and a paddy water balance to decide whether to irrigate. We tested it on farmers' plots in Savar, Dhaka, over the Boro and Aman seasons of 2026.

**বাংলায়:** ধানক্ষেতের একটি ছবি দিন। অ্যাপ বলে দেবে ধান কোন ধাপে আছে আর কতটুকু পানি লাগবে।

## Project highlights

| | Result |
|---|---|
| **18.8% (Boro), 29.6% (Aman)** | less irrigation water than continuous flooding, in simulation and without a rain forecast |
| **About 1,026 m³ per hectare** | groundwater kept in one Boro season (simulated) |
| **0 dry days at flowering** | the field stays flooded at the sensitive stage |
| **32.5% to 6.86%** | satellite water-need error, after classifying the stage first |
| **67 of 75 intervals** | between ruler readings explained by the water balance |
| **6.11 t/ha** | FAO-33 Boro yield estimate; farmers reported about 6.0 |

Presented at IEEE ICCIT 2026 (Paper ID 1198).

## The app

![DHARA app on a phone and a laptop](docs/images/app.jpg)

1. Take a photo of the rice field, or choose one from the gallery.
2. Check the season: Boro (বোরো) or Aman (আমন).
3. Tap **বিশ্লেষণ করুন** (Analyse).

The app shows the growth stage as a bar chart, then the water needed in litres for your land. It is in Bangla and works on phones and laptops. The model runs inside the browser, so photos are never uploaded. When the model is less than 50% sure, for example when the photo is not a rice field, it gives no advice and asks for another photo.

## How it works

![Methodology framework](docs/images/methodology.png)

The growth stage comes from three independent sources: soil-sensor readings, phone photos and Sentinel-1/2 satellite images.

![Weather station, soil unit and water depth measured by ruler](docs/images/field.jpg)

*Our ESP8266 weather station, the 7-in-1 soil probe unit, and standing water measured with a ruler.*

**Field data:** 7,293 soil readings, 209 field photos, 248 clear satellite observations, 78 ruler readings.

## Results

### Water applied over the season

| Irrigation policy | Boro (mm) | Change | Aman (mm) | Change |
|---|--:|--:|--:|--:|
| Continuous flooding | 546.4 | | 330.9 | |
| Safe AWD | 425.5 | −22.1% | 232.1 | −29.9% |
| Farmer, every 3 days | 559.3 | +2.4% | 343.3 | +3.7% |
| Farmer, every 7 days | 501.5 | −8.2% | 300.0 | −9.3% |
| **DHARA, no forecast** | **443.8** | **−18.8%** | **232.9** | **−29.6%** |
| DHARA, with forecast | 407.4 | −25.4% | 232.3 | −29.8% |
| DHARA, forecast and satellite stage | 413.6 | −24.3% | 220.9 | −33.2% |

Simulated with 3 mm/day percolation. "With forecast" uses observed rain, so it is an upper bound.

![Simulated water depth in the field](docs/images/water_level.png)

*Grey: continuous flooding. Orange: safe AWD. Blue: DHARA.*

### Growth stage accuracy

| Source | K-fold cross-validation | Unseen visits or plots |
|---|--:|--:|
| Soil probe | 97.75% (Boro), 99.0% (Aman) | 65.2% (Boro), 48% (Aman) |
| Phone photo | 93.0% (Boro), 94.7% (Aman) | 68.6% of visits; 97.1% within one stage |
| Satellite | not used | up to 81.8% |

The unseen-data column is the fairer guide to real use. The app uses one six-class photo model for both seasons, which scored 59% per photo on unseen visits.

## Limitations

- Water savings are simulated; no flow meter was used.
- The data cover one Boro and one Aman season in one village.
- Percolation is assumed, not measured. From 1 to 6 mm/day, the Boro saving ranges from 4.2% to 33.9%.
- The app uses weather for Savar, so its water amount is less reliable elsewhere.

This is a research project. The app gives advice; the farmer decides.

## Documents

| Document | Files |
|---|---|
| Poster | [PDF](https://researchteamlv26.github.io/dhara/docs/Dhara_Poster_Final.pdf?v=7) |
| Defence slides | [PDF](https://researchteamlv26.github.io/dhara/docs/DHARA_Defense_Slides.pdf), [PowerPoint](docs/DHARA_Defense_Slides.pptx) |
| Thesis report | [PDF](https://researchteamlv26.github.io/dhara/docs/DHARA_Thesis_Report.pdf) |

[![DHARA poster](docs/images/poster-final-6.jpg)](https://researchteamlv26.github.io/dhara/docs/Dhara_Poster_Final.pdf?v=7)

## Team

- **Ahnaf Amer**
- **Afia Adilah**
- **Sanaf Salehin**

Supervised by **Prof. Dr. Md. Shamim Akhter**, Department of Computer Science and Engineering, Ahsanullah University of Science and Technology (AUST), Dhaka, Bangladesh. December 2026.

We thank the farmers of Monohor, Savar.

## Run it locally

```bash
git clone https://github.com/researchteamlv26/dhara.git
cd dhara
python3 -m http.server 8000
```

Then open http://localhost:8000. `app.js` holds the interface and water calculation, `worker.js` runs the ConvNeXt-Tiny model, and `assets/data.js` holds the crop coefficients and 2026 weather. Other dates use [Open-Meteo](https://open-meteo.com/).
