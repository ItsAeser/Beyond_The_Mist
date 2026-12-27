/**
 * Player entity with smooth sub-tile physics, sliding collision, hotbar, armor slot,
 * RPG progression (HP/Mana/Hunger/XP/Level), buffs, and animated Pixel Crawler sprites.
 */
const PLAYER_CLASSES = {
    knight: {
        name: 'Knight',
        idleAnim: 'knight_idle',
        runAnim: 'knight_run',
        desc: 'Start with NOTHING. 10 Hearts · +20% Melee Power.',
        maxHealth: 100,
        maxMana: 50,
        speed: 4.3,
        starter: {}
    },
    rogue: {
        name: 'Rogue',
        idleAnim: 'rogue_idle',
        runAnim: 'rogue_run',
        desc: 'Start with NOTHING. 10 Hearts · Fast & +30% Crit.',
        maxHealth: 100,
        maxMana: 65,
        speed: 5.05,
        starter: {}
    },
    wizard: {
        name: 'Wizard',
        idleAnim: 'wizard_idle',
        runAnim: 'wizard_run',
        desc: 'Start with NOTHING. 10 Hearts · +70 Max Mana.',
        maxHealth: 100,
        maxMana: 120,
        speed: 4.5,
        starter: {}
    },
    summoner: {
        name: 'Summoner',
        idleAnim: 'citizen_idle',
        runAnim: 'citizen_run',
        desc: 'Start with NOTHING. 10 Hearts · +2 Max Minions.',
        maxHealth: 100,
        maxMana: 90,
        speed: 4.6,
        starter: {}
    }
};

class Player {
    constructor(classId = 'knight', itemsData = {}) {
        this.items = itemsData;
        this.setClass(classId, true);
        this.x = 0.5;
        this.y = 0.5;
        this.spawnX = 0.5;
        this.spawnY = 0.5;
        this.bedPos = null; // { tx, ty } when player sets a bed spawn!
        this.vx = 0;
        this.vy = 0;
        this.facingX = 1;
        this.radius = 0.3;
        this.isMoving = false;
        this.animTime = 0;

        this.swingTimer = 0;
        this.swingDuration = 0.24;
        this.swingAngle = 0;
        this.attackCooldown = 0;
        this.invulnTimer = 0;
        this.flashTimer = 0;
        this.speedBuffTimer = 0;

        this.xp = 0;
        this.level = 1;
        this.xpToNext = 60;
        this.hunger = 100;
        this.maxHunger = 100;
        this.dead = false;
        this.respawnTimer = 0;

        // Terraria × Minecraft expansion state
        this.mode = 'survival'; // 'survival' | 'hardcore' | 'creative'
        this.accessories = [null, null, null, null];
        this.charms = [null, null, null]; // 3 LEGO Fortnite Health / Resistance / Totem Charm slots!
        this.modifiers = {};    // itemId -> modifier object
        this.enchantments = {}; // itemId -> enchantment object
        this.ironskinTimer = 0;
        this.heatResistTimer = 0;
        this.coldResistTimer = 0;
        this.essence = 0;
        this.discovered = new Set();
        this.dashCooldown = 0;
        this.dashVx = 0;
        this.dashVy = 0;
        this.flyHeight = 0;     // 0..1 visual lift when gliding/flying with Wings/Elytra/Creative
        this.flyBoostTimer = 0;
        this.hookTarget = null; // { x, y }
        this.inWater = false;
        this.deepWater = false;
        this.swimTime = 0;

        // Combo Melee, Parry, Dash-Strike, Mount, Companion Wolf & Trophy Aura Buffs
        this.comboStep = 0;
        this.comboTimer = 0;
        this.dashStrikeTimer = 0;
        this.parryTimer = 0;
        this.parryCooldown = 0;
        this.parriedHit = false;
        this.mounted = false;
        this.hasWolf = false;
        this.trophyBuffs = { speed: 0, melee: 0, defense: 0, mana: 0, hearts: 0, damage: 0 };
    }

