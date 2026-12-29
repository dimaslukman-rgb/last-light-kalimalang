<div align="center">

# 🌅 Last Light: Kalimalang

### Balapan jetski first-person 3D nyusurin Kalimalang, Bekasi — depan Metropolitan Mall, lewat bawah Tol Becakayu, ke arah senja.

[![Three.js](https://img.shields.io/badge/Three.js-r0.188-000000?logo=three.js&logoColor=white)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![WebGL](https://img.shields.io/badge/WebGL-2.0-990000?logo=webgl&logoColor=white)](https://get.webgl.org/)

### [▶ &nbsp; MAIN SEKARANG](https://dimaslukman-rgb.github.io/last-light-kalimalang/)

🎮 **Live demo:** https://dimaslukman-rgb.github.io/last-light-kalimalang/ — buka di browser (desktop/HP), langsung main.

![Last Light: Kalimalang](screenshots/01-title.jpg)

</div>

---

## 🎮 Tentang

**Last Light: Kalimalang** adalah game balapan jetski **first-person** berbasis web yang mengambil latar nyata **wisata air Kalimalang, Bekasi** — persis di depan **Metropolitan Mall**, di bawah **flyover Tol Becakayu**, dengan **kubah Islamic Centre** di kejauhan dan langit senja yang membara.

Dibangun murni dengan **Three.js + TypeScript + Vite** — tanpa engine berat, semua geometri, shader air, dan fisika ditulis tangan. Tiap sesi dipoles makin real: tekstur AI, SFX, normal map, shadow, partikel air, sampai landmark khas Bekasi.

> 📍 Lokasi nyata: `-6.247813, 106.990677` — Kalimalang, Bekasi Barat.

---

## 📸 Galeri

| Pemandangan landmark | Aksi balapan |
|:---:|:---:|
| ![Landmark](screenshots/02-landmarks.jpg) | ![Cockpit](screenshots/03-cockpit.jpg) |
| **Metropolitan Mall · masjid · Tol Becakayu** | **Salip-salipan lawan + semburan air** |

| Countdown start | Tol Becakayu |
|:---:|:---:|
| ![Countdown](screenshots/04-countdown.jpg) | ![Becakayu](screenshots/05-becakayu.jpg) |
| **3 · 2 · 1 · GAS!** | **Box girder + pier beton + gantry rambu** |

---

## ✨ Fitur

- 🌊 **Air Gerstner wave** — shader GLSL custom, ombak beneran + buoyancy jetski ngikutin tinggi gelombang
- 🏍️ **Hero jetski** — model hand-crafted + livery AI "KALIMALANG · KLM Racing Team", normal map carbon
- 🌇 **Senja sinematik** — skybox AI, ACES filmic tone mapping, kabut jarak, spekular matahari di air
- 🏙️ **Landmark Bekasi nyata** — fasad Metropolitan Mall & Mega Bekasi, kubah Islamic Centre, skyline
- 🛣️ **Tol Becakayu** — flyover box girder di atas single-column pier + hammerhead cap, jersey barrier, gantry rambu hijau, lampu jalan
- 🌑 **Shadow mapping** — bayangan jetski, lawan & tiang jatuh ke air (PCF soft shadows)
- 💦 **Partikel air 3D** — semburan droplet reaktif, makin deras makin ngebut
- 🔊 **Audio reaktif** — deru mesin, suara air & ambience lewat Web Audio API, pitch ikut RPM
- 🏁 **Balapan penuh** — 3 lawan AI, pelampung rintangan, countdown 3-2-1, boost, HUD posisi & jarak
- 📱 **Touch & keyboard** — jalan di desktop maupun HP

---

## 🕹️ Kontrol

| Aksi | Keyboard | Touch |
|---|---|---|
| Belok | `←` / `→` | Sentuh kiri / kanan layar |
| Gas | `↑` | Otomatis |
| Boost | `Spasi` | Tombol **BOOST** |
| Mute | `M` | Ikon 🔊 |

Tujuan: tempuh **1800 m** sampai garis finish secepat mungkin, salip 3 lawan, hindari pelampung.

---

## 🚀 Jalanin Lokal

Butuh **Node.js 18+**.

```bash
# clone
git clone https://github.com/dimaslukman-rgb/last-light-kalimalang.git
cd last-light-kalimalang

# install
npm install

# dev server (http://localhost:5173)
npm run dev

# build production
npm run build
npm run preview
```

---

## 🧱 Arsitektur

```
src/
├── main.ts            # orchestrator: scene, loop, state machine, HUD, countdown, shadow
├── engine/
│   ├── Input.ts       # keyboard + touch
│   └── Audio.ts       # Web Audio bus (engine / water / ambience)
├── world/
│   ├── Water.ts       # Gerstner wave ShaderMaterial + sampleHeight buoyancy
│   └── Scenery.ts     # kanal, Tol Becakayu, mall, masjid, skyline, lampu (pooled)
└── entities/
    ├── Jetski.ts      # hero jetski + kamera first-person
    ├── Rival.ts       # lawan AI + pelampung
    └── Spray.ts       # sistem partikel air 3D
public/
├── tex/               # tekstur AI (air, langit, tembok, fasad, livery, normal map)
└── sfx/               # SFX AI (engine, water, ambience)
```

**Teknik inti:** Gerstner wave (vertex displacement + CPU height match), first-person camera rig, infinite pooled scenery, tangent-space normal maps seamless, Web Audio playbackRate modulation, PCF soft shadow dengan `ShadowMaterial` catcher di permukaan air.

---

## 🎨 Aset

Tekstur, livery, dan SFX digenerate pakai tools AI (image + text-to-sound), lalu di-wire manual ke engine. Normal map digenerate prosedural (numpy). Geometri 3D semua ditulis tangan di Three.js.

---

## 📜 Lisensi

Proyek personal / edukasi. Three.js © mrdoob & kontributor (MIT).

<div align="center">

**Dibikin buat Kalimalang, Bekasi** 🛵🌇

</div>
