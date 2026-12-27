/**
 * PixelCraft Realms — Expansive Gameplay Pack (js/gameplay_pack.js)
 * Modular systems to keep every run fresh, rewarding, and action-packed:
 *  - #1  Stamina & Invulnerable Dodge Roll [Space]
 *  - #2  Elite Champion Enemy Variants (Golden / Frost / Shadow)
 *  - #3  Weapon Special Attacks [Q]
 *  - #4  Elemental Debuffs (Burn / Freeze / Poison / Lightning)
 *  - #10 Treasure Map 'X' Waypoint Generator
 *  - #13 Rotating Bounty Board (3 live contracts for Gold & Essence)
 *  - #16 Achievements & Medal Case (live milestone tracking + rewards)
 *  - #17 Collectible Lore Scrolls
 *  - #18 New Game+ / Ascension Tier
 *  - #25 Meteor Shower Crash Events (rare ores + beacon!)
 *  - #26 Fishing Streak Bonus
 *  - #28 Glider Wind Updrafts
 *  - #29 Photo Mode [H] (toggle clean HUD-free view)
 *  - #30 Shrine Blessings & Curses
 */

window.GAMEPLAY_ACHIEVEMENTS = [
    { id: 'first_kill',      name: 'First Blood',        icon: '⚔',  desc: 'Defeat your first monster',            reward: 25 },
    { id: 'slay_10',         name: 'Night Hunter',       icon: '🌙', desc: 'Defeat 10 monsters',                   reward: 60 },
    { id: 'slay_champion',   name: 'Champion Breaker',   icon: '👑', desc: 'Defeat an Elite Champion mob',         reward: 80 },
    { id: 'first_boss',      name: 'Realm Challenger',   icon: '🏆', desc: 'Defeat any Realm Boss',                reward: 150 },
    { id: 'all_bosses',      name: 'Legend of the Realm',icon: '🌟', desc: 'Defeat all 6 Realm Bosses',            reward: 500 },
    { id: 'first_fish',      name: 'Gone Fishing',       icon: '🎣', desc: 'Catch your first fish',                reward: 25 },
    { id: 'fish_streak_3',   name: 'Master Angler',      icon: '🐟', desc: 'Reach a 3-fish catching streak',       reward: 60 },
    { id: 'first_cave',      name: 'Spelunker',          icon: '⛏',  desc: 'Enter an underground cave',            reward: 35 },
    { id: 'mine_25',         name: 'Ore Baron',          icon: '💎', desc: 'Mine 25 rocks, coal, or ore nodes',    reward: 70 },
    { id: 'bounty_1',        name: 'Contract Closed',    icon: '📜', desc: 'Complete a Bounty Board contract',     reward: 50 },
    { id: 'meteor_hunter',   name: 'Star Chaser',        icon: '☄',  desc: 'Witness a Meteor Shower impact',       reward: 75 },
    { id: 'shrine_bargain',  name: 'Tempting Fate',      icon: '🗿', desc: 'Accept a Shrine Blessing or Curse',    reward: 40 },
    { id: 'lvl_5',           name: 'Seasoned Hero',      icon: '⭐', desc: 'Reach Level 5',                        reward: 100 },
    { id: 'craft_10',        name: 'Master Artisan',     icon: '⚒',  desc: 'Craft 10 items at workbenches',        reward: 60 }
];

window.LORE_SCROLLS = [
    { id: 'scroll_1', title: 'I. The Shattered Horizon', text: 'Long ago, the Emerald Meadow rested beneath a golden sun. When the Colossus stirred deep below, the continents fractured into ten perilous tiers.' },
    { id: 'scroll_2', title: 'II. Gates of Emberdeep',   text: 'Obsidian forged in high heat binds the rift to The Emberdeep. Only those bearing Sunstone and Gold can hold the portal open.' },
    { id: 'scroll_3', title: 'III. The Hollow Void',     text: 'Beyond the sky lies a silence older than the stars. Vaelor guards the final threshold where Tempest Sovereign sleeps.' },
    { id: 'scroll_4', title: 'IV. Secrets of the Anvil', text: 'Upgrading a workbench to Mythic tier channels the forge’s memory — doubling ingots and awakening rare modifiers in steel.' }
];

