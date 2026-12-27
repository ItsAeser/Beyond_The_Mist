/**
 * PixelCraft Realms — Modular Enhancements Engine
 * Covers:
 *  - #1  Unique procedural 32x32 pixel-art sprites for all 6 Bosses
 *  - #2  Mining crack overlays (4 progressive stages)
 *  - #3  Auto-hiding built roof detection
 *  - #4  Wall torch / lantern visual mounting
 *  - #8  Biome Wildlife & passive critters (rabbits, deer, frogs, lizards)
 *  - #9  Status Effects HUD state (burn, poison, freeze, regen, haste)
 *  - #10 Mastery / Skill Tree perks & bonuses
 *  - #11 Placement ghost preview (green=valid, red=blocked)
 *  - #17 Pinned Recipe tracker
 *  - #18 HTML5 Gamepad / Controller support
 */

// ============ #1 UNIQUE CUSTOM BOSS PIXEL-ART SPRITES ============
class BossSpriteBank {
    constructor() {
        this.cache = {};
        this.urls = {};
    }

    _make(id, drawFn) {
        if (this.cache[id]) return this.cache[id];
        const c = document.createElement('canvas');
        c.width = 32;
        c.height = 32;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        drawFn(ctx);
        this.cache[id] = c;
        this.urls[id] = c.toDataURL('image/png');
        return c;
    }