    setClass(classId, resetInventory = false) {
        const cls = PLAYER_CLASSES[classId] || PLAYER_CLASSES.knight;
        this.classId = PLAYER_CLASSES[classId] ? classId : 'knight';
        this.maxHealth = cls.maxHealth;
        this.health = cls.maxHealth;
        this.maxMana = cls.maxMana;
        this.mana = cls.maxMana;
        this.baseSpeed = cls.speed;

        if (resetInventory) {
            this.inventory = {};
            this.hotbar = new Array(9).fill(null);
            this.equippedArmor = null;
            this.selectedSlot = 0;
        }
    }

    getDefense() {
        let def = Math.floor((this.level - 1) * 1.2);
        if (this.equippedArmor && this.items[this.equippedArmor]) {
            def += this.items[this.equippedArmor].defense || 0;
            def += this.modifiers[this.equippedArmor]?.defense || 0;
        }
        for (const acc of this.accessories) {
            if (!acc) continue;
            def += this.items[acc]?.defense || 0;
            def += this.modifiers[acc]?.defense || 0;
        }
        for (const ch of (this.charms || [])) {
            if (!ch) continue;
            def += this.items[ch]?.defense || 0;
            def += this.modifiers[ch]?.defense || 0;
        }
        if (this.ironskinTimer > 0) def += 8;
        if (this.trophyBuffs?.defense) def += 6;
        return def;
    }

    getEffectiveMaxHealth() {
        let bonus = 0;
        for (const ch of (this.charms || [])) {
            if (ch && this.items[ch]?.hpBonus) bonus += this.items[ch].hpBonus;
        }
        if (this.trophyBuffs?.hearts) bonus += 20;
        return this.maxHealth + bonus;
    }

    hasAccessory(checkFn) {
        return this.accessories.some(id => id && this.items[id] && checkFn(this.items[id]));
    }

    getSpeedMultiplier() {
        let m = this.speedBuffTimer > 0 ? 1.35 : 1.0;
        for (const acc of this.accessories) {
            if (!acc) continue;
            m += (this.items[acc]?.speedBonus || 0) + (this.modifiers[acc]?.speedBonus || 0);
        }
        const sel = this.getSelectedItemId();
        if (sel && this.modifiers[sel]) m += this.modifiers[sel].speedBonus || 0;
        if (this.flyBoostTimer > 0) m += 1.05;
        if (this.mounted && !this.inWater) m *= 1.65;
        if (this.trophyBuffs?.speed) m *= 1.1;
        if (this.mode === 'creative') m *= 1.4;
        return m;
    }

    getDamageMultiplier(itemId = null) {
        let m = 1.0;
        if (this.trophyBuffs?.damage) m *= 1.2;
        if (this.trophyBuffs?.melee) m *= 1.15;
        for (const acc of this.accessories) {
            if (acc && this.modifiers[acc]) m *= this.modifiers[acc].dmgMult || 1.0;
        }
        if (itemId && this.modifiers[itemId]) m *= this.modifiers[itemId].dmgMult || 1.0;
        if (itemId && this.enchantments[itemId]) m *= this.enchantments[itemId].dmgMult || 1.0;
        return m;
    }

    getMiningSpeedMultiplier(itemId = null) {
        if (this.mode === 'creative') return 99.0;
        let m = 1.0;
        if (itemId && this.enchantments[itemId]?.mineMult) m *= this.enchantments[itemId].mineMult;
        return m;
    }

    getMaxMinions() {
        return this.classId === 'summoner' ? 4 : 2;
    }

    getSelectedItemId() {
        const id = this.hotbar[this.selectedSlot];
        if (id && (this.inventory[id] || 0) > 0) return id;
        return null;
    }

    getSelectedItem() {
        const id = this.getSelectedItemId();
        return id ? { id, ...this.items[id] } : null;
    }

    addItem(itemId, count = 1) {
        if (!itemId || count <= 0) return false;
        const curCount = this.inventory[itemId] || 0;
        if (this.mode !== 'creative' && curCount <= 0 && itemId !== 'coin') {
            const usedSlots = Object.keys(this.inventory).filter(k => k !== 'coin' && (this.inventory[k] || 0) > 0).length;
            if (usedSlots >= 30) return false;
        }
        this.inventory[itemId] = curCount + count;
        if (this.discovered && !this.discovered.has(itemId)) {
            this.discovered.add(itemId);
            this.lastNewDiscovery = itemId;
        }

        // Auto-place into empty hotbar slot if useful and not already present
        if (!this.hotbar.includes(itemId) && this.items[itemId] && this.items[itemId].type !== 'currency') {
            const empty = this.hotbar.findIndex(s => !s || !(this.inventory[s] > 0));
            if (empty !== -1) this.hotbar[empty] = itemId;
        }
        return true;
    }

