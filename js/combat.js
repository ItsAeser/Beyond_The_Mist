/**
 * Combat entities: Enemies (Orcs, Skeletons, Mages), Terraria-style Bosses
 * (Orc Warlord & Skeletal Lich), Friendly NPCs, Projectiles, and Magnetic Loot Drops.
 */
class Enemy {
    constructor(typeId, def, x, y, scaleMult = null) {
        this.typeId = typeId;
        this.def = def;
        this.name = def.name;
        this.isBoss = !!def.isBoss;
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.kbx = 0;
        this.kby = 0;
        const hpM = (scaleMult && scaleMult.hpMult) || 1.0;
        const dmgM = (scaleMult && scaleMult.dmgMult) || 1.0;
        const xpM = (scaleMult && scaleMult.xpMult) || 1.0;
        this.maxHp = Math.round(def.hp * hpM);
        this.hp = this.maxHp;
        this.damage = Math.round(def.damage * dmgM);
        this.xpReward = Math.round((def.xp || 15) * xpM);
        this.speed = def.speed;
        this.scale = def.scale || 1.0;
        this.radius = 0.34 * Math.min(1.8, this.scale);
        this.facingX = 1;
        this.animTime = Math.random() * 10;
        this.isMoving = false;
        this.flashTimer = 0;
        this.attackTimer = 0.8 + Math.random() * 0.8;
        this.wanderAngle = Math.random() * Math.PI * 2;
        this.wanderTimer = 1.5 + Math.random() * 2;
        this.bossPhaseTimer = 3.2;
        this.fuseTimer = 0;
        this.tpTimer = 3.5;
        this.dead = false;
        this.alpha = 1.0;
        this.despawnDelay = 2.5 + Math.random() * 6.5; // Staggered natural daylight fade!
    }

    takeDamage(amount, dirX = 0, dirY = 0, kb = 4.0) {
        this.hp -= amount;
        this.flashTimer = 0.16;
        const resist = this.isBoss ? 0.18 : 1.0;
        this.kbx += dirX * kb * resist;
        this.kby += dirY * kb * resist;
        if (this.hp <= 0) {
            this.hp = 0;
            this.dead = true;
        }
        return amount;
    }

    update(dt, player, world, spawnProjectile, onHitPlayer, onSpawnMinion) {
        this.animTime += dt;
        if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);
        if (this.attackTimer > 0) this.attackTimer -= dt;

        // Knockback decay
        const knx = this.x + this.kbx * dt;
        const kny = this.y + this.kby * dt;
        if (!world.isSolid(knx, this.y)) this.x = knx;
        if (!world.isSolid(this.x, kny)) this.y = kny;
        this.kbx *= Math.pow(0.02, dt);
        this.kby *= Math.pow(0.02, dt);

        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const aggroRange = this.isBoss ? 26 : 10.5;

