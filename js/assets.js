/**
 * Asset manager configured from data/assets.json.
 * Loads PNG sprite sheets from assets/Pixel Crawler - Free Pack via Flask /assets route,
 * slices pixel-accurate sprites and animations, and renders crisp tinted icons for UI.
 */
class AssetManager {
    constructor() {
        this.config = null;
        this.sheets = {};
        this.tintCache = new Map();
        this.iconCache = new Map();
        this.loaded = false;
    }

    async load(configUrl = 'data/assets.json', onProgress = null) {
        const res = await fetch(configUrl);
        if (!res.ok) throw new Error(`Failed to load ${configUrl}: ${res.status}`);
        this.config = await res.json();

        const entries = Object.entries(this.config.sheets);
        let done = 0;
        const base = this.config.basePath || 'assets';

        await Promise.all(entries.map(([key, relPath]) => new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                this.sheets[key] = img;
                done++;
                if (onProgress) onProgress(done / entries.length);
                resolve();
            };
            let triedStaticFallback = false;
            img.onerror = () => {
                if (!triedStaticFallback) {
                    triedStaticFallback = true;
                    img.src = `assets/${encodeURIComponent('Pixel Crawler - Free Pack')}/${encoded}`;
                    return;
                }
                console.warn('Failed to load sprite sheet:', key, relPath);
                done++;
                if (onProgress) onProgress(done / entries.length);
                resolve();
            };
            // Encode path segments safely while preserving slashes
            const encoded = relPath.split('/').map(encodeURIComponent).join('/');
            img.src = `${base}/${encoded}`;
        })));

        this.loaded = true;
    }

    _getTintedSprite(spriteId, tint) {
        const key = `${spriteId}|${tint}`;
        if (this.tintCache.has(key)) return this.tintCache.get(key);

        const s = this.config.sprites[spriteId];
        const img = s && this.sheets[s.sheet];
        if (!s || !img) return null;

        const c = document.createElement('canvas');
        c.width = s.w;
        c.height = s.h;
        const cctx = c.getContext('2d');
        cctx.imageSmoothingEnabled = false;
        cctx.drawImage(img, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);

        cctx.globalCompositeOperation = 'source-atop';
        cctx.fillStyle = tint;
        cctx.globalAlpha = 0.55;
        cctx.fillRect(0, 0, s.w, s.h);

        // Preserve original bright highlights slightly
        cctx.globalCompositeOperation = 'destination-over';
        cctx.globalAlpha = 1.0;

        this.tintCache.set(key, c);
        return c;
    }

    drawSprite(ctx, spriteId, dx, dy, dw, dh, opts = null) {
        if (!this.config || !this.config.sprites[spriteId]) return false;
        const s = this.config.sprites[spriteId];
        const img = this.sheets[s.sheet];
        if (!img) return false;

        ctx.save();
        if (opts && opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
        if (opts && opts.flipX) {
            ctx.translate(dx + dw, dy);
            ctx.scale(-1, 1);
            dx = 0;
            dy = 0;
        }
        if (opts && opts.tint) {
            const tinted = this._getTintedSprite(spriteId, opts.tint);
            if (tinted) ctx.drawImage(tinted, dx, dy, dw, dh);
        } else {
            ctx.drawImage(img, s.x, s.y, s.w, s.h, dx, dy, dw, dh);
        }
        ctx.restore();
        return true;
    }

    drawSpriteFitted(ctx, spriteId, dx, dy, boxW, boxH, opts = null) {
        if (!this.config || !this.config.sprites[spriteId]) return false;
        const s = this.config.sprites[spriteId];
        const scale = Math.min(boxW / s.w, boxH / s.h);
        const rw = Math.max(1, Math.round(s.w * scale));
        const rh = Math.max(1, Math.round(s.h * scale));
        const ox = dx + Math.round((boxW - rw) / 2);
        const oy = dy + Math.round((boxH - rh) / 2);
        return this.drawSprite(ctx, spriteId, ox, oy, rw, rh, opts);
    }

    drawAnim(ctx, animId, timeSec, dx, dy, dw, dh, opts = null) {
        if (!this.config || !this.config.animations[animId]) return false;
        const a = this.config.animations[animId];
        const img = this.sheets[a.sheet];
        if (!img) return false;

        const frame = Math.floor(timeSec * a.fps) % a.frames;
        const sx = frame * a.frameW;

        ctx.save();
        if (opts && opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
        if (opts && opts.flipX) {
            ctx.translate(dx + dw, dy);
            ctx.scale(-1, 1);
            dx = 0;
            dy = 0;
        }
        ctx.drawImage(img, sx, 0, a.frameW, a.frameH, dx, dy, dw, dh);

        if (opts && opts.flash) {
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = 0.7;
            ctx.fillRect(dx, dy, dw, dh);
        }
        ctx.restore();
        return true;
    }

    getIconDataURL(spriteId, size = 32, tint = null) {
        const key = `${spriteId}|${size}|${tint || ''}`;
        if (this.iconCache.has(key)) return this.iconCache.get(key);

        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        const pad = 2;
        this.drawSpriteFitted(ctx, spriteId, pad, pad, size - pad * 2, size - pad * 2, tint ? { tint } : null);
        const url = c.toDataURL();
        this.iconCache.set(key, url);
        return url;
    }

    getAnimPreviewDataURL(animId, size = 64) {
        const a = this.config && this.config.animations[animId];
        if (!a || !this.sheets[a.sheet]) return '';
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.sheets[a.sheet], 0, 0, a.frameW, a.frameH, 0, 0, size, size);
        return c.toDataURL();
    }
}

window.AssetManager = AssetManager;
window.assets = new AssetManager();