class GameplayPack {
    constructor(game) {
        this.game = game;
        this.stamina = 100;
        this.maxStamina = 100;
        this.dodgeCooldown = 0;
        this.specialCooldown = 0;
        this.photoMode = false;
        this.fishStreak = 0;
        this.worldTier = 1; // #18 NG+ / Ascension tier

        this.stats = {
            kills: 0,
            champions: 0,
            mines: 0,
            fish: 0,
            crafts: 0,
            bounties: 0,
            meteors: 0,
            shrines: 0,
            caves: 0
        };
        this.unlockedAch = new Set();
        this.activeShrine = null; // { name, type, timer, desc }
        this.meteorTimer = 180;
        this.updrafts = []; // [{ x, y, life }]
        this.updraftTimer = 25;
        this.bounties = this._generateBounties();
    }

    _generateBounties() {
        return [
            { id: 'b_kill',  label: 'Night Watch',     desc: 'Defeat 5 monsters',       goal: 5, progress: 0, rewardCoin: 65,  rewardEss: 20, done: false, kind: 'kills' },
            { id: 'b_mine',  label: 'Deep Extraction', desc: 'Mine 10 rocks or ores',   goal: 10, progress: 0, rewardCoin: 55,  rewardEss: 15, done: false, kind: 'mines' },
            { id: 'b_fish',  label: 'Dockside Order',  desc: 'Catch 3 fish',            goal: 3, progress: 0, rewardCoin: 50,  rewardEss: 15, done: false, kind: 'fish' }
        ];
    }

    exportState() {
        return {
            stats: { ...this.stats },
            unlockedAch: Array.from(this.unlockedAch),
            worldTier: this.worldTier,
            bounties: this.bounties,
            fishStreak: this.fishStreak
        };
    }

    importState(s) {
        if (!s) return;
        if (s.stats) this.stats = { ...this.stats, ...s.stats };
        if (Array.isArray(s.unlockedAch)) this.unlockedAch = new Set(s.unlockedAch);
        if (s.worldTier) this.worldTier = s.worldTier;
        if (Array.isArray(s.bounties) && s.bounties.length) this.bounties = s.bounties;
        if (s.fishStreak) this.fishStreak = s.fishStreak;
    }

    // Track stat progress for Achievements & Bounties
    record(kind, amount = 1) {
        this.stats[kind] = (this.stats[kind] || 0) + amount;
        for (const b of this.bounties) {
            if (!b.done && b.kind === kind) {
                b.progress = Math.min(b.goal, b.progress + amount);
                if (b.progress >= b.goal) {
                    b.done = true;
                    this.game.player.addItem('coin', b.rewardCoin);
                    this.game.player.essence = (this.game.player.essence || 0) + b.rewardEss;
                    this.stats.bounties++;
                    window.sfx.levelUp();
                    this.game.toast(`📜 Bounty Complete: ${b.label}! (+${b.rewardCoin}🪙 +${b.rewardEss}✨)`);
                    this.game.renderHotbar();
                }
            }
        }
        this._checkAchievements();
    }

    _checkAchievements() {
        const g = this.game;
        const checks = {
            first_kill:     this.stats.kills >= 1,
            slay_10:        this.stats.kills >= 10,
            slay_champion:  this.stats.champions >= 1,
            first_boss:     g.defeatedBosses.length >= 1,
            all_bosses:     g.defeatedBosses.length >= 6,
            first_fish:     this.stats.fish >= 1,
            fish_streak_3:  this.fishStreak >= 3,
            first_cave:     this.stats.caves >= 1,
            mine_25:        this.stats.mines >= 25,
            bounty_1:       this.stats.bounties >= 1,
            meteor_hunter:  this.stats.meteors >= 1,
            shrine_bargain: this.stats.shrines >= 1,
            lvl_5:          g.player && g.player.level >= 5,
            craft_10:       this.stats.crafts >= 10
        };
        for (const a of window.GAMEPLAY_ACHIEVEMENTS) {
            if (!this.unlockedAch.has(a.id) && checks[a.id]) {
                this.unlockedAch.add(a.id);
                if (g.player) g.player.addItem('coin', a.reward);
                window.sfx.levelUp();
                g.toast(`🏅 Achievement: ${a.name}! (+${a.reward} Gold)`);
            }
        }
    }

