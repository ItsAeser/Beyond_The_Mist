/**
 * Terraria × Minecraft Deep Systems Module:
 * - Reforging Modifiers (Warding, Menacing, Legendary, etc.)
 * - XP Enchantments (Sharpness, Efficiency, Fortune, Mending, Arcane)
 * - 3x3 Shaped Crafting Grid Matcher
 * - Redstone Circuit Logic Propagator (Dust, Levers, Lamps, Pistons, Auto-Doors)
 * - Town NPC Housing Detector
 * - Shader Presets & Mod Pack Loader
 */
const REFORGE_MODIFIERS = [
    { id: 'warding',   name: 'Warding',   defense: 4, dmgMult: 1.00, speedBonus: 0.00, critBonus: 0.00, cost: 25 },
    { id: 'menacing',  name: 'Menacing',  defense: 0, dmgMult: 1.14, speedBonus: 0.00, critBonus: 0.02, cost: 30 },
    { id: 'quick',     name: 'Quick',     defense: 0, dmgMult: 1.04, speedBonus: 0.12, critBonus: 0.00, cost: 25 },
    { id: 'sharp',     name: 'Sharp',     defense: 0, dmgMult: 1.12, speedBonus: 0.00, critBonus: 0.05, cost: 25 },
    { id: 'hasty',     name: 'Hasty',     defense: 0, dmgMult: 1.06, speedBonus: 0.10, critBonus: 0.03, cost: 25 },
    { id: 'arcane',    name: 'Arcane',    defense: 1, dmgMult: 1.10, speedBonus: 0.04, critBonus: 0.06, cost: 32 },
    { id: 'legendary', name: 'Legendary', defense: 3, dmgMult: 1.24, speedBonus: 0.10, critBonus: 0.10, cost: 55 },
    { id: 'mythical',  name: 'Mythical',  defense: 2, dmgMult: 1.20, speedBonus: 0.08, critBonus: 0.12, cost: 55 },
    { id: 'broken',    name: 'Broken',    defense: 0, dmgMult: 0.85, speedBonus: 0.00, critBonus: 0.00, cost: 15 }
];

const ENCHANTMENTS = [
    { id: 'sharpness',  name: 'Sharpness',  desc: '+22% Combat Damage',     lvlCost: 2, dmgMult: 1.22 },
    { id: 'efficiency', name: 'Efficiency', desc: '+45% Mining Speed',      lvlCost: 2, mineMult: 1.45 },
    { id: 'fortune',    name: 'Fortune',    desc: '+1 Bonus Ore/Crop Drop', lvlCost: 3, fortune: 1 },
    { id: 'mending',    name: 'Mending',    desc: 'Heals HP on every kill', lvlCost: 3, lifesteal: 6 },
    { id: 'arcane',     name: 'Arcane',     desc: '+30% Magic/Mana Crit',   lvlCost: 2, critBonus: 0.14 }
];

// 3x3 shaped Minecraft crafting recipes (rows trimmed automatically on match)
const SHAPED_RECIPES = [
    { id: 'wood_pickaxe', result: 'wood_pickaxe', count: 1, label: 'Wood Pickaxe', pattern: ['WWW', '.S.', '.S.'], map: { W: 'wood_plank', S: 'wood' } },
    { id: 'wood_axe',     result: 'wood_axe',     count: 1, label: 'Wood Axe',     pattern: ['WW', 'WS', '.S'],   map: { W: 'wood_plank', S: 'wood' } },
    { id: 'wood_sword',   result: 'wood_sword',   count: 1, label: 'Wood Sword',   pattern: ['W', 'W', 'S'],      map: { W: 'wood_plank', S: 'wood' } },
    { id: 'stone_pickaxe',result: 'stone_pickaxe',count: 1, label: 'Stone Pickaxe',pattern: ['CCC', '.S.', '.S.'], map: { C: 'stone', S: 'wood' } },
    { id: 'torch',        result: 'torch',        count: 4, label: 'Torch ×4',     pattern: ['C', 'S'],           map: { C: 'coal', S: 'wood' } },
    { id: 'workbench',    result: 'workbench',    count: 1, label: 'Workbench',    pattern: ['WW', 'WW'],         map: { W: 'wood_plank' } },
    { id: 'furnace',      result: 'furnace',      count: 1, label: 'Furnace',      pattern: ['CCC', 'C.C', 'CCC'],map: { C: 'stone' } },
    { id: 'redstone_lamp',result: 'redstone_lamp',count: 2, label: 'Glow Lantern',pattern: ['.R.', 'RTR', '.R.'],map: { R: 'redstone_dust', T: 'torch' } },
    { id: 'nether_portal',result: 'nether_portal',count: 1, label: 'Emberdeep Gate',pattern: ['SSS', 'SCS', 'SSS'],map: { S: 'stone', C: 'coal' } },
    { id: 'enchanting_table', result: 'enchanting_table', count: 1, label: 'Enchanting Table', pattern: ['.C.', 'GSG', 'SSS'], map: { C: 'crystal', G: 'gold_bar', S: 'stone_brick' } }
];

