/**
 * LEGO Fortnite–inspired modular systems:
 * - Holographic step-by-step Blueprints (free-snap or auto-build step!)
 * - Physics-based drivable Vehicles (Timber Rover, Lake Skiff Boat, Sky Airship)
 * - Village Square Leveling (Lv 1..5) & NPC Villager Job assignments
 * - Dynamic Biome Temperature Hazards (Cold / Comfortable / Hot)
 */
function _rectHouseSteps(w, h, floorSpr, floorGt, floorItem, wallObj, interior = []) {
    const steps = [];
    for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
            steps.push({ dx, dy, ground: floorSpr, gt: floorGt, cost: { [floorItem]: 1 } });
        }
    }
    const doorX = Math.floor(w / 2);
    for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
            const border = dx === 0 || dx === w - 1 || dy === 0 || dy === h - 1;
            if (!border) continue;
            if (dy === h - 1 && dx === doorX) {
                steps.push({ dx, dy, obj: 'door_closed', cost: { door: 1 } });
            } else {
                steps.push({ dx, dy, obj: wallObj, cost: { [wallObj]: 1 } });
            }
        }
    }
    for (const item of interior) steps.push(item);
    return steps;
}

const BLUEPRINTS = {
    shack: {
        tier: 1,
        roof: 'roof_wood',
        roofName: 'Timber Shingle Roof',
        name: 'T1 · Starter Timber Shack',
        desc: 'Compact starter shelter with wood floor, walls, door & torch.',
        unlockReq: {},
        unlockText: 'Unlocked at start',
        steps: _rectHouseSteps(3, 3, 'tile_wood_floor', 'wood_floor', 'wood_plank', 'wood_wall', [
            { dx: 1, dy: 1, obj: 'torch', cost: { torch: 1 } }
        ])
    },
    cabin: {
        tier: 1,
        roof: 'roof_wood',
        roofName: 'Timber Shingle Roof',
        name: 'T1 · Cozy Timber Cabin',
        desc: 'Step-by-step wooden cabin with bed, workbench, chest & torch.',
        unlockReq: {},
        unlockText: 'Unlocked at start',
        steps: _rectHouseSteps(4, 4, 'tile_wood_floor', 'wood_floor', 'wood_plank', 'wood_wall', [
            { dx: 1, dy: 1, obj: 'bed', cost: { bed: 1 } },
            { dx: 2, dy: 1, obj: 'workbench', cost: { workbench: 1 } },
            { dx: 1, dy: 2, obj: 'chest', cost: { chest: 1 } },
            { dx: 2, dy: 2, obj: 'torch', cost: { torch: 1 } }
        ])
    },
    cottage: {
        tier: 2,
        roof: 'roof_wood',
        roofName: 'Gabled Wood Roof',
        name: 'T2 · Oak & Stone Cottage',
        desc: 'Warm 5×4 family cottage with furnished living room, chest & hearth.',
        unlockReq: { level: 2, benchLv: 2 },
        unlockText: 'Unlock: LV 2 or Bench Lv 2',
        steps: _rectHouseSteps(5, 4, 'tile_wood_floor', 'wood_floor', 'wood_plank', 'wood_wall', [
            { dx: 1, dy: 1, obj: 'bed', cost: { bed: 1 } },
            { dx: 2, dy: 1, obj: 'chest', cost: { chest: 1 } },
            { dx: 3, dy: 1, obj: 'workbench', cost: { workbench: 1 } },
            { dx: 1, dy: 2, obj: 'wood_table', cost: { wood_table: 1 } },
            { dx: 3, dy: 2, obj: 'torch', cost: { torch: 1 } }
        ])
    },
    forgehouse: {
        tier: 2,
        roof: 'roof_teal',
        roofName: 'Slate Forge Roof',
        name: 'T2 · Smelting Forgehouse',
        desc: 'Reinforced stone workshop with Furnace, Anvil, Chest & torches.',
        unlockReq: { level: 2, benchLv: 2 },
        unlockText: 'Unlock: LV 2 or Bench Lv 2',
        steps: _rectHouseSteps(5, 4, 'tile_brick_0', 'stone_brick', 'stone_brick', 'stone_wall', [
            { dx: 1, dy: 1, obj: 'furnace', cost: { furnace: 1 } },
            { dx: 2, dy: 1, obj: 'anvil', cost: { anvil: 1 } },
            { dx: 3, dy: 1, obj: 'chest', cost: { chest: 1 } },
            { dx: 1, dy: 2, obj: 'torch', cost: { torch: 1 } },
            { dx: 3, dy: 2, obj: 'torch', cost: { torch: 1 } }
        ])
    },
    watchtower: {
        tier: 3,
        roof: 'roof_teal',
        roofName: 'Keep Slate Roof',
        name: 'T3 · Stone Watchtower',
        desc: 'Defensive stone keep with glowing beacon lamp.',
        unlockReq: { level: 4, bosses: 1 },
        unlockText: 'Unlock: LV 4 or 1 Boss Slain',
        steps: _rectHouseSteps(3, 3, 'tile_brick_0', 'stone_brick', 'stone_brick', 'stone_wall', [
            { dx: 1, dy: 1, obj: 'torch', cost: { torch: 1 } }
        ])
    },
    plaza: {
        tier: 3,
        name: 'T3 · Village Square Plaza',
        desc: 'Cobble plaza centered around a Village Square beacon.',
        unlockReq: { level: 4, bosses: 1 },
        unlockText: 'Unlock: LV 4 or 1 Boss Slain',
        steps: [
            { dx: 0, dy: 0, ground: 'tile_stone_0', gt: 'stone_road', cost: { stone: 1 } },
            { dx: 1, dy: 0, ground: 'tile_stone_0', gt: 'stone_road', cost: { stone: 1 } },
            { dx: 2, dy: 0, ground: 'tile_stone_0', gt: 'stone_road', cost: { stone: 1 } },
            { dx: 0, dy: 1, ground: 'tile_stone_0', gt: 'stone_road', cost: { stone: 1 } },
            { dx: 1, dy: 1, ground: 'tile_stone_0', gt: 'stone_road', cost: { stone: 1 } },
            { dx: 2, dy: 1, ground: 'tile_stone_0', gt: 'stone_road', cost: { stone: 1 } },
            { dx: 1, dy: 1, obj: 'village_square', cost: { village_square: 1 } },
            { dx: 0, dy: 0, obj: 'torch', cost: { torch: 1 } },
            { dx: 2, dy: 0, obj: 'torch', cost: { torch: 1 } }
        ]
    },
    manor: {
        tier: 4,
        roof: 'roof_teal',
        roofName: 'Grand Teal Manor Roof',
        name: 'T4 · Frontier Stone Manor',
        desc: 'Spacious 6×5 stone manor with full workshop, bed, storage & glowing halls.',
        unlockReq: { level: 6, bosses: 2 },
        unlockText: 'Unlock: LV 6 or 2 Bosses Slain',
        steps: _rectHouseSteps(6, 5, 'tile_wood_floor', 'wood_floor', 'wood_plank', 'stone_wall', [
            { dx: 1, dy: 1, obj: 'bed', cost: { bed: 1 } },
            { dx: 2, dy: 1, obj: 'chest', cost: { chest: 1 } },
            { dx: 3, dy: 1, obj: 'workbench', cost: { workbench: 1 } },
            { dx: 4, dy: 1, obj: 'furnace', cost: { furnace: 1 } },
            { dx: 1, dy: 2, obj: 'wood_table', cost: { wood_table: 1 } },
            { dx: 4, dy: 2, obj: 'anvil', cost: { anvil: 1 } },
            { dx: 1, dy: 3, obj: 'torch', cost: { torch: 1 } },
            { dx: 4, dy: 3, obj: 'torch', cost: { torch: 1 } }
        ])
    },
    castle: {
        tier: 5,
        roof: 'roof_teal',
        roofName: 'Citadel Slate Roof',
        name: 'T5 · Sovereign Citadel Keep',
        desc: 'Massive 7×6 dark-stone fortress with enchanting hall, smelter, storage & royal bed.',
        unlockReq: { level: 8, bosses: 3 },
        unlockText: 'Unlock: LV 8 or 3 Bosses Slain',
        steps: _rectHouseSteps(7, 6, 'tile_brick_0', 'stone_brick', 'stone_brick', 'dark_wall', [
            { dx: 1, dy: 1, obj: 'bed', cost: { bed: 1 } },
            { dx: 2, dy: 1, obj: 'chest', cost: { chest: 1 } },
            { dx: 3, dy: 1, obj: 'enchanting_table', cost: { enchanting_table: 1 } },
            { dx: 4, dy: 1, obj: 'chest', cost: { chest: 1 } },
            { dx: 5, dy: 1, obj: 'anvil', cost: { anvil: 1 } },
            { dx: 1, dy: 2, obj: 'metal_smelter', cost: { metal_smelter: 1 } },
            { dx: 5, dy: 2, obj: 'workbench', cost: { workbench: 1 } },
            { dx: 1, dy: 4, obj: 'torch', cost: { torch: 1 } },
            { dx: 5, dy: 4, obj: 'torch', cost: { torch: 1 } },
            { dx: 3, dy: 3, obj: 'village_square', cost: { village_square: 1 } }
        ])
    }
};