        let mx = 0;
        let my = 0;
        if (!player.dead && dist < aggroRange) {
            const nx = dx / dist;
            const ny = dy / dist;
            if (Math.abs(nx) > 0.05) this.facingX = nx > 0 ? 1 : -1;

            if (this.def.ai === 'ranged' || this.def.ai === 'boss_lich') {
                if (dist > 6.5) { mx = nx; my = ny; }
                else if (dist < 3.6) { mx = -nx * 0.7; my = -ny * 0.7; }

                if (this.attackTimer <= 0 && dist < 13) {
                    this.attackTimer = this.def.attackCooldown || 2.0;
                    if (this.isBoss) {
                        // Spread volley!
                        const count = this.hp < this.maxHp * 0.5 ? 7 : 5;
                        const spread = 0.24;
                        const baseA = Math.atan2(dy, dx);
                        for (let i = 0; i < count; i++) {
                            const a = baseA + (i - (count - 1) / 2) * spread;
                            spawnProjectile(this.x, this.y, Math.cos(a) * 6.8, Math.sin(a) * 6.8, this.damage, false, this.def.projectileColor || '#a855f7', 0.3);
                        }
                    } else {
                        spawnProjectile(this.x, this.y, nx * 6.2, ny * 6.2, this.damage, false, this.def.projectileColor || '#f97316', 0.24);
                    }
                }
            } else {
                // Melee & Warlord boss chase
                if (dist > 0.7 * this.scale) { mx = nx; my = ny; }
                if (this.isBoss && this.attackTimer <= 0 && dist < 12) {
                    this.attackTimer = this.def.attackCooldown || 2.2;
                    const ring = this.hp < this.maxHp * 0.5 ? 10 : 6;
                    for (let i = 0; i < ring; i++) {
                        const a = (Math.PI * 2 * i) / ring + this.animTime;
                        spawnProjectile(this.x, this.y, Math.cos(a) * 5.8, Math.sin(a) * 5.8, Math.round(this.damage * 0.75), false, this.def.projectileColor || '#ef4444', 0.28);
                    }
                }
                // Creeper-style fuse explosion!
                if (this.def.ai === 'explosive' && dist < 1.85) {
                    this.fuseTimer += dt;
                    this.flashTimer = 0.08;
                    if (this.fuseTimer >= 0.95) {
                        this.dead = true;
                        this.hp = 0;
                        if (dist < 2.9) onHitPlayer(this.damage * 1.4, nx, ny);
                        return;
                    }
                } else {
                    this.fuseTimer = Math.max(0, this.fuseTimer - dt);
                }
                // Enderman-style blink teleport!
                if (this.def.ai === 'teleport') {
                    this.tpTimer -= dt;
                    if (this.tpTimer <= 0 && dist > 2.2 && dist < 12) {
                        this.tpTimer = 3.8 + Math.random() * 2;
                        const a = Math.random() * Math.PI * 2;
                        const tx = player.x + Math.cos(a) * 2.4;
                        const ty = player.y + Math.sin(a) * 2.4;
                        if (!world.isSolid(tx, ty)) {
                            this.x = tx;
                            this.y = ty;
                        }
                    }
                }
            }

            // #6 Multi-Phase Boss AI: enrages below 50% HP (faster speed, radial burst, minion summons!)
            if (this.isBoss && onSpawnMinion) {
                const phase2 = this.hp < this.maxHp * 0.5;
                if (phase2 && !this.enraged) {
                    this.enraged = true;
                    this.speed *= 1.28;
                    if (window.sfx) window.sfx.bossRoar();
                }
                this.bossPhaseTimer -= dt;
                if (this.bossPhaseTimer <= 0) {
                    this.bossPhaseTimer = phase2 ? 6.2 : 9.5;
                    const minion = this.typeId === 'orc_warlord' ? 'orc_rogue' : (this.typeId === 'wall_of_flesh' ? 'creeper_imp' : 'skeleton');
                    const a = Math.random() * Math.PI * 2;
                    onSpawnMinion(minion, this.x + Math.cos(a) * 2.5, this.y + Math.sin(a) * 2.5);
                    if (phase2 && spawnProjectile) {
                        for (let i = 0; i < 6; i++) {
                            const pa = (Math.PI * 2 * i) / 6;
                            spawnProjectile(this.x, this.y, Math.cos(pa) * 5.2, Math.sin(pa) * 5.2, Math.round(this.damage * 0.7), false, '#f43f5e', 0.28);
                        }
                    }
                }
            }

            // Contact damage
            if (dist < player.radius + this.radius + 0.1) {
                onHitPlayer(this.damage, nx, ny);
            }
        } else {
            // Patrol wander
            this.wanderTimer -= dt;
            if (this.wanderTimer <= 0) {
                this.wanderTimer = 1.6 + Math.random() * 2.6;
                if (Math.random() < 0.45) {
                    this.wanderAngle = null;
                } else {
                    this.wanderAngle = Math.random() * Math.PI * 2;
                }
            }
            if (this.wanderAngle !== null) {
                mx = Math.cos(this.wanderAngle) * 0.45;
                my = Math.sin(this.wanderAngle) * 0.45;
                if (Math.abs(mx) > 0.05) this.facingX = mx > 0 ? 1 : -1;
            }
        }