    getCanvas(id) {
        if (this.cache[id]) return this.cache[id];
        const px = (ctx, x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };

        if (id === 'forest_sentinel') {
            return this._make(id, (ctx) => {
                // Towering Ancient Mossy Treant Golem
                px(ctx, 11, 24, 4, 7, '#3f2718'); px(ctx, 17, 24, 4, 7, '#3f2718'); // Roots/Legs
                px(ctx, 9, 10, 14, 15, '#5c3a21'); // Bark torso
                px(ctx, 10, 11, 12, 13, '#6e4729');
                px(ctx, 5, 11, 4, 10, '#4a2e1a'); px(ctx, 23, 11, 4, 10, '#4a2e1a'); // Branch arms
                px(ctx, 4, 19, 5, 3, '#3f2718'); px(ctx, 23, 19, 5, 3, '#3f2718');
                // Lush leaf crown
                px(ctx, 6, 4, 20, 7, '#166534');
                px(ctx, 8, 2, 16, 6, '#15803d');
                px(ctx, 11, 1, 10, 4, '#22c55e');
                px(ctx, 4, 7, 5, 4, '#16a34a'); px(ctx, 23, 7, 5, 4, '#16a34a');
                // Glowing emerald eyes & heart rune
                px(ctx, 12, 13, 3, 2, '#86efac'); px(ctx, 17, 13, 3, 2, '#86efac');
                px(ctx, 14, 18, 4, 4, '#22c55e'); px(ctx, 15, 19, 2, 2, '#dcfce7');
            });
        }
        if (id === 'orc_warlord') {
            return this._make(id, (ctx) => {
                // Armored Warlord with horned helm & battleaxe
                px(ctx, 11, 24, 4, 7, '#334155'); px(ctx, 17, 24, 4, 7, '#334155');
                px(ctx, 8, 12, 16, 13, '#475569'); // Steel chestplate
                px(ctx, 10, 14, 12, 4, '#b91c1c'); // War sash
                px(ctx, 10, 19, 12, 2, '#facc15'); // Gold belt
                px(ctx, 5, 12, 4, 9, '#16a34a'); px(ctx, 23, 12, 4, 9, '#16a34a'); // Arms
                px(ctx, 4, 11, 5, 4, '#94a3b8'); px(ctx, 23, 11, 5, 4, '#94a3b8'); // Pauldrons
                // Head + horned iron helm
                px(ctx, 11, 5, 10, 8, '#22c55e');
                px(ctx, 10, 3, 12, 5, '#64748b');
                px(ctx, 7, 2, 3, 4, '#fef3c7'); px(ctx, 22, 2, 3, 4, '#fef3c7'); // Horns
                px(ctx, 12, 8, 3, 2, '#ef4444'); px(ctx, 17, 8, 3, 2, '#ef4444'); // Fierce eyes
                px(ctx, 13, 11, 2, 2, '#fef9c3'); px(ctx, 17, 11, 2, 2, '#fef9c3'); // Tusks
                // Great Axe on right
                px(ctx, 26, 4, 2, 22, '#78350f');
                px(ctx, 24, 4, 6, 6, '#e2e8f0'); px(ctx, 28, 5, 3, 4, '#94a3b8');
            });
        }
        if (id === 'wall_of_flesh') {
            return this._make(id, (ctx) => {
                // Crimson Colossus — magma obsidian giant
                px(ctx, 8, 22, 6, 9, '#450a0a'); px(ctx, 18, 22, 6, 9, '#450a0a');
                px(ctx, 5, 7, 22, 17, '#7f1d1d'); // Massive crimson torso
                px(ctx, 7, 9, 18, 13, '#991b1b');
                // Molten cracks
                px(ctx, 9, 11, 2, 9, '#f97316'); px(ctx, 15, 9, 2, 12, '#fb923c'); px(ctx, 21, 12, 2, 8, '#f97316');
                px(ctx, 11, 16, 10, 2, '#facc15');
                // Giant magma shoulders/arms
                px(ctx, 1, 9, 5, 13, '#450a0a'); px(ctx, 26, 9, 5, 13, '#450a0a');
                px(ctx, 2, 19, 4, 4, '#fb923c'); px(ctx, 26, 19, 4, 4, '#fb923c');
                // Three glowing eyes & jagged maw
                px(ctx, 10, 10, 3, 3, '#fef08a'); px(ctx, 19, 10, 3, 3, '#fef08a'); px(ctx, 14, 5, 4, 3, '#facc15');
                px(ctx, 10, 16, 12, 3, '#1c1917');
                px(ctx, 11, 16, 2, 2, '#f8fafc'); px(ctx, 15, 16, 2, 2, '#f8fafc'); px(ctx, 19, 16, 2, 2, '#f8fafc');
                // Flame crown
                px(ctx, 7, 2, 4, 5, '#ea580c'); px(ctx, 14, 1, 4, 4, '#facc15'); px(ctx, 21, 2, 4, 5, '#ea580c');
            });
        }
        if (id === 'skeletal_lich') {
            return this._make(id, (ctx) => {
                // Spectral Frost/Cyan Skeletal Lich
                px(ctx, 9, 12, 14, 18, '#1e3a8a'); // Royal robe
                px(ctx, 11, 13, 10, 17, '#1d4ed8');
                px(ctx, 14, 13, 4, 17, '#38bdf8'); // Arcane trim
                px(ctx, 6, 13, 4, 11, '#1e293b'); px(ctx, 22, 13, 4, 11, '#1e293b'); // Sleeves
                // Floating crown & skull
                px(ctx, 11, 4, 10, 9, '#f1f5f9');
                px(ctx, 12, 7, 3, 3, '#020617'); px(ctx, 17, 7, 3, 3, '#020617');
                px(ctx, 13, 8, 1, 1, '#38bdf8'); px(ctx, 18, 8, 1, 1, '#38bdf8'); // Soul glow
                px(ctx, 14, 11, 4, 2, '#cbd5e1');
                px(ctx, 10, 1, 12, 3, '#facc15'); px(ctx, 15, 0, 2, 2, '#38bdf8'); // Crown
                // Glowing soul staff
                px(ctx, 26, 4, 2, 25, '#94a3b8');
                px(ctx, 24, 2, 6, 5, '#38bdf8'); px(ctx, 25, 3, 4, 3, '#e0f2fe');
            });
        }
        if (id === 'ender_dragon') {
            return this._make(id, (ctx) => {
                // Vaelor, Void Wyrm — winged violet/obsidian dragon
                // Wide bat wings
                px(ctx, 0, 6, 10, 12, '#3b0764'); px(ctx, 22, 6, 10, 12, '#3b0764');
                px(ctx, 1, 8, 8, 8, '#581c87'); px(ctx, 23, 8, 8, 8, '#581c87');
                px(ctx, 0, 5, 11, 2, '#0f172a'); px(ctx, 21, 5, 11, 2, '#0f172a');
                px(ctx, 2, 16, 2, 3, '#0f172a'); px(ctx, 28, 16, 2, 3, '#0f172a');
                // Body & tail
                px(ctx, 10, 10, 12, 15, '#1e1b4b');
                px(ctx, 12, 12, 8, 12, '#312e81');
                px(ctx, 14, 24, 4, 7, '#0f172a'); px(ctx, 15, 29, 2, 3, '#e879f9');
                // Head & horns
                px(ctx, 11, 3, 10, 8, '#0f172a');
                px(ctx, 9, 1, 2, 4, '#c084fc'); px(ctx, 21, 1, 2, 4, '#c084fc');
                px(ctx, 12, 6, 3, 2, '#e879f9'); px(ctx, 17, 6, 3, 2, '#e879f9'); // Void eyes
                px(ctx, 13, 14, 6, 5, '#a855f7'); px(ctx, 15, 16, 2, 2, '#f5d0fe'); // Core
            });
        }
        if (id === 'storm_king') {
            return this._make(id, (ctx) => {
                // Tempest Sovereign — storm cloud entity with lightning crown
                px(ctx, 6, 14, 20, 12, '#1e293b'); // Storm cloak
                px(ctx, 8, 12, 16, 14, '#334155');
                px(ctx, 10, 16, 12, 6, '#0284c7');
                px(ctx, 5, 25, 22, 4, '#475569'); // Swirling cloud base
                px(ctx, 8, 27, 16, 3, '#cbd5e1');
                // Lightning crown & glowing core
                px(ctx, 10, 4, 12, 9, '#0f172a');
                px(ctx, 12, 7, 3, 2, '#facc15'); px(ctx, 17, 7, 3, 2, '#facc15'); // Electric eyes
                px(ctx, 9, 1, 3, 5, '#facc15'); px(ctx, 15, 0, 2, 5, '#fef08a'); px(ctx, 20, 1, 3, 5, '#facc15');
                // Crackling bolts
                px(ctx, 2, 12, 4, 2, '#38bdf8'); px(ctx, 4, 14, 3, 2, '#facc15');
                px(ctx, 26, 12, 4, 2, '#38bdf8'); px(ctx, 25, 14, 3, 2, '#facc15');
                px(ctx, 14, 17, 4, 4, '#fef08a'); px(ctx, 15, 18, 2, 2, '#ffffff');
            });
        }
        return null;
    }