const VILLAGER_JOBS = [
    { id: 'idle',      label: 'Resting',            desc: 'Wanders peacefully around town.' },
    { id: 'smelt',     label: 'Smelter (Ore/Bars)', desc: 'Produces Copper & Iron Bars every 45s.' },
    { id: 'cook',      label: 'Chef (Food)',        desc: 'Cooks Berries, Bread & Steak every 40s.' },
    { id: 'farm',      label: 'Farmer (Crops)',     desc: 'Harvests Carrots & Fiber every 35s.' },
    { id: 'companion', label: 'Adventure Companion',desc: 'Follows you & fights enemies alongside you!' }
];

class Vehicle {
    constructor(type, x, y) {
        this.type = type; // 'rover' | 'boat' | 'airship'
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.angle = 0;
        this.thrustTimer = 0;
        this.bobPhase = Math.random() * Math.PI * 2;
    }

    update(dt, riding, keys, world) {
        this.bobPhase += dt * 3.2;
        if (this.thrustTimer > 0) this.thrustTimer = Math.max(0, this.thrustTimer - dt);

        if (riding) {
            let ix = 0, iy = 0;
            if (keys['w'] || keys['W'] || keys['ArrowUp']) iy -= 1;
            if (keys['s'] || keys['S'] || keys['ArrowDown']) iy += 1;
            if (keys['a'] || keys['A'] || keys['ArrowLeft']) ix -= 1;
            if (keys['d'] || keys['D'] || keys['ArrowRight']) ix += 1;
            const len = Math.hypot(ix, iy);
            const thrust = (keys[' '] || this.thrustTimer > 0) ? 1.85 : 1.0;
            if (len > 0) {
                ix /= len; iy /= len;
                const accel = (this.type === 'airship' ? 14 : (this.type === 'boat' ? 16 : 18)) * thrust;
                this.vx += ix * accel * dt;
                this.vy += iy * accel * dt;
                this.angle = Math.atan2(this.vy, this.vx);
                if (keys[' ']) this.thrustTimer = 0.25;
            }
        }

        // Friction & max speed cap
        const drag = this.type === 'boat' ? 0.14 : (this.type === 'airship' ? 0.18 : 0.08);
        this.vx *= Math.pow(drag, dt);
        this.vy *= Math.pow(drag, dt);

        const maxSp = (this.type === 'airship' ? 10.5 : (this.type === 'boat' ? 9.5 : 8.5)) * (this.thrustTimer > 0 ? 1.45 : 1.0);
        const sp = Math.hypot(this.vx, this.vy);
        if (sp > maxSp) {
            this.vx = (this.vx / sp) * maxSp;
            this.vy = (this.vy / sp) * maxSp;
        }

        const nx = this.x + this.vx * dt;
        const ny = this.y + this.vy * dt;

        if (this.type === 'airship') {
            // Flies right over trees, rocks & oceans!
            this.x = nx; this.y = ny;
        } else if (this.type === 'boat') {
            const tile = world.getTile(nx, ny);
            if (tile && (tile.groundType === 'water' || tile.groundType === 'deep_water' || tile.groundType === 'sand')) {
                this.x = nx; this.y = ny;
            } else {
                this.vx *= -0.25; this.vy *= -0.25;
            }
        } else {
            if (!world.isSolid(nx, this.y)) this.x = nx; else this.vx *= -0.2;
            if (!world.isSolid(this.x, ny)) this.y = ny; else this.vy *= -0.2;
        }
    }