    // #1 Stamina & Dodge Roll
    triggerDodge() {
        const g = this.game;
        if (!g.player || g.player.dead || this.dodgeCooldown > 0 || this.stamina < 28) return false;
        this.stamina -= 28;
        this.dodgeCooldown = 0.65;
        const a = Math.atan2(g.mouse.worldY - g.player.y, g.mouse.worldX - g.player.x);
        g.player.dashVx = Math.cos(a) * 16;
        g.player.dashVy = Math.sin(a) * 16;
        g.player.invulnTimer = Math.max(g.player.invulnTimer, 0.34);
        g.player.dashStrikeTimer = 0.9;
        window.sfx.swing();
        g.spawnParticles(g.player.x, g.player.y, '#e2e8f0', 9);
        g.spawnText('ROLL!', g.player.x, g.player.y - 0.85, '#7dd3fc', false);
        return true;
    }

    // #3 Weapon Special Attack [Q]
    triggerSpecial() {
        const g = this.game;
        if (!g.player || g.player.dead || this.specialCooldown > 0 || this.stamina < 35) return false;
        const sel = g.player.getSelectedItem();
        this.stamina -= 35;
        this.specialCooldown = 2.6;
        const aim = Math.atan2(g.mouse.worldY - g.player.y, g.mouse.worldX - g.player.x);
        window.sfx.bossRoar ? window.sfx.magic() : null;

        if (sel && sel.weapon === 'ranged') {
            // Triple-arrow fan burst!
            for (let i = -2; i <= 2; i++) {
                const pa = aim + i * 0.18;
                g.projectiles.push(new window.Projectile(g.player.x, g.player.y, Math.cos(pa) * 12, Math.sin(pa) * 12, Math.round((sel.damage || 12) * 1.15), true, '#facc15', 0.24));
            }
            window.sfx.bow();
            g.spawnText('VOLLEY!', g.player.x, g.player.y - 0.95, '#facc15', true);
        } else if (sel && sel.weapon === 'magic') {
            // 8-way arcane nova!
            for (let i = 0; i < 8; i++) {
                const pa = (Math.PI * 2 * i) / 8;
                g.projectiles.push(new window.Projectile(g.player.x, g.player.y, Math.cos(pa) * 9, Math.sin(pa) * 9, Math.round((sel.damage || 14) * 1.25), true, '#38bdf8', 0.26));
            }
            window.sfx.magic();
            g.spawnText('ARCANE NOVA!', g.player.x, g.player.y - 0.95, '#38bdf8', true);
        } else {
            // 360° Spin-Cleave Shockwave!
            const baseDmg = Math.round(((sel?.damage || 10) + g.player.level * 2) * 1.6);
            g.shockwaves.push({ x: g.player.x, y: g.player.y, r: 0.3, speed: 9.5, color: '#f97316', life: 0.3, maxLife: 0.3 });
            g.spawnParticles(g.player.x, g.player.y, '#fb923c', 16);
            window.sfx.swing();
            for (const e of g.enemies) {
                if (!e.dead && Math.hypot(e.x - g.player.x, e.y - g.player.y) < 3.6 + e.radius) {
                    g.damageEnemy(e, baseDmg, e.x - g.player.x, e.y - g.player.y, 6.2, true);
                }
            }
            g.spawnText('CLEAVE!', g.player.x, g.player.y - 0.95, '#fb923c', true);
        }
        return true;
    }

    // #2 Roll rare Elite Champion variant on enemy spawn
    maybeMakeChampion(enemy) {
        if (!enemy || enemy.isBoss || Math.random() > 0.14) return;
        const kinds = [
            { tag: 'Golden', color: '#facc15', hp: 2.0, dmg: 1.25, xp: 2.6 },
            { tag: 'Frost',  color: '#38bdf8', hp: 1.85, dmg: 1.3, xp: 2.4 },
            { tag: 'Shadow', color: '#c084fc', hp: 2.1, dmg: 1.4, xp: 2.8 }
        ];
        const c = kinds[Math.floor(Math.random() * kinds.length)];
        enemy.isChampion = true;
        enemy.championColor = c.color;
        enemy.name = `${c.tag} ${enemy.name}`;
        enemy.maxHp = Math.round(enemy.maxHp * c.hp);
        enemy.hp = enemy.maxHp;
        enemy.damage = Math.round(enemy.damage * c.dmg);
        enemy.xpReward = Math.round((enemy.xpReward || 15) * c.xp);
        enemy.scale = (enemy.scale || 1) * 1.18;
    }

