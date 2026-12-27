# PixelCraft Realms

A 2D top-down 2.5D pixel-art survival sandbox game built with HTML5 Canvas, CSS, JavaScript, JSON, and Python (Flask).

## Run Locally

```bash
pip install -r requirements.txt
python app.py
```

Open `http://localhost:5050` in your browser.

## Deploy Publicly (So Anyone Can Play)

### Option 1: Render / Railway / Fly.io (Full Server + Cloud Saves)
This repo includes `requirements.txt`, `Procfile`, and `render.yaml`:
1. Push this folder to a GitHub repository.
2. Create a new **Web Service** on [Render](https://render.com) or [Railway](https://railway.app) connected to that repo.
3. Deploy — it automatically runs `gunicorn app:app --bind 0.0.0.0:$PORT` and gives you a public `https://...` URL anyone can play!

### Option 2: Static Hosting (GitHub Pages / Netlify / Vercel / Itch.io)
The client automatically falls back to `localStorage` for saves and procedural Web Audio for music/SFX when no Flask backend is present, and `js/assets.js` automatically resolves `assets/Pixel Crawler - Free Pack/`.
Simply upload the entire project folder to **GitHub Pages**, **Netlify Drop**, **Vercel**, or zip it for **Itch.io** (set `index.html` as the entry point).