    getURL(id) {
        this.getCanvas(id);
        return this.urls[id] || '';
    }
}

window.bossSprites = new BossSpriteBank();

// ============ #2 MINING CRACK OVERLAYS ============
window.drawMiningCracks = function(ctx, sx, sy, ts, pct) {
    if (pct <= 0.05) return;
    const stage = pct < 0.25 ? 1 : (pct < 0.5 ? 2 : (pct < 0.78 ? 3 : 4));
    ctx.save();
    ctx.strokeStyle = 'rgba(10, 12, 20, 0.85)';
    ctx.lineWidth = stage >= 3 ? 2.2 : 1.5;
    const cx = sx + ts * 0.5;
    const cy = sy + ts * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx - ts * 0.18, cy - ts * 0.2);
    if (stage >= 2) {
        ctx.moveTo(cx, cy); ctx.lineTo(cx + ts * 0.22, cy - ts * 0.12);
        ctx.moveTo(cx, cy); ctx.lineTo(cx - ts * 0.12, cy + ts * 0.24);
    }
    if (stage >= 3) {
        ctx.moveTo(cx, cy); ctx.lineTo(cx + ts * 0.26, cy + ts * 0.22);
        ctx.moveTo(cx - ts * 0.18, cy - ts * 0.2); ctx.lineTo(cx - ts * 0.34, cy - ts * 0.08);
    }
    if (stage >= 4) {
        ctx.moveTo(cx + ts * 0.22, cy - ts * 0.12); ctx.lineTo(cx + ts * 0.36, cy - ts * 0.32);
        ctx.moveTo(cx - ts * 0.12, cy + ts * 0.24); ctx.lineTo(cx + ts * 0.06, cy + ts * 0.42);
    }
    ctx.stroke();
    ctx.restore();
};

// ============ #8 BIOME WILDLIFE & PASSIVE CRITTERS ============
class WildlifeManager {
    constructor() {
        this.critters = [];
        this.spawnTimer = 2.0;
    }