        this.isMoving = Math.abs(mx) > 0.05 || Math.abs(my) > 0.05;
        if (this.isMoving) {
            const tx = this.x + mx * this.speed * dt;
            const ty = this.y + my * this.speed * dt;
            if (!world.isSolid(tx, this.y)) this.x = tx;
            if (!world.isSolid(this.x, ty)) this.y = ty;
        }
    }

    render(ctx, sx, sy, tileSize, assetMgr) {
        const animId = this.isMoving ? this.def.runAnim : this.def.idleAnim;
        const anim = assetMgr.config && assetMgr.config.animations[animId];

        // Shadow
        ctx.save();
        ctx.fillStyle = this.isBoss ? 'rgba(220,38,38,0.35)' : 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + tileSize * 0.22 * this.scale, tileSize * 0.34 * this.scale, tileSize * 0.14 * this.scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const drawSize = (anim && anim.frameW === 64 ? tileSize * 2.0 : tileSize * 1.05) * this.scale;
        const dx = Math.round(sx - drawSize / 2);
        const dy = Math.round(sy - drawSize * (anim && anim.frameW === 64 ? 0.62 : 0.76));

        // #1 Use unique custom Boss pixel-art sprites when available!
        const customBoss = this.isBoss && window.bossSprites ? window.bossSprites.getCanvas(this.typeId) : null;
        if (customBoss) {
            const bob = Math.sin(this.animTime * (this.enraged ? 9 : 4.5)) * 3;
            ctx.save();
            ctx.globalAlpha = this.alpha ?? 1.0;
            if (this.enraged) {
                ctx.shadowColor = '#ef4444';
                ctx.shadowBlur = 16;
            }
            ctx.imageSmoothingEnabled = false;
            if (this.facingX < 0) {
                ctx.translate(sx, dy + bob);
                ctx.scale(-1, 1);
                ctx.drawImage(customBoss, -drawSize / 2, 0, drawSize, drawSize);
            } else {
                ctx.drawImage(customBoss, dx, dy + bob, drawSize, drawSize);
            }
            if (this.flashTimer > 0) {
                ctx.globalCompositeOperation = 'source-atop';
                ctx.fillStyle = 'rgba(255,255,255,0.75)';
                ctx.fillRect(dx, dy + bob, drawSize, drawSize);
            }
            ctx.restore();
        } else {
            assetMgr.drawAnim(ctx, animId, this.animTime, dx, dy, drawSize, drawSize, {
                flipX: this.facingX < 0,
                flash: this.flashTimer > 0,
                alpha: this.alpha ?? 1.0
            });
        }

        // Health bar for damaged regular mobs
        if (!this.isBoss && this.hp < this.maxHp) {
            const bw = tileSize * 0.9;
            const bh = 4;
            const bx = sx - bw / 2;
            const by = sy - tileSize * 0.85 * this.scale;
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(bx, by, bw * Math.max(0, this.hp / this.maxHp), bh);
        }
    }
}

class FriendlyNPC {
    constructor(x, y, role = 'citizen', name = 'Guide') {
        this.x = x;
        this.y = y;
        this.homeX = x;
        this.homeY = y;
        this.role = role;
        this.name = name;
        this.animTime = Math.random() * 5;
        this.facingX = 1;
        this.wanderTimer = 2 + Math.random() * 3;
        this.targetX = x;
        this.targetY = y;
        this.isMoving = false;
        this.job = 'idle'; // 'idle' | 'smelt' | 'cook' | 'farm' | 'companion'
        this.jobTimer = 25;
        this.atkTimer = 0.8;
    }

    update(dt, world, player = null, enemies = null, onHitEnemy = null, onJobOutput = null) {
        this.animTime += dt;
        if (this.atkTimer > 0) this.atkTimer -= dt;

        // Assigned villager jobs produce resources or fight beside you!
        if (this.job === 'companion' && player) {
            let target = null;
            let best = 9.0;
            if (enemies) {
                for (const e of enemies) {
                    if (e.dead) continue;
                    const d = Math.hypot(e.x - this.x, e.y - this.y);
                    if (d < best) { best = d; target = e; }
                }
            }
            const gx = target ? target.x : player.x - 1.3;
            const gy = target ? target.y : player.y + 0.6;
            const dx = gx - this.x;
            const dy = gy - this.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 1.1) {
                const sp = 3.8;
                this.x += (dx / dist) * sp * dt;
                this.y += (dy / dist) * sp * dt;
                this.facingX = dx >= 0 ? 1 : -1;
                this.isMoving = true;
            } else {
                this.isMoving = false;
            }
            if (target && dist < 1.8 && this.atkTimer <= 0 && onHitEnemy) {
                this.atkTimer = 0.9;
                onHitEnemy(target, 16, dx, dy, 3.0);
            }
            return;
        }

        if (this.job !== 'idle' && onJobOutput) {
            this.jobTimer -= dt;
            if (this.jobTimer <= 0) {
                if (this.job === 'smelt') { this.jobTimer = 38; onJobOutput(this, Math.random() < 0.5 ? 'iron_bar' : 'copper_bar', 1); }
                else if (this.job === 'cook') { this.jobTimer = 32; onJobOutput(this, Math.random() < 0.5 ? 'cooked_meat' : 'cooked_fish', 1); }
                else if (this.job === 'farm') { this.jobTimer = 28; onJobOutput(this, Math.random() < 0.6 ? 'carrot' : 'fiber', 2); }
            }
        }

