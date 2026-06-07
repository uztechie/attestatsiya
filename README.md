# Attestatsiya Test — Web versiya (PWA)

Android ilovasining web (mobil-responsive) versiyasi. **Backend yo'q** — sof statik sayt
(HTML + CSS + JS). 602 savol `data.js` ichida. Progress brauzerning **localStorage**'ida saqlanadi.

Bu **PWA** (Progressive Web App): telefon bosh ekraniga **o'rnatib** bo'ladi (ilovadek ochiladi,
standalone) va **offline ham ishlaydi** (service worker barcha fayllarni keshlaydi).

## Fayllar
- `index.html` — sahifa (PWA meta + service worker registratsiyasi)
- `styles.css` — dark, mobil-responsive dizayn
- `app.js` — barcha mantiq (dashboard, variantlar, quiz, imtihon+taymer+dots, natija, reset)
- `data.js` — 602 savol (auto-generatsiya; `questions.json`'dan)
- `manifest.json` — PWA manifest (nom, ikonka, standalone)
- `sw.js` — service worker (offline kesh)
- `icons/` — PWA ikonkalari (192/512/maskable/apple-touch)

## Telefonga o'rnatish (hosting'dan keyin)
- **Android (Chrome)**: sayt ochilganda menyu → "Install app" / "Add to Home screen"
- **iOS (Safari)**: Share → "Add to Home Screen"
- O'rnatgandan keyin ilovadek ishlaydi va **internetsiz** ham ochiladi.
> Eslatma: PWA o'rnatish/offline faqat **HTTPS** (yoki localhost)'da ishlaydi — pastdagi bepul
> hostinglar HTTPS beradi.

## Lokal sinash
Brauzerda `index.html`'ni ochsangiz bo'ladi (yoki `python3 -m http.server` orqali).

## Bepul + SSL hosting (eng oson yo'llar)

### 1) Netlify Drop — eng tez (2 daqiqa)
1. https://app.netlify.com/drop ga kiring
2. **shu `web` papkasini** sahifaga sudrab tashlang (drag & drop)
3. Tayyor — `https://<random>.netlify.app` (HTTPS avtomatik). Nomini sozlash mumkin.

### 2) GitHub Pages — doimiy, bepul
1. GitHub'da repo yarating, `web/` ichidagi fayllarni yuklang
2. Repo → **Settings → Pages** → Branch: `main`, papka: `/ (root)` (yoki `/web`)
3. `https://<username>.github.io/<repo>` — HTTPS avtomatik

### 3) Cloudflare Pages / Vercel
- pages.cloudflare.com yoki vercel.com → repo'ni ulang yoki papkani yuklang → HTTPS avtomatik (CDN bilan)

### 4) Surge.sh (terminal)
```bash
npm i -g surge
cd web
surge        # bepul *.surge.sh domeni + SSL
```

> Barcha variantlar **bepul** va **HTTPS (SSL)** avtomatik beradi. Statik sayt bo'lgani uchun
> hech qanday server/baza sozlash shart emas.

## Eslatma
Hammasi client-side. Savollar va to'g'ri javoblar JS ichida (study app uchun normal). Domen
sozlamoqchi bo'lsangiz, yuqoridagi platformalar bepul subdomendan tashqari custom domain'ni ham
qo'llaydi.