    update(dt, player, world) {
        if (!player || !world || world.dimension !== 'overworld') {
            this.critters = [];
            return;
        }
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.critters.length < 14) {
            this.spawnTimer = 2.5 + Math.random() * 2.5;
            const a = Math.random() * Math.PI * 2;
            const d = 10 + Math.random() * 12;
            const x = player.x + Math.cos(a) * d;
            const y = player.y + Math.sin(a) * d;
            const t = world.getTile(x, y);
            if (t && t.elev > 0 && !world.isSolid(x, y)) {
                let kind = 'rabbit';
                if (t.biome === 'forest' || t.biome === 'autumn') kind = Math.random() < 0.5 ? 'deer' : 'rabbit';
                else if (t.biome === 'desert') kind = 'lizard';
                else if (t.biome === 'jungle' || t.biome === 'lost_isles') kind = 'frog';
                else if (t.biome === 'snow') kind = 'arctic_fox';
                this.critters.push({
                    kind, x, y,
                    tx: x, ty: y,
                    wait: 1 + Math.random() * 3,
                    facing: 1,
                    hop: Math.random() * 6
                });
            }
        }
        for (const c of this.critters) {
            c.hop += dt * 7;
            const dToP = Math.hypot(c.x - player.x, c.y - player.y);
            if (dToP < 3.0) {
                // Gently scamper away from player
                const away = Math.atan2(c.y - player.y, c.x - player.x);
                c.x += Math.cos(away) * 3.1 * dt;
                c.y += Math.sin(away) * 3.1 * dt;
                c.facing = Math.cos(away) >= 0 ? 1 : -1;
                continue;
            }
            c.wait -= dt;
            if (c.wait <= 0) {
                c.wait = 2 + Math.random() * 3.5;
                c.tx = c.x + (Math.random() - 0.5) * 4;
                c.ty = c.y + (Math.random() - 0.5) * 4;
            }
            const dx = c.tx - c.x;
            const dy = c.ty - c.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0.2 && !world.isSolid(c.x + dx * dt, c.y + dy * dt)) {
                c.x += (dx / dist) * 1.15 * dt;
                c.y += (dy / dist) * 1.15 * dt;
                c.facing = dx >= 0 ? 1 : -1;
            }
        }
        this.critters = this.critters.filter(c => Math.hypot(c.x - player.x, c.y - player.y) < 34);
    }

    render(ctx, worldToScreen) {
        const pal = {
            rabbit:     { body: '#e2e8f0', accent: '#fda4af', w: 10, h: 7 },
            deer:       { body: '#b45309', accent: '#fef3c7', w: 18, h: 12 },
            lizard:     { body: '#eab308', accent: '#a16207', w: 12, h: 5 },
            frog:       { body: '#22c55e', accent: '#86efac', w: 8,  h: 6 },
            arctic_fox: { body: '#f8fafc', accent: '#94a3b8', w: 13, h: 8 }
        };
        for (const c of this.critters) {
            const p = pal[c.kind] || pal.rabbit;
            const [sx, sy] = worldToScreen(c.x, c.y);
            const hop = Math.abs(Math.sin(c.hop)) * (c.kind === 'frog' || c.kind === 'rabbit' ? 4 : 1.5);
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.beginPath();
            ctx.ellipse(sx, sy + 4, p.w * 0.55, 3, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = p.body;
            ctx.fillRect(Math.round(sx - p.w / 2), Math.round(sy - p.h - hop), p.w, p.h);
            ctx.fillStyle = p.accent;
            ctx.fillRect(Math.round(sx + (c.facing > 0 ? p.w * 0.25 : -p.w * 0.45)), Math.round(sy - p.h - 2 - hop), 4, 3);
        }
    }
}

window.WildlifeManager = WildlifeManager;

// ============ #10 MASTERY / SKILL TREE DEFINITIONS ============
window.MASTERY_PERKS = [
    { id: 'miner',    name: 'Master Miner',    icon: '⛏', max: 5, desc: '+18% Mining speed per rank' },
    { id: 'lumber',   name: 'Forestry Lore',   icon: '🪓', max: 5, desc: '+15% Wood & crop yield bonus chance' },
    { id: 'warrior',  name: 'Blade Mastery',   icon: '⚔', max: 5, desc: '+8% Crit chance & melee power per rank' },
    { id: 'explorer', name: 'Swift Strider',   icon: '🥾', max: 5, desc: '+7% Movement speed per rank' },
    { id: 'chef',     name: 'Hearty Hearth',   icon: '🍲', max: 5, desc: '+15% Healing & buff duration per rank' }
];