        // Smart Job Seeking: walk toward nearest matching station/crop plot and work!
        const jobStationMap = {
            smelt: ['furnace', 'metal_smelter', 'anvil'],
            cook:  ['grill', 'oven', 'bonfire'],
            farm:  ['crop_carrot', 'compost_bin', 'grain_mill']
        };
        if (this.job !== 'idle' && jobStationMap[this.job] && this.wanderTimer <= 0) {
            const targets = jobStationMap[this.job];
            let found = null;
            let bestD = 999;
            const cx = Math.floor(this.homeX);
            const cy = Math.floor(this.homeY);
            for (let dy = -9; dy <= 9; dy++) {
                for (let dx = -9; dx <= 9; dx++) {
                    const t = world.getTile(cx + dx, cy + dy);
                    if (t && t.obj && targets.includes(t.obj)) {
                        const d = Math.hypot(dx, dy);
                        if (d < bestD) { bestD = d; found = { x: cx + dx + 0.5, y: cy + dy + 1.05 }; }
                    }
                }
            }
            if (found) {
                this.targetX = found.x;
                this.targetY = found.y;
                this.wanderTimer = 4.0 + Math.random() * 2.0;
            }
        }

        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
            this.wanderTimer = 2.5 + Math.random() * 3.5;
            this.targetX = this.homeX + (Math.random() - 0.5) * 3.5;
            this.targetY = this.homeY + (Math.random() - 0.5) * 3.5;
        }
        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.18) {
            const sp = this.job !== 'idle' ? 1.65 : 1.15;
            const nx = this.x + (dx / dist) * sp * dt;
            const ny = this.y + (dy / dist) * sp * dt;
            if (!world.isSolid(nx, this.y)) this.x = nx;
            if (!world.isSolid(this.x, ny)) this.y = ny;
            this.facingX = dx >= 0 ? 1 : -1;
            this.isMoving = true;
        } else {
            this.isMoving = false;
        }
    }

    render(ctx, sx, sy, tileSize, assetMgr, showPrompt = false) {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + tileSize * 0.24, tileSize * 0.3, tileSize * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const animId = this.isMoving ? 'citizen_run' : 'citizen_idle';
        const anim = assetMgr.config && assetMgr.config.animations[animId];
        const s = (anim && anim.frameW === 64) ? tileSize * 2.0 : tileSize * 1.08;
        const dy = sy - s * ((anim && anim.frameW === 64) ? 0.62 : 0.78);
        assetMgr.drawAnim(ctx, animId, this.animTime, sx - s / 2, dy, s, s, { flipX: this.facingX < 0 });

        ctx.save();
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillText(this.name, sx + 1, sy - tileSize * 0.88 + 1);
        ctx.fillStyle = '#fde047';
        ctx.fillText(this.name, sx, sy - tileSize * 0.88);
        if (this.job && this.job !== 'idle') {
            const icon = this.job === 'smelt' ? '⚒' : (this.job === 'cook' ? '🔥' : (this.job === 'farm' ? '🌾' : '⚔'));
            const bob = Math.sin(this.animTime * 4) * 2;
            ctx.fillStyle = 'rgba(15,23,42,0.75)';
            ctx.fillRect(sx - 9, sy - tileSize * 1.48 + bob, 18, 15);
            ctx.fillStyle = '#f8fafc';
            ctx.fillText(icon, sx, sy - tileSize * 1.24 + bob);
        }
        if (showPrompt) {
            ctx.fillStyle = '#22c55e';
            ctx.fillText('[E] Talk / Trade', sx, sy - tileSize * 1.12);
        }
        ctx.restore();
    }
}