    consumeItems(requirements) {
        for (const [id, count] of Object.entries(requirements)) {
            if ((this.inventory[id] || 0) < count) return false;
        }
        for (const [id, count] of Object.entries(requirements)) {
            this.inventory[id] -= count;
            if (this.inventory[id] <= 0) {
                delete this.inventory[id];
                for (let i = 0; i < this.hotbar.length; i++) {
                    if (this.hotbar[i] === id) this.hotbar[i] = null;
                }
            }
        }
        return true;
    }

    addXP(amount) {
        this.xp += amount;
        let leveled = false;
        while (this.xp >= this.xpToNext) {
            this.xp -= this.xpToNext;
            this.level++;
            this.xpToNext = Math.round(this.xpToNext * 1.45);
            this.maxHealth += 12;
            this.health = this.maxHealth;
            this.maxMana += 8;
            this.mana = this.maxMana;
            leveled = true;
        }
        return leveled;
    }

    triggerParry() {
        if (this.dead || this.parryCooldown > 0) return false;
        this.parryTimer = 0.34;
        this.parryCooldown = 1.15;
        this.parriedHit = false;
        return true;
    }

    takeDamage(rawAmount) {
        if (this.mode === 'creative' || this.invulnTimer > 0 || this.dead) return 0;
        if (this.parryTimer > 0) {
            this.parryTimer = 0;
            this.parriedHit = true;
            this.invulnTimer = 0.45;
            if (window.sfx) window.sfx.reforge();
            return 0;
        }
        const scaled = rawAmount * 0.55; // Balanced for 4–6 Heart max health pool
        const mitigated = Math.max(1, Math.round(scaled - this.getDefense() * 0.35));
        this.health = Math.max(0, this.health - mitigated);
        this.invulnTimer = 0.55;
        this.flashTimer = 0.22;
        if (this.health <= 0) {
            // Totem of Undying Charm: revives you once automatically!
            const totemIdx = (this.charms || []).findIndex(id => id && this.items[id]?.reviveOnce);
            if (totemIdx !== -1) {
                this.charms[totemIdx] = null;
                this.health = this.getEffectiveMaxHealth();
                this.invulnTimer = 2.5;
                this.dead = false;
                if (window.sfx) window.sfx.levelUp();
                this.revivedByTotem = true;
                return mitigated;
            }
            this.dead = true;
            this.respawnTimer = 2.6;
        }
        return mitigated;
    }