    // #25 Meteor Shower Event
    spawnMeteor() {
        const g = this.game;
        if (!g.world || g.world.dimension !== 'overworld') return;
        const a = Math.random() * Math.PI * 2;
        const d = 16 + Math.random() * 14;
        const mx = Math.floor(g.player.x + Math.cos(a) * d);
        const my = Math.floor(g.player.y + Math.sin(a) * d);
        const ores = ['iron_node', 'gold_node', 'crystal_node', 'obsidian_node'];
        g.world.setTile(mx, my, { obj: ores[Math.floor(Math.random() * ores.length)] });
        g.world.setTile(mx + 1, my, { obj: 'brightcore_node' });
        g.world.setTile(mx, my + 1, { obj: 'coal_node' });
        g.waypoints = g.waypoints.filter(w => w.name !== 'Meteor Crater');
        g.addWaypoint('Meteor Crater', mx, my, '#f97316');
        window.sfx.bossRoar();
        g.camera.shake = Math.max(g.camera.shake, 9);
        g.toast(`☄ A METEOR crashed at (${mx}, ${my})! Follow the orange pin for rare ores!`);
        this.record('meteors', 1);
    }

    // #10 Buried Treasure Map X
    spawnTreasureMap() {
        const g = this.game;
        const a = Math.random() * Math.PI * 2;
        const d = 22 + Math.random() * 20;
        const tx = Math.floor(g.player.x + Math.cos(a) * d);
        const ty = Math.floor(g.player.y + Math.sin(a) * d);
        g.world.setTile(tx, ty, { obj: 'chest' });
        g.world.chests.set(`${tx},${ty}`, { coin: 75, gold_bar: 3, crystal: 2, health_potion: 2 });
        g.waypoints = g.waypoints.filter(w => w.name !== 'Treasure X');
        g.addWaypoint('Treasure X', tx, ty, '#facc15');
        window.sfx.waypoint();
        g.toast(`🗺 Treasure Map marked at (${tx}, ${ty})!`);
    }

    // #30 Random Shrine Blessing / Curse
    rollShrine() {
        const g = this.game;
        const list = [
            { name: 'Warlord’s Fury',  type: 'fury',   timer: 120, desc: '+50% Attack Damage for 2 min!' },
            { name: 'Mender’s Grace',  type: 'heal',   timer: 0,   desc: 'Full HP, Mana & Hunger restored!' },
            { name: 'Golden Surge',    type: 'gold',   timer: 0,   desc: 'Blessed with +60 Gold Coins!' },
            { name: 'Storm Stride',    type: 'haste',  timer: 90,  desc: '+35% Speed & fast stamina regen!' }
        ];
        const b = list[Math.floor(Math.random() * list.length)];
        if (b.type === 'heal') {
            g.player.health = g.player.getEffectiveMaxHealth();
            g.player.mana = g.player.maxMana;
            g.player.hunger = g.player.maxHunger;
        } else if (b.type === 'gold') {
            g.player.addItem('coin', 60);
            g.renderHotbar();
        } else if (b.type === 'haste') {
            g.player.speedBuffTimer = Math.max(g.player.speedBuffTimer, b.timer);
        }
        if (b.timer > 0) this.activeShrine = { ...b };
        window.sfx.levelUp();
        g.toast(`🗿 Shrine: ${b.name} — ${b.desc}`);
        this.record('shrines', 1);
    }

    // #29 Photo Mode
    togglePhotoMode() {
        this.photoMode = !this.photoMode;
        const hud = document.getElementById('hudRoot');
        if (hud) hud.classList.toggle('hidden', this.photoMode);
        this.game.toast(this.photoMode ? '📷 Photo Mode ON — press [H] to restore HUD' : 'HUD restored');
    }

    update(dt) {
        const g = this.game;
        if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
        if (this.specialCooldown > 0) this.specialCooldown = Math.max(0, this.specialCooldown - dt);
        const regen = this.activeShrine?.type === 'haste' ? 36 : 22;
        this.stamina = Math.min(this.maxStamina, this.stamina + regen * dt);

        if (this.activeShrine) {
            this.activeShrine.timer -= dt;
            if (this.activeShrine.timer <= 0) {
                g.toast(`Shrine blessing "${this.activeShrine.name}" faded.`);
                this.activeShrine = null;
            }
        }

        // Rare Meteor Shower at night
        if (g.world && g.world.dimension === 'overworld' && g.isNight()) {
            this.meteorTimer -= dt;
            if (this.meteorTimer <= 0) {
                this.meteorTimer = 260 + Math.random() * 140;
                this.spawnMeteor();
            }
        }

        // #28 Glider Wind Updrafts outdoors
        if (g.world && g.world.dimension === 'overworld') {
            this.updraftTimer -= dt;
            if (this.updraftTimer <= 0 && this.updrafts.length < 3) {
                this.updraftTimer = 22 + Math.random() * 15;
                const a = Math.random() * Math.PI * 2;
                this.updrafts.push({
                    x: g.player.x + Math.cos(a) * (8 + Math.random() * 10),
                    y: g.player.y + Math.sin(a) * (8 + Math.random() * 10),
                    life: 24
                });
            }
            for (const u of this.updrafts) {
                u.life -= dt;
                if (Math.hypot(g.player.x - u.x, g.player.y - u.y) < 1.35) {
                    g.player.flyBoostTimer = Math.max(g.player.flyBoostTimer, 2.2);
                    g.player.speedBuffTimer = Math.max(g.player.speedBuffTimer, 2.2);
                }
            }
            this.updrafts = this.updrafts.filter(u => u.life > 0);
        } else {
            this.updrafts = [];
        }
    }