    render(ctx, sx, sy, ts) {
        const lift = this.type === 'airship' ? ts * 0.85 + Math.sin(this.bobPhase) * 6 : (this.type === 'boat' ? Math.sin(this.bobPhase) * 2.5 : 0);
        const vy = sy - lift;

        // Ground shadow
        ctx.save();
        ctx.fillStyle = this.type === 'airship' ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + ts * 0.25, ts * 0.72, ts * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();

        // Chassis body
        ctx.translate(sx, vy);
        const col = this.type === 'boat' ? '#0284c7' : (this.type === 'airship' ? '#b45309' : '#92400e');
        const trim = this.type === 'boat' ? '#7dd3fc' : (this.type === 'airship' ? '#facc15' : '#cbd5e1');

        ctx.fillStyle = col;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-ts * 0.65, -ts * 0.32, ts * 1.3, ts * 0.64, 6);
        ctx.fill();
        ctx.stroke();

        // Trim stripe
        ctx.fillStyle = trim;
        ctx.fillRect(-ts * 0.52, -ts * 0.08, ts * 1.04, ts * 0.14);

        // Wheels (Rover)
        if (this.type === 'rover') {
            ctx.fillStyle = '#1e293b';
            [[-0.45,-0.38],[0.45,-0.38],[-0.45,0.22],[0.45,0.22]].forEach(([ox, oy]) => {
                ctx.fillRect(ox * ts - 5, oy * ts, 10, 8);
            });
        }