const SHADER_PRESETS = {
    fantasy: {
        name: 'Lush Fantasy',
        desc: 'Vibrant emeralds, crisp shadows & warm sunlit bloom',
        filter: 'saturate(1.26) contrast(1.06) brightness(1.04)',
        overlay: 'radial-gradient(circle at 18% 12%, rgba(255,228,150,0.16), transparent 55%), radial-gradient(circle at 50% 50%, transparent 56%, rgba(8,18,32,0.34) 100%)',
        blend: 'screen',
        scanlines: false,
        bloomAlpha: 0.28
    },
    golden: {
        name: 'Golden Hour',
        desc: 'Rich amber sunset rays & warm painterly contrast',
        filter: 'sepia(0.24) saturate(1.32) contrast(1.08) brightness(1.03)',
        overlay: 'linear-gradient(135deg, rgba(255,175,75,0.22) 0%, rgba(255,110,60,0.08) 45%, rgba(45,15,55,0.28) 100%)',
        blend: 'soft-light',
        scanlines: false,
        bloomAlpha: 0.34
    },
    dreamy: {
        name: 'Dreamy Bloom',
        desc: 'Soft ethereal fairytale glow & pastel highlights',
        filter: 'saturate(1.38) brightness(1.08) contrast(0.98)',
        overlay: 'radial-gradient(circle at 50% 25%, rgba(216,180,254,0.20), transparent 60%), radial-gradient(circle at 50% 80%, rgba(125,211,252,0.16), transparent 55%)',
        blend: 'screen',
        scanlines: false,
        bloomAlpha: 0.42
    },
    moonlit: {
        name: 'Moonlit Emerald',
        desc: 'Cool teal-blue mystic fantasy color grading',
        filter: 'hue-rotate(12deg) saturate(1.18) contrast(1.10) brightness(0.96)',
        overlay: 'linear-gradient(180deg, rgba(14,116,144,0.18) 0%, rgba(15,23,42,0.22) 100%)',
        blend: 'soft-light',
        scanlines: false,
        bloomAlpha: 0.32
    },
    crt: {
        name: 'Retro CRT Glow',
        desc: 'Authentic arcade scanlines, phosphor pop & curved bezel',
        filter: 'contrast(1.16) brightness(1.06) saturate(1.22)',
        overlay: 'radial-gradient(circle at 50% 50%, transparent 62%, rgba(0,0,0,0.52) 100%)',
        blend: 'normal',
        scanlines: true,
        bloomAlpha: 0.25
    },
    noir: {
        name: 'Cinematic Noir',
        desc: 'High-contrast silver monochrome with deep film shadow',
        filter: 'grayscale(0.92) contrast(1.28) brightness(1.02)',
        overlay: 'radial-gradient(circle at 50% 50%, transparent 45%, rgba(0,0,0,0.55) 100%)',
        blend: 'normal',
        scanlines: false,
        bloomAlpha: 0.16
    },
    default: {
        name: 'Crisp Classic',
        desc: 'Pure untouched pixel art colors',
        filter: 'none',
        overlay: 'none',
        blend: 'normal',
        scanlines: false,
        bloomAlpha: 0.18
    }
};

class RedstoneEngine {
    constructor() {
        this.powered = new Set(); // "tx,ty"
    }

    isPowered(tx, ty) {
        return this.powered.has(`${Math.floor(tx)},${Math.floor(ty)}`);
    }

