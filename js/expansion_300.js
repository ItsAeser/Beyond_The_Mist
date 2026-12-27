// PixelCraft Realms — 300-Feature Mega Expansion Module
window.setUiTheme = function setUiTheme(theme) {
    const body = document.body;
    const kitSheet = document.getElementById('customUiKitStylesheet');
    const cozySheet = document.getElementById('cozyUiPolishStylesheet');
    body.classList.remove('custom-ui-kit', 'cozy-tactile', 'abyss-theme');
    if (theme === 'custom-kit') {
        body.classList.add('custom-ui-kit');
        if (kitSheet) kitSheet.disabled = false;
        if (cozySheet) cozySheet.disabled = true;
    } else if (theme === 'abyss') {
        body.classList.add('abyss-theme');
        if (kitSheet) kitSheet.disabled = true;
        if (cozySheet) cozySheet.disabled = true;
    } else {
        body.classList.add('cozy-tactile');
        if (kitSheet) kitSheet.disabled = true;
        if (cozySheet) cozySheet.disabled = false;
    }
};

window.Expansion300 = {
    debugVisible: false,
    fpsSmooth: 60,
    heartbeatTimer: 0,
    fireflies: [],

    init(game) {
        if (this._inited) return;
        this._inited = true;
        // Inject F3 Debug HUD & M World Map modal dynamically so HTML stays clean
        const dbg = document.createElement('div');
        dbg.id = 'f3DebugHud';
        dbg.style.cssText = 'position:fixed;top:52px;left:12px;z-index:900;background:rgba(9,14,26,0.88);border:1px solid #334155;border-radius:6px;padding:6px 10px;font:11px/1.45 monospace;color:#e2e8f0;pointer-events:none;display:none;';
        document.body.appendChild(dbg);

        const mapModal = document.createElement('div');
        mapModal.id = 'worldMapModal';
        mapModal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#070b14;display:none;flex-direction:column;';
        mapModal.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 18px;background:rgba(15,23,42,0.95);border-bottom:1px solid #334155;color:#f8fafc;gap:12px;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:12px;">
                    <span style="font-weight:700;font-size:15px;">🗺️ Realm World Map</span>
                    <span id="worldMapInfo" style="color:#94a3b8;font-size:12px;">Seed: ${game.world?.seed || 0}</span>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                    <span id="worldMapHover" style="color:#38bdf8;font-size:12px;min-width:190px;text-align:right;">Drag pan · Scroll zoom · Click pin · R-Click remove</span>
                    <button id="mapZoomInBtn" style="background:#1e293b;color:#fff;border:1px solid #475569;border-radius:4px;padding:4px 10px;cursor:pointer;font-weight:700;">+</button>
                    <button id="mapZoomOutBtn" style="background:#1e293b;color:#fff;border:1px solid #475569;border-radius:4px;padding:4px 10px;cursor:pointer;font-weight:700;">−</button>
                    <button id="mapCenterBtn" style="background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:4px 10px;cursor:pointer;">⌖ Center</button>
                    <button id="closeWorldMapBtn" style="background:#dc2626;color:#fff;border:none;border-radius:4px;padding:4px 12px;cursor:pointer;font-weight:600;">✕ Close [Esc]</button>
                </div>
            </div>
            <div style="position:relative;flex:1;overflow:hidden;display:flex;align-items:center;justify-content:center;">
                <canvas id="worldMapCanvas" width="480" height="270" style="image-rendering:pixelated;width:100%;height:100%;cursor:grab;display:block;"></canvas>
            </div>`;
        document.body.appendChild(mapModal);

        this.mapRad = 280;
        this.mapCenterX = 0;
        this.mapCenterY = 0;
        let dragging = false, moved = false, dragStartX = 0, dragStartY = 0, startCenterX = 0, startCenterY = 0;

        document.getElementById('closeWorldMapBtn').onclick = () => this.toggleWorldMap(game, false);
        document.getElementById('mapZoomInBtn').onclick = () => { this.mapRad = Math.max(80, Math.round(this.mapRad * 0.72)); this.renderWorldMap(game); };
        document.getElementById('mapZoomOutBtn').onclick = () => { this.mapRad = Math.min(650, Math.round(this.mapRad * 1.38)); this.renderWorldMap(game); };
        document.getElementById('mapCenterBtn').onclick = () => { this.mapCenterX = Math.floor(game.player.x); this.mapCenterY = Math.floor(game.player.y); this.renderWorldMap(game); };

        const mc = document.getElementById('worldMapCanvas');
        mc.addEventListener('wheel', (e) => {
            e.preventDefault();
            this.mapRad = e.deltaY > 0
                ? Math.min(650, Math.round(this.mapRad * 1.2))
                : Math.max(80, Math.round(this.mapRad * 0.82));
            this.renderWorldMap(game);
        }, { passive: false });

        mc.addEventListener('mousedown', (e) => {
            dragging = true; moved = false;
            dragStartX = e.clientX; dragStartY = e.clientY;
            startCenterX = this.mapCenterX; startCenterY = this.mapCenterY;
            mc.style.cursor = 'grabbing';
        });
        window.addEventListener('mousemove', (e) => {
            if (mapModal.style.display !== 'flex') return;
            const rect = mc.getBoundingClientRect();
            const aspect = rect.width / Math.max(1, rect.height);
            const radY = this.mapRad;
            const radX = radY * aspect;
            if (dragging) {
                const dx = e.clientX - dragStartX;
                const dy = e.clientY - dragStartY;
                if (Math.hypot(dx, dy) > 4) moved = true;
                this.mapCenterX = Math.round(startCenterX - (dx / rect.width) * radX * 2);
                this.mapCenterY = Math.round(startCenterY - (dy / rect.height) * radY * 2);
                this.renderWorldMap(game);
            } else if (e.target === mc && game.world) {
                const nx = (e.clientX - rect.left) / rect.width;
                const ny = (e.clientY - rect.top) / rect.height;
                const wx = Math.round(this.mapCenterX + (nx - 0.5) * radX * 2);
                const wy = Math.round(this.mapCenterY + (ny - 0.5) * radY * 2);
                const b = game.world.getBiomeAt(wx, wy);
                const hv = document.getElementById('worldMapHover');
                if (hv) hv.textContent = `${wx}, ${wy} · ${game.biomes[b]?.name || b}`;
            }
        });
        window.addEventListener('mouseup', (e) => {
            if (!dragging) return;
            dragging = false;
            mc.style.cursor = 'grab';
            if (!moved && e.button === 0 && e.target === mc) {
                const rect = mc.getBoundingClientRect();
                const aspect = rect.width / Math.max(1, rect.height);
                const radY = this.mapRad;
                const radX = radY * aspect;
                const nx = (e.clientX - rect.left) / rect.width;
                const ny = (e.clientY - rect.top) / rect.height;
                const wx = Math.round(this.mapCenterX + (nx - 0.5) * radX * 2);
                const wy = Math.round(this.mapCenterY + (ny - 0.5) * radY * 2);
                game.waypoints.push({ id: `wp_${Date.now()}`, name: `Map Pin (${wx},${wy})`, x: wx, y: wy, color: '#38bdf8' });
                if (window.sfx) window.sfx.place();
                game.toast(`📍 Waypoint pinned at ${wx}, ${wy}`);
                game.renderMinimap(true);
                this.renderWorldMap(game);
            }
        });
        mc.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            const rect = mc.getBoundingClientRect();
            const aspect = rect.width / Math.max(1, rect.height);
            const radY = this.mapRad;
            const radX = radY * aspect;
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            let bestIdx = -1, bestDist = 28;
            for (let i = 0; i < (game.waypoints || []).length; i++) {
                const wp = game.waypoints[i];
                const px = ((wp.x - this.mapCenterX) / (radX * 2) + 0.5) * rect.width;
                const py = ((wp.y - this.mapCenterY) / (radY * 2) + 0.5) * rect.height;
                const d = Math.hypot(mx - px, my - py);
                if (d < bestDist) { bestDist = d; bestIdx = i; }
            }
            if (bestIdx >= 0) {
                const [removed] = game.waypoints.splice(bestIdx, 1);
                if (window.sfx) window.sfx.uiClick();
                game.toast(`Removed pin "${removed.name || 'Pin'}"`);
                game.renderMinimap(true);
                this.renderWorldMap(game);
            }
        });
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && mapModal.style.display === 'flex') {
                e.preventDefault();
                this.toggleWorldMap(game, false);
            }
        });
    },

    toggleDebug(game) {
        this.init(game);
        this.debugVisible = !this.debugVisible;
        const el = document.getElementById('f3DebugHud');
        if (el) el.style.display = this.debugVisible ? 'block' : 'none';
    },

    toggleWorldMap(game, force) {
        this.init(game);
        const modal = document.getElementById('worldMapModal');
        if (!modal) return;
        const show = force !== undefined ? force : modal.style.display === 'none';
        modal.style.display = show ? 'flex' : 'none';
        if (show) {
            this.mapCenterX = Math.floor(game.player.x);
            this.mapCenterY = Math.floor(game.player.y);
            this.renderWorldMap(game);
        }
    },

    drawRichMap(game, c, cx, cy, radY, aspect = null) {
        if (!c || !game || !game.world) return;
        const w = c.width, h = c.height;
        const useAspect = aspect || (w / Math.max(1, h));
        const radX = radY * useAspect;
        const ctx = c.getContext('2d');

        // Render chunky pixel terrain into fast offscreen buffer, draw sharp pins/text at FULL canvas resolution!
        const th = Math.min(180, h);
        const tw = Math.max(120, Math.round(th * useAspect));
        if (!this._rmTerrainCanvas) {
            this._rmTerrainCanvas = document.createElement('canvas');
            this._rmTerrainCtx = this._rmTerrainCanvas.getContext('2d');
        }
        if (this._rmTerrainCanvas.width !== tw || this._rmTerrainCanvas.height !== th) {
            this._rmTerrainCanvas.width = tw;
            this._rmTerrainCanvas.height = th;
            this._rmImg = this._rmTerrainCtx.createImageData(tw, th);
            this._rmElev = new Int8Array(tw * th);
        }
        const img = this._rmImg;
        const data = img.data;
        const elevCache = this._rmElev;
        const deltas = game.world.deltas;
        const hasDeltas = deltas && deltas.size > 0;

        // Xaero-style vivid pixel-map palette
        const palette = {
            meadow:     [58, 156, 34],
            forest:     [29, 112, 25],
            autumn:     [201, 98, 26],
            jungle:     [24, 128, 38],
            swamp:      [56, 108, 62],
            sakura:     [218, 148, 178],
            lost_isles: [64, 152, 68],
            desert:     [223, 206, 142],
            highlands:  [92, 134, 52],
            mountains:  [111, 117, 122],
            snow:       [236, 242, 248],
            mushroom:   [118, 86, 132],
            volcanic:   [138, 62, 34],
            corruption: [98, 56, 126],
            nether:     [148, 42, 32],
            end:        [214, 208, 156]
        };

        for (let sy = 0; sy < th; sy++) {
            const wy = Math.floor(cy + ((sy / th) - 0.5) * radY * 2);
            const rowOff = sy * tw;
            for (let sx = 0; sx < tw; sx++) {
                const wx = Math.floor(cx + ((sx / tw) - 0.5) * radX * 2);
                const i = rowOff + sx;
                const idx = i * 4;
                const elev = game.world.getElevationTier(wx, wy);
                elevCache[i] = elev;

                const hsh = Math.imul(wx ^ (wy << 1), 374761393) + Math.imul(wy, 668265263);
                const stip = (((hsh ^ (hsh >>> 13)) & 15) - 7) * 1.6;

                let rgb, shade = 0;
                if (elev === 0) {
                    const raw = game.world.getElevationRaw(wx, wy);
                    if (raw < 0.21) rgb = [22, 50, 184];
                    else if (raw < 0.26) rgb = [31, 69, 212];
                    else rgb = [45, 92, 224];
                    shade = stip * 1.3;
                } else {
                    const b = game.world.getBiomeAt(wx, wy);
                    if (elev >= 4) rgb = b === 'desert' ? [216, 184, 120] : [238, 243, 248];
                    else if (elev === 3) rgb = b === 'snow' ? [232, 238, 246] : [118, 124, 130];
                    else rgb = palette[b] || [58, 156, 34];
                    shade = (elev - 1) * 10 + stip;
                }

                if (elev > 0 && sx > 0 && sy > 0) {
                    const wE = elevCache[i - 1];
                    const nE = elevCache[i - tw];
                    if (wE === 0 || nE === 0) { rgb = [235, 226, 168]; shade = stip * 0.7; }
                    else if (elev > wE || elev > nE) shade += 18;
                    else if (elev < wE || elev < nE) shade -= 20;
                }

                if (hasDeltas) {
                    const d = deltas.get(`${wx},${wy}`);
                    if (d) {
                        if (d.groundType === 'wood_floor' || d.groundType === 'bridge') { rgb = [166, 108, 56]; shade = 4; }
                        else if (d.groundType === 'stone_road' || d.groundType === 'structure') { rgb = [138, 148, 160]; shade = 4; }
                        if (d.obj === 'chest') { rgb = [250, 204, 21]; shade = 12; }
                        else if (d.obj === 'nether_portal' || d.obj === 'end_portal') { rgb = [56, 189, 248]; shade = 16; }
                        else if (d.obj && d.obj.includes('wall')) { rgb = [220, 226, 234]; shade = 6; }
                    }
                }

                data[idx]     = Math.max(0, Math.min(255, rgb[0] + shade));
                data[idx + 1] = Math.max(0, Math.min(255, rgb[1] + shade));
                data[idx + 2] = Math.max(0, Math.min(255, rgb[2] + shade));
                data[idx + 3] = 255;
            }
        }
        this._rmTerrainCtx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this._rmTerrainCanvas, 0, 0, w, h);

        // Scale badges/text cleanly for both fullscreen map & smaller bag map
        const uiS = Math.max(1, Math.min(2.2, h / 320));
        const drawPin = (px, py, letter, boxCol, label) => {
            if (px < -30 || px > w + 30 || py < -30 || py > h + 30) return;
            const bw = Math.round(14 * uiS), bh = Math.round(14 * uiS);
            ctx.fillStyle = boxCol;
            ctx.fillRect(Math.round(px - bw / 2), Math.round(py - bh / 2), bw, bh);
            ctx.strokeStyle = 'rgba(0,0,0,0.9)';
            ctx.lineWidth = Math.max(1, uiS);
            ctx.strokeRect(Math.round(px - bw / 2) + 0.5, Math.round(py - bh / 2) + 0.5, bw - 1, bh - 1);
            ctx.fillStyle = '#fff';
            ctx.font = `bold ${Math.round(9 * uiS)}px "Segoe UI", Arial, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(letter, Math.round(px), Math.round(py + 0.5));
            ctx.font = `bold ${Math.round(8.5 * uiS)}px "Segoe UI", Arial, sans-serif`;
            const twLbl = ctx.measureText(label).width + Math.round(8 * uiS);
            const thLbl = Math.round(12 * uiS);
            const lx = Math.round(px - twLbl / 2);
            const ly = Math.round(py + bh / 2 + 2);
            ctx.fillStyle = 'rgba(10,14,24,0.86)';
            ctx.fillRect(lx, ly, twLbl, thLbl);
            ctx.fillStyle = '#f8fafc';
            ctx.fillText(label, Math.round(px), ly + thLbl / 2 + 0.5);
        };

        drawPin(((0 - cx) / (radX * 2) + 0.5) * w, ((0 - cy) / (radY * 2) + 0.5) * h, 'S', '#c084fc', 'Spawn');
        if (game.player.bedPos) {
            drawPin(((game.player.bedPos.tx - cx) / (radX * 2) + 0.5) * w, ((game.player.bedPos.ty - cy) / (radY * 2) + 0.5) * h, 'H', '#ef4444', 'Home');
        }
        for (const wp of game.waypoints || []) {
            const wx = ((wp.x - cx) / (radX * 2) + 0.5) * w;
            const wy = ((wp.y - cy) / (radY * 2) + 0.5) * h;
            const lbl = wp.name || 'Pin';
            drawPin(wx, wy, lbl.charAt(0).toUpperCase(), wp.color || '#38bdf8', lbl);
        }

        // Crisp white directional player arrow
        const ppx = ((game.player.x - cx) / (radX * 2) + 0.5) * w;
        const ppy = ((game.player.y - cy) / (radY * 2) + 0.5) * h;
        const ar = 5.5 * uiS;
        ctx.save();
        ctx.translate(ppx, ppy);
        ctx.beginPath();
        ctx.moveTo(0, -ar * 1.2);
        ctx.lineTo(ar * 0.85, ar * 0.9);
        ctx.lineTo(0, ar * 0.35);
        ctx.lineTo(-ar * 0.85, ar * 0.9);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = Math.max(1.5, 1.2 * uiS);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Crisp top-left coordinate pill (X: ... Z: ...)
        const cTxt = `X: ${Math.floor(game.player.x)}  Z: ${Math.floor(game.player.y)}`;
        ctx.font = `bold ${Math.round(9.5 * uiS)}px Consolas, monospace`;
        const cwPill = ctx.measureText(cTxt).width + Math.round(14 * uiS);
        const chPill = Math.round(16 * uiS);
        ctx.fillStyle = 'rgba(10,14,24,0.86)';
        ctx.fillRect(Math.round(8 * uiS), Math.round(8 * uiS), cwPill, chPill);
        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(cTxt, Math.round(15 * uiS), Math.round(8 * uiS) + chPill / 2 + 0.5);
        return { radX, radY };
    },

    renderWorldMap(game) {
        const c = document.getElementById('worldMapCanvas');
        if (!c || !game.world) return;
        const vw = Math.max(320, window.innerWidth || 1280);
        const vh = Math.max(240, (window.innerHeight || 720) - 52);
        const aspect = Math.max(0.5, Math.min(3.0, vw / vh));
        if (c.width !== vw || c.height !== vh) { c.width = vw; c.height = vh; }
        const radY = this.mapRad || 280;
        const cx = this.mapCenterX ?? Math.floor(game.player.x);
        const cy = this.mapCenterY ?? Math.floor(game.player.y);
        const { radX } = this.drawRichMap(game, c, cx, cy, radY, aspect);
        const info = document.getElementById('worldMapInfo');
        if (info) info.textContent = `Seed: ${game.world.seed} · View: ${Math.round(radX * 2)}×${Math.round(radY * 2)} tiles · Player: ${Math.floor(game.player.x)}, ${Math.floor(game.player.y)}`;
    },

    castFishingRod(game) {
        const tx = game.mouse.tileX;
        const ty = game.mouse.tileY;
        const tile = game.world.getTile(tx, ty);
        const dist = Math.hypot(tx + 0.5 - game.player.x, ty + 0.5 - game.player.y);
        if (dist > 6.5) { game.toast('Move closer to cast your line!'); return; }
        if (!tile || (tile.groundType !== 'water' && tile.groundType !== 'deep_water')) {
            game.toast('Aim at water to fish!');
            return;
        }
        if (window.sfx) window.sfx.waterSplash();
        game.spawnParticles(tx + 0.5, ty + 0.5, '#7dd3fc', 12);
        const roll = Math.random();
        let drop = 'raw_fish';
        if (roll > 0.92) drop = 'crystal';
        else if (roll > 0.78) drop = 'golden_carp';
        else if (roll > 0.65) drop = 'copper_ore';
        game.player.addItem(drop, 1);
        game.toast(`🎣 Caught ${game.items[drop]?.name || drop}!`);
        game.renderHotbar();
    },

    sortInventory(game) {
        const p = game.player;
        if (!p || !p.inventory) return;
        const merged = {};
        for (const s of p.inventory) {
            if (!s) continue;
            merged[s.id] = (merged[s.id] || 0) + s.count;
        }
        const sortedKeys = Object.keys(merged).sort((a, b) => (game.items[a]?.name || a).localeCompare(game.items[b]?.name || b));
        const next = new Array(p.inventory.length).fill(null);
        let i = 0;
        for (const k of sortedKeys) {
            let rem = merged[k];
            const maxS = game.items[k]?.stack || 64;
            while (rem > 0 && i < next.length) {
                const take = Math.min(rem, maxS);
                next[i++] = { id: k, count: take };
                rem -= take;
            }
        }
        p.inventory = next;
        if (window.sfx) window.sfx.place();
        game.toast('🎒 Inventory sorted!');
        game.renderHotbar();
    },

    update(game, dt) {
        this.fpsSmooth = this.fpsSmooth * 0.9 + (1 / Math.max(0.001, dt)) * 0.1;
        if (this.debugVisible) {
            const el = document.getElementById('f3DebugHud');
            if (el && game.world && game.player) {
                const px = Math.floor(game.player.x), py = Math.floor(game.player.y);
                const t = game.world.getTile(px, py);
                el.innerHTML = `FPS: ${Math.round(this.fpsSmooth)} | Seed: ${game.world.seed}<br>XYZ: ${px}, ${py} (Elev ${t?.elev ?? 1})<br>Biome: ${game.biomes[t?.biome]?.name || t?.biome || '?'} [${game.world.dimension}]`;
            }
        }
        // Low-HP Heartbeat audio cue
        if (game.running && !game.player.dead && game.player.mode !== 'creative') {
            const ratio = game.player.health / game.player.getEffectiveMaxHealth();
            if (ratio > 0 && ratio < 0.25) {
                this.heartbeatTimer -= dt;
                if (this.heartbeatTimer <= 0) {
                    this.heartbeatTimer = 0.95;
                    if (window.sfx && window.sfx.heartbeat) window.sfx.heartbeat();
                }
            }
        }
    },

    renderAtmosphere(game, ctx, cw, ch) {
        if (!game.world || !game.player || game.activeShader === 'none' || game.activeShader === 'retro') return;
        const t = game.world.getTile(Math.floor(game.player.x), Math.floor(game.player.y));
        const biome = t?.biome || 'meadow';

        // Aurora Borealis in Snow / Mountains at night
        if (game.isNight() && (biome === 'snow' || biome === 'mountains')) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const wave = Math.sin(game.globalAnimTime * 0.6) * 18;
            const g = ctx.createLinearGradient(0, 0, cw, ch * 0.35);
            g.addColorStop(0, 'rgba(34, 197, 94, 0.14)');
            g.addColorStop(0.5, 'rgba(56, 189, 248, 0.12)');
            g.addColorStop(1, 'rgba(168, 85, 247, 0.10)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, cw, ch * 0.30 + wave);
            ctx.restore();
        }

        // Fireflies at dusk/night in lush biomes, or Sakura petals in Sakura Grove
        const isDuskOrNight = game.isNight() || game.worldTime > 0.68 || game.worldTime < 0.24;
        if ((isDuskOrNight && ['meadow', 'forest', 'swamp', 'jungle'].includes(biome)) || biome === 'sakura') {
            ctx.save();
            const isSakura = biome === 'sakura';
            for (let i = 0; i < 14; i++) {
                const fx = ((i * 197 + game.globalAnimTime * (isSakura ? 26 : 12) * (i % 2 ? 1 : -0.6)) % cw + cw) % cw;
                const fy = ((i * 131 + Math.sin(game.globalAnimTime * 1.4 + i) * 22 + (isSakura ? game.globalAnimTime * 22 : 0)) % ch + ch) % ch;
                const pulse = 0.35 + Math.sin(game.globalAnimTime * 3.5 + i * 1.7) * 0.3;
                ctx.fillStyle = isSakura ? `rgba(244, 114, 182, ${pulse.toFixed(2)})` : `rgba(190, 242, 100, ${pulse.toFixed(2)})`;
                ctx.fillRect(fx, fy, isSakura ? 4 : 3, isSakura ? 3 : 3);
            }
            ctx.restore();
        }
    }
};