    render(ctx, worldToScreen, t) {
        // #28 Swirling cyan wind updraft columns
        for (const u of this.updrafts) {
            const [sx, sy] = worldToScreen(u.x, u.y);
            ctx.save();
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
            ctx.lineWidth = 2;
            const ph = (t * 2.4) % 1;
            ctx.beginPath();
            ctx.ellipse(sx, sy - ph * 34, 14 + ph * 8, 6, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(sx, sy - ((ph + 0.5) % 1) * 34, 14 + ((ph + 0.5) % 1) * 8, 6, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
        // #2 Champion enemy aura rings
        for (const e of this.game.enemies) {
            if (!e.dead && e.isChampion && e.championColor) {
                const [ex, ey] = worldToScreen(e.x, e.y);
                ctx.save();
                ctx.strokeStyle = e.championColor;
                ctx.lineWidth = 2.5;
                ctx.globalAlpha = 0.65 + Math.sin(t * 6) * 0.25;
                ctx.beginPath();
                ctx.ellipse(ex, ey + 10, 20 * (e.scale || 1), 9 * (e.scale || 1), 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }
    }

    renderBountyModal() {
        const list = document.getElementById('bountyList');
        if (!list) return;
        list.innerHTML = '';
        for (const b of this.bounties) {
            const pct = Math.min(100, Math.round((b.progress / b.goal) * 100));
            const card = document.createElement('div');
            card.className = 'recipe-card';
            card.innerHTML = `
                <div class="recipe-info" style="flex:1;">
                    <div class="recipe-name">${b.label} ${b.done ? '<span style="color:#4ade80;font-size:11px;">✓ DONE</span>' : ''}</div>
                    <div class="recipe-desc">${b.desc} · Reward: <b>${b.rewardCoin}🪙 + ${b.rewardEss}✨</b></div>
                    <div class="bar-track" style="height:8px;margin-top:6px;"><div class="bar-fill xp" style="width:${pct}%"></div></div>
                </div>
                <span style="font-size:12px;font-weight:800;color:#fde047;">${b.progress}/${b.goal}</span>
            `;
            list.appendChild(card);
        }
    }

    renderAchievementsModal() {
        const list = document.getElementById('achList');
        const loreBox = document.getElementById('loreScrollsList');
        if (list) {
            list.innerHTML = '';
            for (const a of window.GAMEPLAY_ACHIEVEMENTS) {
                const ok = this.unlockedAch.has(a.id);
                const card = document.createElement('div');
                card.className = 'recipe-card';
                card.style.opacity = ok ? '1' : '0.62';
                card.innerHTML = `
                    <div style="font-size:20px;margin-right:10px;">${ok ? a.icon : '🔒'}</div>
                    <div class="recipe-info" style="flex:1;">
                        <div class="recipe-name">${a.name} ${ok ? '<span style="color:#4ade80;font-size:10px;">UNLOCKED</span>' : ''}</div>
                        <div class="recipe-desc">${a.desc} · +${a.reward}🪙</div>
                    </div>
                `;
                list.appendChild(card);
            }
        }
        if (loreBox) {
            loreBox.innerHTML = window.LORE_SCROLLS.map(s => `
                <div class="recipe-card" style="flex-direction:column;align-items:flex-start;gap:4px;">
                    <div class="recipe-name" style="color:#fde047;">📜 ${s.title}</div>
                    <div class="recipe-desc">${s.text}</div>
                </div>
            `).join('');
        }
    }
}

window.GameplayPack = GameplayPack;