class Projectile {
    constructor(x, y, vx, vy, damage, friendly, color = '#fbbf24', radius = 0.2, sprite = null) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.damage = damage;
        this.friendly = friendly;
        this.color = color;
        this.radius = radius;
        this.sprite = sprite;
        this.life = 2.0;
        this.dead = false;
    }

    update(dt, world) {
        this.life -= dt;
        if (this.life <= 0) { this.dead = true; return; }
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        // Stop on solid walls (not water!)
        const tile = world.getTile(this.x, this.y);
        if (tile && tile.obj) {
            const def = window.OBJECT_DEFS[tile.obj];
            if (def && def.solid && (def.kind === 'wall' || def.kind === 'rock' || def.kind === 'door')) {
                this.dead = true;
            }
        }
    }

    render(ctx, sx, sy, tileSize, assetMgr) {
        if (this.sprite) {
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(Math.atan2(this.vy, this.vx));
            assetMgr.drawSpriteFitted(ctx, this.sprite, -10, -10, 20, 20);
            ctx.restore();
            return;
        }
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(4, this.radius * tileSize * 0.7), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(2, this.radius * tileSize * 0.3), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class LootDrop {
    constructor(itemId, count, x, y) {
        this.itemId = itemId;
        this.count = count;
        this.x = x;
        this.y = y;
        const a = Math.random() * Math.PI * 2;
        const sp = 1.2 + Math.random() * 1.4;
        this.vx = Math.cos(a) * sp;
        this.vy = Math.sin(a) * sp;
        this.z = 0.25;
        this.vz = 2.6;
        this.age = 0;
        this.dead = false;
    }

    update(dt, player) {
        this.age += dt;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vx *= Math.pow(0.06, dt);
        this.vy *= Math.pow(0.06, dt);

        if (this.z > 0 || this.vz > 0) {
            this.vz -= 9.5 * dt;
            this.z += this.vz * dt;
            if (this.z <= 0) { this.z = 0; this.vz = 0; }
        }

        // Magnetize toward player
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.hypot(dx, dy);
        if (this.age > 0.25 && dist < 2.9 && !player.dead) {
            const pull = 7.5 * dt;
            this.x += (dx / (dist || 1)) * pull;
            this.y += (dy / (dist || 1)) * pull;
        }
        return dist < 0.65 && this.age > 0.18 && !player.dead;
    }

    render(ctx, sx, sy, tileSize, assetMgr, itemsData) {
        const def = itemsData[this.itemId];
        const bob = Math.sin(this.age * 5) * 2.5;
        const oy = sy - this.z * tileSize * 0.55 + bob;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 5, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (def && def.sprite) {
            assetMgr.drawSpriteFitted(ctx, def.sprite, sx - 11, oy - 11, 22, 22, def.tint ? { tint: def.tint } : null);
        }
    }
}

class Minion {
    constructor(type, x, y, damage = 18) {
        this.type = type; // 'imp' | 'sprite'
        this.x = x;
        this.y = y;
        this.damage = damage;
        this.attackTimer = 0.4;
        this.angle = Math.random() * Math.PI * 2;
        this.animTime = 0;
    }

    update(dt, player, enemies, onHitEnemy, spawnProjectile) {
        this.animTime += dt;
        this.angle += dt * 2.6;
        if (this.attackTimer > 0) this.attackTimer -= dt;

        // Find nearest live enemy
        let target = null;
        let best = 10.5;
        for (const e of enemies) {
            if (e.dead) continue;
            const d = Math.hypot(e.x - player.x, e.y - player.y);
            if (d < best) { best = d; target = e; }
        }

        const goalX = target ? target.x + Math.cos(this.angle) * 1.1 : player.x + Math.cos(this.angle) * 1.35;
        const goalY = target ? target.y + Math.sin(this.angle) * 1.1 : player.y + Math.sin(this.angle) * 1.35;
        this.x += (goalX - this.x) * Math.min(1, dt * 5.5);
        this.y += (goalY - this.y) * Math.min(1, dt * 5.5);

        if (target && this.attackTimer <= 0) {
            const dx = target.x - this.x;
            const dy = target.y - this.y;
            const d = Math.hypot(dx, dy) || 1;
            this.attackTimer = this.type === 'sprite' ? 0.55 : 0.85;
            if (this.type === 'sprite') {
                spawnProjectile(this.x, this.y, (dx / d) * 9.5, (dy / d) * 9.5, this.damage, true, '#facc15', 0.2);
            } else if (d < 2.2) {
                onHitEnemy(target, this.damage, dx, dy, 2.5);
            }
        }
    }

    render(ctx, sx, sy, tileSize, assetMgr) {
        const col = this.type === 'sprite' ? '#fde047' : '#c084fc';
        const bob = Math.sin(this.animTime * 6) * 4;
        ctx.save();
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(sx, sy - tileSize * 0.45 + bob, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(sx, sy - tileSize * 0.45 + bob, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

window.Enemy = Enemy;
window.FriendlyNPC = FriendlyNPC;
window.Projectile = Projectile;
window.LootDrop = LootDrop;
window.Minion = Minion;