        // Lift Balloons (Airship)
        if (this.type === 'airship') {
            [-0.42, 0.42].forEach((ox) => {
                ctx.fillStyle = '#f43f5e';
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(ox * ts, -ts * 0.92, ts * 0.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.strokeStyle = '#e2e8f0';
                ctx.beginPath();
                ctx.moveTo(ox * ts, -ts * 0.62);
                ctx.lineTo(ox * ts, -ts * 0.25);
                ctx.stroke();
            });
        }

        // Thruster exhaust flame
        if (this.thrustTimer > 0) {
            ctx.fillStyle = '#fb923c';
            ctx.beginPath();
            ctx.arc(-Math.cos(this.angle) * ts * 0.72, -Math.sin(this.angle) * ts * 0.45, 7 + Math.random() * 4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

function computeVillageLevel(world, cx, cy) {
    let beds = 0, stations = 0, walls = 0, lights = 0, squares = 0;
    const r = 10;
    for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
            const t = world.getTile(Math.floor(cx) + dx, Math.floor(cy) + dy);
            if (!t || !t.obj) continue;
            if (t.obj === 'village_square') squares++;
            if (t.obj === 'bed') beds++;
            if (['workbench','furnace','anvil','lumber_mill','stone_breaker','gem_cutter','loom','enchanting_table'].includes(t.obj)) stations++;
            if (t.obj.includes('wall')) walls++;
            if (t.obj === 'torch' || t.obj === 'bonfire' || t.obj === 'redstone_lamp_on') lights++;
        }
    }
    const score = walls + beds * 6 + stations * 8 + lights * 3 + squares * 5;
    let level = 1;
    if (score >= 95) level = 5;
    else if (score >= 65) level = 4;
    else if (score >= 40) level = 3;
    else if (score >= 20) level = 2;
    return { level, score, beds, stations, walls, lights, hasSquare: squares > 0 };
}

function computeTemperature(world, player, isNight) {
    const biomeId = world.getBiomeAt(player.x, player.y);
    let temp = 0; // -100 (Freezing) .. 0 (Ideal) .. +100 (Scorching)
    if (biomeId === 'snow') temp = -62;
    else if (biomeId === 'desert') temp = 62;
    else if (biomeId === 'nether') temp = 84;
    else if (biomeId === 'highlands') temp = -22;
    else if (biomeId === 'end') temp = -38;
    if (isNight) temp -= 20;

    // Nearby campfires / furnaces / torches warm you up!
    for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
            const t = world.getTile(Math.floor(player.x) + dx, Math.floor(player.y) + dy);
            if (!t || !t.obj) continue;
            if (t.obj === 'bonfire' || t.obj === 'furnace') temp += 48;
            else if (t.obj === 'torch') temp += 4;
        }
    }

    // Equipping Charms OR Food/Drink buffs protects against extremes!
    const hasColdResist = (player.coldResistTimer > 0) || (player.charms && player.charms.some(id => id && player.items[id]?.coldResist));
    const hasHeatResist = (player.heatResistTimer > 0) || (player.charms && player.charms.some(id => id && player.items[id]?.heatResist));
    if (temp < 0 && hasColdResist) temp = Math.max(-25, temp + 58);
    if (temp > 0 && hasHeatResist) temp = Math.min(25, temp - 60);

    return Math.max(-100, Math.min(100, temp));
}

window.BLUEPRINTS = BLUEPRINTS;
window.VILLAGER_JOBS = VILLAGER_JOBS;
window.Vehicle = Vehicle;
window.computeVillageLevel = computeVillageLevel;
window.computeTemperature = computeTemperature;