    update(dt, keys, world, binds = null) {
        this.animTime += dt;
        if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);
        if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
        if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt);
        if (this.speedBuffTimer > 0) this.speedBuffTimer = Math.max(0, this.speedBuffTimer - dt);
        if (this.ironskinTimer > 0) this.ironskinTimer = Math.max(0, this.ironskinTimer - dt);
        if (this.heatResistTimer > 0) this.heatResistTimer = Math.max(0, this.heatResistTimer - dt);
        if (this.coldResistTimer > 0) this.coldResistTimer = Math.max(0, this.coldResistTimer - dt);
        if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
        if (this.flyBoostTimer > 0) this.flyBoostTimer = Math.max(0, this.flyBoostTimer - dt);
        if (this.comboTimer > 0) {
            this.comboTimer = Math.max(0, this.comboTimer - dt);
            if (this.comboTimer === 0) this.comboStep = 0;
        }
        if (this.dashStrikeTimer > 0) this.dashStrikeTimer = Math.max(0, this.dashStrikeTimer - dt);
        if (this.parryTimer > 0) this.parryTimer = Math.max(0, this.parryTimer - dt);
        if (this.parryCooldown > 0) this.parryCooldown = Math.max(0, this.parryCooldown - dt);

        if (this.dead) {
            this.respawnTimer -= dt;
            return;
        }

        const matchKey = (code) => {
            if (!code) return false;
            return !!(keys[code] || keys[code.toLowerCase()] || keys[code.toUpperCase()]);
        };
        const kUp = binds?.moveUp || 'w';
        const kDown = binds?.moveDown || 's';
        const kLeft = binds?.moveLeft || 'a';
        const kRight = binds?.moveRight || 'd';
        const kSprint = binds?.sprint || 'Shift';
        const kFly = binds?.fly || 'q';

        // Creative / Wings / Elytra / Glider / Rocket Boots vertical lift
        const selItem = this.getSelectedItem();
        const wantsFly = (this.mode === 'creative' || this.hasAccessory(a => a.flight) || !!selItem?.flight) && (matchKey(kFly) || this.flyBoostTimer > 0);
        this.flyHeight += ((wantsFly ? 1 : 0) - this.flyHeight) * Math.min(1, dt * 6);

        // Grappling Hook pull physics
        if (this.hookTarget) {
            const hdx = this.hookTarget.x - this.x;
            const hdy = this.hookTarget.y - this.y;
            const hd = Math.hypot(hdx, hdy);
            if (hd < 0.75) {
                this.hookTarget = null;
            } else {
                const sp = 16.5 * dt;
                this.x += (hdx / hd) * sp;
                this.y += (hdy / hd) * sp;
                return;
            }
        }

        // Dash velocity decay
        if (Math.hypot(this.dashVx, this.dashVy) > 0.2) {
            const nx = this.x + this.dashVx * dt;
            const ny = this.y + this.dashVy * dt;
            if (!this._collides(nx, this.y, world)) this.x = nx;
            if (!this._collides(this.x, ny, world)) this.y = ny;
            this.dashVx *= Math.pow(0.015, dt);
            this.dashVy *= Math.pow(0.015, dt);
        }

        // Passive mana & gentle hunger regen (Creative stays full!)
        if (this.mode === 'creative') {
            this.health = this.maxHealth;
            this.mana = this.maxMana;
            this.hunger = this.maxHunger;
        } else {
            this.mana = Math.min(this.maxMana, this.mana + dt * (this.classId === 'wizard' ? 8.5 : 4.2));
            this.hunger = Math.max(0, this.hunger - dt * 0.35);
            const effMaxHp = this.getEffectiveMaxHealth();
            const charmRegen = (this.charms || []).reduce((acc, id) => acc + (id && this.items[id]?.regen ? this.items[id].regen : 0), 0);
            if (charmRegen > 0 && this.health < effMaxHp) {
                this.health = Math.min(effMaxHp, this.health + dt * charmRegen);
            }
            if (this.hunger > 60 && this.health < effMaxHp) {
                this.health = Math.min(effMaxHp, this.health + dt * 1.1);
            } else if (this.hunger <= 0) {
                this.health = Math.max(1, this.health - dt * 1.5);
            }
        }

        let ix = 0;
        let iy = 0;
        if (matchKey(kUp) || keys['ArrowUp']) iy -= 1;
        if (matchKey(kDown) || keys['ArrowDown']) iy += 1;
        if (matchKey(kLeft) || keys['ArrowLeft']) ix -= 1;
        if (matchKey(kRight) || keys['ArrowRight']) ix += 1;

        // Detect swimming state when standing in water (unless flying above it!)
        const underTile = world.getTile(Math.floor(this.x), Math.floor(this.y));
        const onWater = underTile && (underTile.groundType === 'water' || underTile.groundType === 'deep_water');
        this.inWater = !!(onWater && this.flyHeight < 0.25);
        this.deepWater = !!(underTile && underTile.groundType === 'deep_water' && this.inWater);
        if (this.inWater) this.swimTime += dt * (this.isMoving ? 5.2 : 2.2);

        this.isMoving = ix !== 0 || iy !== 0;
        if (this.isMoving) {
            const len = Math.hypot(ix, iy);
            ix /= len;
            iy /= len;
            if (ix < -0.1) this.facingX = -1;
            else if (ix > 0.1) this.facingX = 1;

            const canWaterWalk = this.hasAccessory(a => a.waterWalk);
            const swimMult = (this.inWater && !canWaterWalk) ? (this.deepWater ? 0.62 : 0.72) : 1.0;
            const sprint = (matchKey(kSprint) && (this.hunger > 10 || this.mode === 'creative')) ? 1.32 : 1.0;
            const speed = this.baseSpeed * sprint * this.getSpeedMultiplier() * swimMult;
            const nx = this.x + ix * speed * dt;
            const ny = this.y + iy * speed * dt;

            // Flying (Creative or Wings/Elytra boost) glides smoothly over obstacles & water!
            if (this.flyHeight > 0.35) {
                this.x = nx;
                this.y = ny;
            } else {
                if (!this._collides(nx, this.y, world)) this.x = nx;
                if (!this._collides(this.x, ny, world)) this.y = ny;
            }

            if (sprint > 1.0 && this.mode !== 'creative') this.hunger = Math.max(0, this.hunger - dt * 0.7);
        }
    }

    _collides(px, py, world) {
        const r = this.radius;
        return world.isSolid(px - r, py - r * 0.6)
            || world.isSolid(px + r, py - r * 0.6)
            || world.isSolid(px - r, py + r)
            || world.isSolid(px + r, py + r);
    }

    respawn(world = null) {
        this.dead = false;
        this.x = 0.5;
        this.y = 0.5;
        this.health = this.getEffectiveMaxHealth();
        this.mana = this.maxMana;
        this.hunger = Math.max(60, this.hunger);
        this.invulnTimer = 1.6;
        return false;
    }

    render(ctx, screenX, screenY, tileSize, assetMgr) {
        const cls = PLAYER_CLASSES[this.classId] || PLAYER_CLASSES.knight;
        const animId = this.isMoving ? cls.runAnim : cls.idleAnim;
        const anim = assetMgr.config && assetMgr.config.animations[animId];

        // Ground contact shadow (replaced by animated water ripples when swimming!)
        const flyPx = this.flyHeight * tileSize * 0.72;
        if (this.inWater) {
            ctx.save();
            // Expanding concentric white swimming ripple rings
            for (let i = 0; i < 2; i++) {
                const phase = (this.swimTime * 0.45 + i * 0.5) % 1;
                const rr = tileSize * (0.28 + phase * 0.42);
                ctx.strokeStyle = `rgba(224, 242, 254, ${((1 - phase) * 0.72).toFixed(2)})`;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(screenX, screenY + tileSize * 0.08, rr, rr * 0.42, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        } else {
            ctx.save();
            const shRx = tileSize * (this.mounted ? 0.56 : (0.38 - this.flyHeight * 0.1));
            const shRy = tileSize * (0.16 - this.flyHeight * 0.04);
            // Soft outer directional character shadow
            ctx.fillStyle = 'rgba(5, 10, 20, 0.16)';
            ctx.beginPath();
            ctx.ellipse(screenX + tileSize * 0.08, screenY + tileSize * 0.26, shRx * 1.18, shRy * 1.15, 0.15, 0, Math.PI * 2);
            ctx.fill();
            // Grounded contact shadow under feet
            ctx.fillStyle = 'rgba(5, 10, 20, 0.34)';
            ctx.beginPath();
            ctx.ellipse(screenX, screenY + tileSize * 0.24, shRx * 0.88, shRy * 0.85, 0, 0, Math.PI * 2);
            ctx.fill();
            // Meadow Steed Mount body underneath player when mounted!
            if (this.mounted) {
                const stride = this.isMoving ? Math.sin(this.animTime * 16) * 3 : 0;
                const dir = this.facingX >= 0 ? 1 : -1;
                ctx.fillStyle = '#78350f';
                ctx.fillRect(screenX - tileSize * 0.36, screenY - tileSize * 0.04 + stride * 0.3, tileSize * 0.72, tileSize * 0.30);
                // Legs
                ctx.fillStyle = '#451a03';
                ctx.fillRect(screenX - tileSize * 0.32, screenY + tileSize * 0.2 + stride * 0.4, 5, 10);
                ctx.fillRect(screenX + tileSize * 0.22, screenY + tileSize * 0.2 - stride * 0.4, 5, 10);
                // Head & Mane
                ctx.fillStyle = '#92400e';
                ctx.fillRect(screenX + dir * tileSize * 0.30 - (dir < 0 ? 10 : 0), screenY - tileSize * 0.26, 12, 16);
                ctx.fillStyle = '#fef3c7';
                ctx.fillRect(screenX - tileSize * 0.18, screenY - tileSize * 0.08, tileSize * 0.36, 7);
            }
            ctx.restore();
        }
        // Parry Shield Arc flash when [F] / Right-Click parry is active!
        if (this.parryTimer > 0) {
            ctx.save();
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.92)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(screenX, screenY - tileSize * 0.18, tileSize * 0.56, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Grappling Hook tether rope
        if (this.hookTarget) {
            ctx.save();
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 3]);
            ctx.beginPath();
            ctx.moveTo(screenX, screenY - flyPx - tileSize * 0.2);
            ctx.lineTo(screenX + (this.hookTarget.x - this.x) * tileSize, screenY + (this.hookTarget.y - this.y) * tileSize);
            ctx.stroke();
            ctx.restore();
        }

        // Gentle breathing squash & stretch + lift when flying + swimming bob/tilt!
        const swimBob = this.inWater ? Math.sin(this.swimTime) * 3.2 : 0;
        const swimTilt = this.inWater && this.isMoving ? Math.sin(this.swimTime * 1.4) * 0.14 * this.facingX : 0;
        const breathe = (this.isMoving || this.inWater) ? 0 : Math.sin(this.animTime * 3.8) * 0.025;
        const drawSize = anim && anim.frameW === 64 ? tileSize * 2.0 : tileSize * 1.05;
        const dw = drawSize * (1 - breathe * 0.6);
        const dh = drawSize * (1 + breathe);
        const dx = Math.round(screenX - dw / 2);
        const dy = Math.round(screenY - flyPx + swimBob - dh * (anim && anim.frameW === 64 ? 0.62 : 0.76) + (this.inWater ? tileSize * 0.16 : 0));

        const alpha = this.dead ? 0.35 : (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0 ? 0.6 : 1);
        ctx.save();
        if (this.inWater) {
            // Clip legs below the shimmering waterline so it truly looks submerged!
            const waterLineY = screenY + tileSize * (this.deepWater ? 0.0 : 0.08);
            ctx.beginPath();
            ctx.rect(screenX - tileSize * 1.4, screenY - tileSize * 2.4, tileSize * 2.8, tileSize * 2.4 + (waterLineY - screenY));
            ctx.clip();
            ctx.translate(screenX, screenY);
            ctx.rotate(swimTilt);
            ctx.translate(-screenX, -screenY);
        }
        assetMgr.drawAnim(ctx, animId, this.animTime, dx, dy, dw, dh, {
            flipX: this.facingX < 0,
            flash: this.flashTimer > 0,
            alpha
        });
        ctx.restore();

        // Crisp front foam arc right across the waterline when swimming
        if (this.inWater) {
            const wy = screenY + tileSize * (this.deepWater ? 0.0 : 0.08) + Math.sin(this.swimTime * 1.2) * 1.5;
            ctx.save();
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(screenX - tileSize * 0.34, wy);
            ctx.quadraticCurveTo(screenX, wy + (this.isMoving ? 4 : 2), screenX + tileSize * 0.34, wy);
            ctx.stroke();
            ctx.restore();
        }

        // Draw active weapon / tool swing arc!
        const sel = this.getSelectedItem();
        if (sel && sel.sprite && (this.swingTimer > 0 || sel.type === 'weapon' || sel.type === 'tool')) {
            const swinging = this.swingTimer > 0;
            const prog = swinging ? (1 - this.swingTimer / this.swingDuration) : 0;
            const baseAngle = swinging
                ? this.swingAngle - 1.15 + prog * 2.3
                : (this.facingX < 0 ? Math.PI - 0.5 : 0.5);
            const dist = tileSize * (swinging ? 0.62 : 0.36);
            const wx = screenX + Math.cos(baseAngle) * dist;
            const wy = screenY - tileSize * 0.12 + Math.sin(baseAngle) * dist;

            ctx.save();
            ctx.translate(wx, wy);
            ctx.rotate(baseAngle + Math.PI / 2);
            const isize = tileSize * (swinging ? 0.92 : 0.62);
            assetMgr.drawSpriteFitted(ctx, sel.sprite, -isize / 2, -isize / 2, isize, isize, sel.tint ? { tint: sel.tint } : null);
            ctx.restore();

            if (swinging && sel.weapon === 'melee') {
                const isFinisher = this.comboStep === 2;
                ctx.save();
                ctx.strokeStyle = isFinisher ? '#f97316' : (sel.tint || '#fef08a');
                ctx.globalAlpha = (1 - prog) * (isFinisher ? 0.92 : 0.7);
                ctx.lineWidth = isFinisher ? 7 : 4;
                const arcR = tileSize * (isFinisher ? 1.48 : 1.15);
                const sweep = isFinisher ? 2.6 : 1.8;
                ctx.beginPath();
                ctx.arc(screenX, screenY - tileSize * 0.1, arcR, this.swingAngle - sweep / 2, this.swingAngle - sweep / 2 + prog * sweep);
                ctx.stroke();
                ctx.restore();
            }
        }
    }

    exportState() {
        return {
            classId: this.classId,
            x: this.x,
            y: this.y,
            spawnX: this.spawnX,
            spawnY: this.spawnY,
            bedPos: this.bedPos ? { ...this.bedPos } : null,
            health: this.health,
            maxHealth: this.maxHealth,
            mana: this.mana,
            maxMana: this.maxMana,
            hunger: this.hunger,
            xp: this.xp,
            level: this.level,
            xpToNext: this.xpToNext,
            inventory: { ...this.inventory },
            hotbar: [...this.hotbar],
            selectedSlot: this.selectedSlot,
            equippedArmor: this.equippedArmor,
            mode: this.mode,
            accessories: [...this.accessories],
            charms: [...(this.charms || [null, null, null])],
            modifiers: { ...this.modifiers },
            enchantments: { ...this.enchantments },
            essence: this.essence || 0,
            mounted: !!this.mounted,
            hasWolf: !!this.hasWolf
        };
    }

    importState(s) {
        if (!s) return;
        this.classId = s.classId || this.classId;
        this.x = s.x ?? 0.5;
        this.y = s.y ?? 0.5;
        this.spawnX = s.spawnX ?? 0.5;
        this.spawnY = s.spawnY ?? 0.5;
        this.bedPos = s.bedPos ? { ...s.bedPos } : null;
        this.health = s.health ?? this.maxHealth;
        this.maxHealth = s.maxHealth ?? this.maxHealth;
        this.mana = s.mana ?? this.maxMana;
        this.maxMana = s.maxMana ?? this.maxMana;
        this.hunger = s.hunger ?? 100;
        this.xp = s.xp ?? 0;
        this.level = s.level ?? 1;
        this.xpToNext = s.xpToNext ?? 60;
        this.inventory = s.inventory ? { ...s.inventory } : {};
        this.hotbar = Array.isArray(s.hotbar) ? s.hotbar.slice(0, 9) : new Array(9).fill(null);
        while (this.hotbar.length < 9) this.hotbar.push(null);
        this.selectedSlot = s.selectedSlot ?? 0;
        this.equippedArmor = s.equippedArmor ?? null;
        this.mode = s.mode || 'survival';
        this.accessories = Array.isArray(s.accessories) ? s.accessories.slice(0, 4) : [null, null, null, null];
        while (this.accessories.length < 4) this.accessories.push(null);
        this.charms = Array.isArray(s.charms) ? s.charms.slice(0, 3) : [null, null, null];
        while (this.charms.length < 3) this.charms.push(null);
        this.modifiers = s.modifiers ? { ...s.modifiers } : {};
        this.enchantments = s.enchantments ? { ...s.enchantments } : {};
        this.essence = s.essence ?? 0;
        this.mounted = !!s.mounted;
        this.hasWolf = !!s.hasWolf;
        this.dead = false;
    }

    getMeleeBonus() {
        return this.classId === 'knight' ? 1.2 : 1.0;
    }

    getCritChance() {
        let c = this.classId === 'rogue' ? 0.30 : 0.15;
        const sel = this.getSelectedItemId();
        if (sel && this.modifiers[sel]) c += this.modifiers[sel].critBonus || 0;
        if (sel && this.enchantments[sel]) c += this.enchantments[sel].critBonus || 0;
        for (const acc of this.accessories) {
            if (acc && this.modifiers[acc]) c += this.modifiers[acc].critBonus || 0;
        }
        return c;
    }

    getDisplayName(itemId) {
        const base = this.items[itemId]?.name || itemId;
        const mod = this.modifiers[itemId]?.name;
        const ench = this.enchantments[itemId]?.name;
        return `${mod ? mod + ' ' : ''}${base}${ench ? ` [${ench}]` : ''}`;
    }
}

window.PLAYER_CLASSES = PLAYER_CLASSES;
window.Player = Player;