    propagate(world, cx, cy, radius = 16) {
        const sources = [];
        const minX = Math.floor(cx) - radius;
        const maxX = Math.floor(cx) + radius;
        const minY = Math.floor(cy) - radius;
        const maxY = Math.floor(cy) + radius;

        // Clear powered state in local window
        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                const k = `${x},${y}`;
                this.powered.delete(k);
                const t = world.getTile(x, y);
                if (t && t.obj === 'redstone_lever_on') {
                    sources.push([x, y]);
                    this.powered.add(k);
                }
            }
        }

        // BFS power spread across dust & adjacent devices
        const q = [...sources];
        const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
        while (q.length > 0) {
            const [px, py] = q.shift();
            for (const [dx, dy] of dirs) {
                const nx = px + dx;
                const ny = py + dy;
                if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
                const k = `${nx},${ny}`;
                const t = world.getTile(nx, ny);
                if (!t || !t.obj) continue;

                const isDust = t.obj === 'redstone_dust';
                const isLamp = t.obj === 'redstone_lamp_off' || t.obj === 'redstone_lamp_on';
                const isPiston = t.obj === 'redstone_piston_off' || t.obj === 'redstone_piston_on';
                const isDoor = t.obj === 'door_closed' || t.obj === 'door_open';

                if (!this.powered.has(k) && (isDust || isLamp || isPiston || isDoor)) {
                    this.powered.add(k);
                    if (isDust) q.push([nx, ny]);
                }
            }
        }

        // Update lamp, piston, and auto-door states inside window
        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                const t = world.getTile(x, y);
                if (!t || !t.obj) continue;
                const on = this.powered.has(`${x},${y}`);
                if (on && t.obj === 'redstone_lamp_off') world.setTile(x, y, { obj: 'redstone_lamp_on' });
                else if (!on && t.obj === 'redstone_lamp_on') world.setTile(x, y, { obj: 'redstone_lamp_off' });
                else if (on && t.obj === 'redstone_piston_off') world.setTile(x, y, { obj: 'redstone_piston_on' });
                else if (!on && t.obj === 'redstone_piston_on') world.setTile(x, y, { obj: 'redstone_piston_off' });
                else if (on && t.obj === 'door_closed') world.setTile(x, y, { obj: 'door_open' });
            }
        }
    }
}

class HousingChecker {
    /**
     * Checks whether a player-built room around (tx, ty) qualifies as Terraria-style NPC housing:
     * Enclosed floor + wall perimeter + light source (torch/bonfire/lamp) + furniture (bed/table/workbench).
     */
    static checkRoom(world, tx, ty) {
        const cx = Math.floor(tx);
        const cy = Math.floor(ty);
        let walls = 0, lights = 0, furniture = 0;
        for (let dy = -4; dy <= 4; dy++) {
            for (let dx = -4; dx <= 4; dx++) {
                const t = world.getTile(cx + dx, cy + dy);
                if (!t || !t.obj) continue;
                if (t.obj.includes('wall') || t.obj.includes('door')) walls++;
                if (t.obj === 'torch' || t.obj === 'bonfire' || t.obj === 'redstone_lamp_on') lights++;
                if (t.obj === 'bed' || t.obj === 'wood_table' || t.obj === 'workbench') furniture++;
            }
        }
        return walls >= 8 && lights >= 1 && furniture >= 1;
    }
}

function matchShapedGrid(grid3x3) {
    // Trim empty outer rows/cols
    let minR = 3, maxR = -1, minC = 3, maxC = -1;
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
            if (grid3x3[r][c]) {
                if (r < minR) minR = r;
                if (r > maxR) maxR = r;
                if (c < minC) minC = c;
                if (c > maxC) maxC = c;
            }
        }
    }
    if (maxR < minR) return null;
    const h = maxR - minR + 1;
    const w = maxC - minC + 1;

    for (const rec of SHAPED_RECIPES) {
        const ph = rec.pattern.length;
        const pw = rec.pattern[0].length;
        if (ph !== h || pw !== w) continue;
        let ok = true;
        for (let r = 0; r < ph && ok; r++) {
            for (let c = 0; c < pw && ok; c++) {
                const ch = rec.pattern[r][c];
                const expected = ch === '.' ? null : rec.map[ch];
                const actual = grid3x3[minR + r][minC + c];
                if (expected !== actual) ok = false;
            }
        }
        if (ok) return rec;
    }
    return null;
}

window.REFORGE_MODIFIERS = REFORGE_MODIFIERS;
window.ENCHANTMENTS = ENCHANTMENTS;
window.SHAPED_RECIPES = SHAPED_RECIPES;
window.SHADER_PRESETS = SHADER_PRESETS;
window.RedstoneEngine = RedstoneEngine;
window.HousingChecker = HousingChecker;
window.matchShapedGrid = matchShapedGrid;
