/**
 * PixelCraft Realms — Main game engine combining Minecraft & Terraria mechanics
 * in a 2D top-down infinite procedural world using the Pixel Crawler asset pack.
 */
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.lightCanvas = document.createElement('canvas');
        this.lightCtx = this.lightCanvas.getContext('2d');
        this.minimapCanvas = document.getElementById('minimapCanvas');
        this.minimapCtx = this.minimapCanvas.getContext('2d');

        this.tileSize = 40;
        this.items = {};
        this.biomes = {};
        this.mobDefs = {};
        this.world = null;
        this.player = null;
        this.crafting = window.craftingSystem;

        this.enemies = [];
        this.npcs = [];
        this.projectiles = [];
        this.drops = [];
        this.particles = [];
        this.floatingTexts = [];
        this.ambientParticles = [];
        this.shockwaves = [];
        this.footstepTimer = 0;
        this.currentBiomeId = null;
        this.minimapRadius = 48;
        this.bannerTimer = 0;
        this.bannerEl = null;

        this.keys = {};
        this.mouse = { x: 0, y: 0, worldX: 0, worldY: 0, tileX: 0, tileY: 0, left: false, right: false };
        this.camera = { x: 0, y: 0, shake: 0 };

        this.running = false;
        this.paused = false;
        this.lastTime = 0;
        this.worldTime = 0.22; // 0..1 (0.25 morning, 0.5 noon, 0.78 dusk, 0.9..0.15 night)
        this.day = 1;
        this.dayLengthSec = 240; // 4-minute full day/night cycle
        this.spawnTimer = 3.0;
        this.minimapTimer = 0;
        this.hudTimer = 0;
        this.audioCtxTimer = 0;
        this.autoSaveTimer = 10;
        this.globalAnimTime = 0;

        this.mining = { key: null, tx: 0, ty: 0, progress: 0, maxHp: 1, shake: 0 };
        this.selectedClass = 'knight';
        this.selectedMode = 'survival';
        this.activeCategory = 'all';
        this.activeStationFilter = 'all';
        this.nearStationsOnly = false;
        this.craftMode = 'list'; // 'list' | 'grid'
        this.craftGrid = [[null,null,null],[null,null,null],[null,null,null]];
        this.openPanel = null; // null | 'inventory' | 'chest' | 'npc' | 'menu' | 'enchant' | 'mods' | 'blueprint' | 'station'
        this.activeStationId = null;
        this.stationLevels = {}; // stId -> 1..4 (persisted per world)
        this.wbTab = 'recipes'; // 'recipes' | 'info'
        this.wbCat = 'all';
        this.wbSelectedRecipeId = null;
        this.activeChestKey = null;
        this.activeNPC = null;
        this.craftingOpen = false;
        this.currentSlot = 'slot1';

        this.minions = [];
        this.beams = [];
        this.redstone = new window.RedstoneEngine();
        this.activeEvent = null; // null | { type, name, timer, killsNeeded }
        this.housingTimer = 6;
        this.corruptionTimer = 25;
        this.townNPCsSpawned = new Set();
        this.modsList = [];
        this.activeShader = 'fantasy';
        this.yoyoState = null;
        this.settings = this.loadSettings();

        // LEGO Fortnite systems state
        this.vehicles = [];
        this.activeVehicle = null;
        this.temperature = 0;
        this.tempDamageTimer = 0;
        this.activeBlueprint = null; // { id, x, y, stepIdx }
        this.rules = { hunger: true, temperature: true, difficulty: 'normal' };
        this.sharedWorldId = null;
        this.waypoints = []; // [{ id, name, x, y, color }]
        this.sleepAnim = null; // { timer, duration, x, y, skippedNight }
        this.weather = { type: 'clear', timer: 95 }; // 'clear' | 'rain' | 'storm'
        this.fishingState = null; // { x, y, phase: 'wait'|'bite', timer }
        this.defeatedBosses = [];
        this.caveReturnPos = null;
        this.wolfPos = { x: 0, y: 0, atkTimer: 0, facingX: 1 };
        this.trophyAuraTimer = 0;
        this.lastDeathCause = 'Slain in battle';
        this.wildlife = window.WildlifeManager ? new window.WildlifeManager() : null;
        this.hitstopTimer = 0;
        this.mastery = { points: 0, ranks: { miner: 0, lumber: 0, warrior: 0, explorer: 0, chef: 0 } };
        this.pinnedRecipeId = null;
        this.pendingPin = null;
        this.editingSignKey = null;
        this.raftActive = false;
        this.spikeTrapCd = 0;
        this._gpPrev = {};
        this.pack = window.GameplayPack ? new window.GameplayPack(this) : null;
        this.keybinds = this.loadKeybinds();
        this.rebindingAction = null;

        this.tradeOffers = [
            { id: 'health_potion', cost: 20, count: 1 },
            { id: 'mana_potion', cost: 20, count: 1 },
            { id: 'arrow', cost: 10, count: 20 },
            { id: 'carrot_seed', cost: 8, count: 4 },
            { id: 'torch', cost: 8, count: 8 },
            { id: 'copper_bar', cost: 28, count: 2 },
            { id: 'iron_bar', cost: 50, count: 2 },
            { id: 'crystal', cost: 65, count: 1 },
            { id: 'war_horn', cost: 110, count: 1 }
        ];

        this.init();
    }

    async init() {
        const loadText = document.getElementById('loadingText');
        const loadBar = document.getElementById('loadingBar');

        try {
            if (loadText) loadText.textContent = 'Loading world data & recipes...';
            const [itemsRes, biomesRes, mobsRes] = await Promise.all([
                fetch('data/items.json'),
                fetch('data/biomes.json'),
                fetch('data/mobs.json'),
                this.crafting.loadRecipes('data/recipes.json')
            ]);
            this.items = await itemsRes.json();
            this.biomes = await biomesRes.json();
            this.mobDefs = await mobsRes.json();

            if (loadText) loadText.textContent = 'Loading Pixel Crawler sprite sheets...';
            await window.assets.load('data/assets.json', (p) => {
                if (loadBar) loadBar.style.width = `${Math.round(p * 100)}%`;
            });

            this.setupResize();
            this.setupInputs();
            this.setupUI();
            this.setupHomeAndSettings();
            this.applySettings();
            this.renderClassCards();
            await this.refreshSaveList();

            document.getElementById('loadingOverlay').classList.add('hidden');
            document.getElementById('titleScreen').classList.remove('hidden');

            // Start idle background loop so title screen looks alive!
            this.startNewWorld(Math.floor(Math.random() * 99999), 'knight', false);
            requestAnimationFrame((ts) => this.loop(ts));
        } catch (err) {
            console.error('Initialization failed:', err);
            if (loadText) loadText.textContent = `Error: ${err.message}`;
        }
    }

    setupResize() {
        const resize = () => {
            this.canvas.width = window.innerWidth;
            this.canvas.height = window.innerHeight;
            this.ctx.imageSmoothingEnabled = false;
            // Quarter-res lightmap for silky-smooth, fast radial lighting (4x less fillrate)
            this.lightCanvas.width = Math.max(1, Math.ceil(window.innerWidth / 4));
            this.lightCanvas.height = Math.max(1, Math.ceil(window.innerHeight / 4));
        };
        window.addEventListener('resize', resize);
        resize();
    }

    setupInputs() {
        // Prevent browser right-click context menu (Inspect / Reload / Back) everywhere
        window.addEventListener('contextmenu', (e) => e.preventDefault(), true);
        window.addEventListener('keydown', (e) => {
            // Capture new key when user is rebinding in Settings!
            if (this.rebindingAction) {
                e.preventDefault();
                if (e.key !== 'Escape') {
                    this.keybinds[this.rebindingAction] = e.key.length === 1 ? e.key.toLowerCase() : e.key;
                    this.saveKeybinds();
                    this.toast(`Bound ${this.formatActionLabel(this.rebindingAction)} → ${this.formatKeyLabel(this.keybinds[this.rebindingAction])}`);
                }
                this.rebindingAction = null;
                this.renderKeybindsUI();
                return;
            }
            if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
            this.keys[e.key] = true;

            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(e.key)) {
                e.preventDefault();
            }

            if (!this.running) return;

            if (e.key >= '1' && e.key <= '9') {
                this.player.selectedSlot = parseInt(e.key, 10) - 1;
                this.renderHotbar();
                return;
            }
            const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
            const kb = this.keybinds;
            if (this.openPanel === 'station') {
                if (k === 'q' || k === 'e') {
                    this.wbTab = this.wbTab === 'recipes' ? 'info' : 'recipes';
                    window.sfx.uiClick();
                    this.renderStationModal();
                } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    this._wbMoveSelection(e.key === 'ArrowDown' ? 1 : -1);
                } else if (e.key === 'Enter' && this.wbTab === 'recipes') {
                    this._wbCraftSelected();
                } else if (e.key === 'Escape') {
                    this.togglePanel(null);
                }
                return;
            }
            if (e.shiftKey && k === 'm') {
                e.preventDefault();
                if (window.Expansion300) window.Expansion300.toggleWorldMap(this);
            } else if (k === kb.craft) this.toggleCrafting();
            else if (k === kb.inventory || e.key === 'Tab') this.togglePanel(this.openPanel === 'inventory' ? null : 'inventory');
            else if (k === kb.interact) this.tryInteract();
            else if (k === kb.mute) {
                window.sfx.muted = !window.sfx.muted;
                this.toast(window.sfx.muted ? 'Audio Muted' : 'Audio Enabled');
                this.updateMuteBtn();
            } else if (k === kb.minimap) {
                this.minimapRadius = this.minimapRadius === 48 ? 80 : 48;
                this.renderMinimap(true);
                this.toast(`Minimap Zoom: ${this.minimapRadius === 80 ? 'Continent View' : 'Local View'}`);
            } else if (k === kb.hook) {
                this.fireGrapplingHook();
            } else if (k === kb.firework) {
                this.fireFireworkBoost();
            } else if (e.key === 'F3') {
                e.preventDefault();
                if (window.Expansion300) window.Expansion300.toggleDebug(this);
            } else if (k === 'z' && !this.openPanel) {
                if (window.Expansion300) window.Expansion300.sortInventory(this);
            } else if (k === 't') {
                this.toggleCommandConsole();
            } else if (k === 'p') {
                this.togglePanel(this.openPanel === 'waypoints' ? null : 'waypoints');
            } else if (k === 'o') {
                this.togglePanel(this.openPanel === 'bosses' ? null : 'bosses');
            } else if (k === 'k') {
                this.togglePanel(this.openPanel === 'mastery' ? null : 'mastery');
            } else if (k === 'b') {
                this.togglePanel(this.openPanel === 'bounty' ? null : 'bounty');
            } else if (k === 'j') {
                this.togglePanel(this.openPanel === 'ach' ? null : 'ach');
            } else if (k === 'h' && this.pack) {
                this.pack.togglePhotoMode();
            } else if (k === 'g' && this.pack) {
                this.pack.rollShrine();
            } else if (e.key === ' ' && this.pack && !this.openPanel) {
                this.pack.triggerDodge();
            } else if (k === 'q' && this.pack && !this.openPanel) {
                this.pack.triggerSpecial();
            } else if (k === 'f') {
                if (this.player.triggerParry()) {
                    window.sfx.swing();
                    this.spawnText('🛡 PARRY!', this.player.x, this.player.y - 0.9, '#facc15', false);
                }
            } else if (k === kb.blueprint) {
                this.togglePanel(this.openPanel === 'blueprint' ? null : 'blueprint');
            } else if (k === kb.buildStep && this.activeBlueprint) {
                this.buildNextBlueprintStep();
            } else if (k === kb.vehicle) {
                this.toggleMountVehicle();
            } else if (k === kb.fly && this.player.hasAccessory(a => a.dash) && this.player.dashCooldown <= 0) {
                const a = Math.atan2(this.mouse.worldY - this.player.y, this.mouse.worldX - this.player.x);
                this.player.dashVx = Math.cos(a) * 14;
                this.player.dashVy = Math.sin(a) * 14;
                this.player.dashCooldown = 1.4;
                this.player.dashStrikeTimer = 0.85;
                window.sfx.swing();
                this.spawnParticles(this.player.x, this.player.y, '#e0f2fe', 8);
            } else if (k === '+' || k === '=') {
                this.tileSize = Math.min(96, this.tileSize + 6);
                this.toast(`Zoom: ${this.tileSize}px`);
            } else if (k === '-') {
                this.tileSize = Math.max(24, this.tileSize - 6);
                this.toast(`Zoom: ${this.tileSize}px`);
            } else if (e.key === 'Escape') {
                if (this.player && this.player.dead) return;
                if (this.openPanel) this.togglePanel(null);
                else if (this.craftingOpen) this.toggleCrafting(false);
                else this.togglePanel('menu');
            } else if (e.key === 'Enter' && this.player && this.player.dead && this.running) {
                this.handleDeathRespawn();
            } else if (k === kb.action) {
                this.handleRightClickAction();
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.key] = false;
        });

        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouse.x = e.clientX - rect.left;
            this.mouse.y = e.clientY - rect.top;
        });

        this.canvas.addEventListener('mousedown', (e) => {
            if (!this.running || this.openPanel) return;
            window.sfx._ensure();
            if (e.button === 0) this.mouse.left = true;
            if (e.button === 2) {
                this.mouse.right = true;
                this.handleRightClickAction();
            }
        });

        window.addEventListener('mouseup', (e) => {
            if (e.button === 0) {
                this.mouse.left = false;
                this.mining.key = null;
                this.mining.progress = 0;
            }
            if (e.button === 2) this.mouse.right = false;
        });

        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        this.canvas.addEventListener('wheel', (e) => {
            if (!this.running || this.openPanel) return;
            const dir = e.deltaY > 0 ? 1 : -1;
            this.player.selectedSlot = (this.player.selectedSlot + dir + 9) % 9;
            this.renderHotbar();
        }, { passive: true });
    }

    setupUI() {
        document.getElementById('startGameBtn').addEventListener('click', () => {
            window.sfx._ensure();
            const rawSeed = document.getElementById('seedInput').value.trim();
            const seed = rawSeed ? rawSeed : String(Math.floor(Math.random() * 999999));
            this.startNewWorld(seed, this.selectedClass, true, this.selectedMode);
        });

        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectedMode = btn.dataset.mode;
                document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        const gridToggle = document.getElementById('btnCraftModeToggle');
        if (gridToggle) {
            gridToggle.addEventListener('click', () => {
                this.craftMode = this.craftMode === 'list' ? 'grid' : 'list';
                gridToggle.textContent = this.craftMode === 'grid' ? 'List View' : '3×3 Grid';
                document.getElementById('craftGridPanel').classList.toggle('hidden', this.craftMode !== 'grid');
                document.getElementById('craftingList').classList.toggle('hidden', this.craftMode === 'grid');
                document.querySelector('.craft-tabs').classList.toggle('hidden', this.craftMode === 'grid');
                if (this.craftMode === 'grid') this.renderCraftGrid();
                else this.renderCraftingPanel();
            });
        }

        const reforgeBtn = document.getElementById('btnReforgeItem');
        if (reforgeBtn) reforgeBtn.addEventListener('click', () => this.reforgeSelectedItem());

        const enchantBtn = document.getElementById('btnOpenEnchant');
        if (enchantBtn) enchantBtn.addEventListener('click', () => this.togglePanel('enchant'));

        const modsBtn = document.getElementById('btnOpenMods');
        if (modsBtn) modsBtn.addEventListener('click', () => this.togglePanel('mods'));

        const shaderSel = document.getElementById('shaderSelect');
        if (shaderSel) {
            shaderSel.addEventListener('change', () => {
                this.settings.shader = shaderSel.value;
                this.saveSettings();
                this.applyShader(shaderSel.value);
                this.renderShaderCards();
                this.toast(`Shader: ${(window.SHADER_PRESETS[shaderSel.value] || window.SHADER_PRESETS.default).name}`);
            });
        }

        const wpBtn = document.getElementById('btnOpenWaypoints');
        if (wpBtn) wpBtn.addEventListener('click', () => this.togglePanel(this.openPanel === 'waypoints' ? null : 'waypoints'));
        const bossBtn = document.getElementById('btnOpenBosses');
        if (bossBtn) bossBtn.addEventListener('click', () => this.togglePanel(this.openPanel === 'bosses' ? null : 'bosses'));
        const masteryBtn = document.getElementById('btnOpenMastery');
        if (masteryBtn) masteryBtn.addEventListener('click', () => this.togglePanel(this.openPanel === 'mastery' ? null : 'mastery'));
        const wbPinBtn = document.getElementById('wbBtnPin');
        if (wbPinBtn) wbPinBtn.addEventListener('click', () => this._pinSelectedWorkbenchRecipe());
        const pinChip = document.getElementById('pinnedRecipeChip');
        if (pinChip) pinChip.addEventListener('click', () => { this.pinnedRecipeId = null; this.updateHUD(); this.toast('Unpinned recipe.'); });
        const pinSave = document.getElementById('btnPinSave');
        if (pinSave) pinSave.addEventListener('click', () => this._savePendingPin());
        const signSave = document.getElementById('btnSignSave');
        if (signSave) signSave.addEventListener('click', () => this._saveSignText());
        const chestSort = document.getElementById('btnChestSort');
        if (chestSort) chestSort.addEventListener('click', () => this._sortActiveChest());
        const chestQuick = document.getElementById('btnChestQuickStack');
        if (chestQuick) chestQuick.addEventListener('click', () => this._quickStackChest());
        const bountyBtn = document.getElementById('btnOpenBounty');
        if (bountyBtn) bountyBtn.addEventListener('click', () => this.togglePanel(this.openPanel === 'bounty' ? null : 'bounty'));
        const achBtn = document.getElementById('btnOpenAch');
        if (achBtn) achBtn.addEventListener('click', () => this.togglePanel(this.openPanel === 'ach' ? null : 'ach'));
        const tMapBtn = document.getElementById('btnSpawnTreasure');
        if (tMapBtn) tMapBtn.addEventListener('click', () => { if (this.pack) this.pack.spawnTreasureMap(); this.togglePanel(null); });
        const shrineBtn = document.getElementById('btnRollShrine');
        if (shrineBtn) shrineBtn.addEventListener('click', () => { if (this.pack) this.pack.rollShrine(); this.togglePanel(null); });
        const refBBtn = document.getElementById('btnRefreshBounties');
        if (refBBtn) refBBtn.addEventListener('click', () => { if (this.pack) { this.pack.bounties = this.pack._generateBounties(); this.pack.renderBountyModal(); this.toast('New Bounty Board contracts posted!'); } });
        const invSearch = document.getElementById('invSearchInput');
        if (invSearch) invSearch.addEventListener('input', () => this.renderInventoryModal());
        const deathRespawnBtn = document.getElementById('btnDeathRespawn');
        if (deathRespawnBtn) deathRespawnBtn.addEventListener('click', () => this.handleDeathRespawn());
        const deathTitleBtn = document.getElementById('btnDeathTitle');
        if (deathTitleBtn) deathTitleBtn.addEventListener('click', () => this.handleDeathToTitle());

        const wbTabR = document.getElementById('wbTabRecipes');
        const wbTabI = document.getElementById('wbTabInfo');
        const wbCraft = document.getElementById('wbBtnCraft');
        if (wbTabR) wbTabR.addEventListener('click', () => { this.wbTab = 'recipes'; window.sfx.uiClick(); this.renderStationModal(); });
        if (wbTabI) wbTabI.addEventListener('click', () => { this.wbTab = 'info'; window.sfx.uiClick(); this.renderStationModal(); });
        if (wbCraft) wbCraft.addEventListener('click', () => this._wbCraftSelected());
        const addWpBtn = document.getElementById('btnAddWaypointHere');
        if (addWpBtn) addWpBtn.addEventListener('click', () => this.addWaypointFromForm());

        // #16 Replace blocking window.prompt() with sleek inline #pinModal!
        const btnExpandMap = document.getElementById('btnExpandMap');
        if (btnExpandMap) {
            btnExpandMap.addEventListener('click', (e) => {
                e.stopPropagation();
                if (window.Expansion300) window.Expansion300.toggleWorldMap(this);
            });
        }
        if (this.minimapCanvas) {
            this.minimapCanvas.style.cursor = 'crosshair';
            this.minimapCanvas.title = 'Click to drop a Waypoint here! [P] Manage Waypoints';
            this.minimapCanvas.addEventListener('click', (e) => {
                if (!this.running || !this.world) return;
                const rect = this.minimapCanvas.getBoundingClientRect();
                const mx = (e.clientX - rect.left) / rect.width;
                const my = (e.clientY - rect.top) / rect.height;
                const rad = this.minimapRadius || 48;
                const wx = Math.round(this.player.x + (mx - 0.5) * rad * 2);
                const wy = Math.round(this.player.y + (my - 0.5) * rad * 2);
                this.pendingPin = { x: wx, y: wy };
                const inp = document.getElementById('pinNameInput');
                if (inp) inp.value = `Pin (${wx}, ${wy})`;
                this.togglePanel('pin');
                setTimeout(() => { if (inp) { inp.focus(); inp.select(); } }, 30);
            });
        }

        const pTut = document.getElementById('btnPauseTutorial');
        if (pTut) {
            pTut.addEventListener('click', () => {
                this.togglePanel(null);
                document.getElementById('titleScreen').classList.remove('hidden');
                this.switchHomeTab('tutorial');
            });
        }
        const pSet = document.getElementById('btnPauseSettings');
        if (pSet) {
            pSet.addEventListener('click', () => {
                this.togglePanel(null);
                document.getElementById('titleScreen').classList.remove('hidden');
                this.switchHomeTab('settings');
            });
        }

        const craftBtn = document.getElementById('btnCraftToggle');
        if (craftBtn) craftBtn.addEventListener('click', () => this.toggleCrafting());
        const invBtn = document.getElementById('btnInvToggle');
        if (invBtn) invBtn.addEventListener('click', () => this.togglePanel(this.openPanel === 'inventory' ? null : 'inventory'));
        document.getElementById('btnMenuToggle').addEventListener('click', () => this.togglePanel(this.openPanel === 'menu' ? null : 'menu'));
        document.getElementById('btnMuteToggle').addEventListener('click', () => {
            window.sfx.muted = !window.sfx.muted;
            this.updateMuteBtn();
        });
        const closeCraftBtn = document.getElementById('btnCloseCraft');
        if (closeCraftBtn) closeCraftBtn.addEventListener('click', () => this.toggleCrafting(false));
        document.querySelectorAll('.bag-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                window.sfx.uiClick();
                this.switchBagTab(btn.dataset.bagtab || 'bag');
            });
        });
        const bagLightDarkBtn = document.getElementById('btnBagLightDark');
        if (bagLightDarkBtn) {
            bagLightDarkBtn.addEventListener('click', () => {
                window.sfx.uiClick();
                this.settings.uiMode = this.settings.uiMode === 'dark' ? 'light' : 'dark';
                this.saveSettings();
                this.applySettings();
            });
        }
        const bagExpandMapBtn = document.getElementById('btnBagExpandMap');
        if (bagExpandMapBtn) {
            bagExpandMapBtn.addEventListener('click', () => {
                this.togglePanel(null);
                if (window.Expansion300) window.Expansion300.toggleWorldMap(this, true);
            });
        }
        const bagMapCanvas = document.getElementById('bagMapCanvas');
        if (bagMapCanvas) {
            bagMapCanvas.addEventListener('click', (e) => {
                if (!this.world || !this.player) return;
                const rect = bagMapCanvas.getBoundingClientRect();
                const nx = (e.clientX - rect.left) / rect.width;
                const ny = (e.clientY - rect.top) / rect.height;
                const rad = 160;
                const wx = Math.round(this.player.x + (nx - 0.5) * rad * 2);
                const wy = Math.round(this.player.y + (ny - 0.5) * rad * 2);
                this.waypoints.push({ name: `Map Pin (${wx},${wy})`, x: wx, y: wy, color: '#38bdf8' });
                window.sfx.place();
                this.toast(`📍 Waypoint pinned at ${wx}, ${wy}`);
                this.renderMinimap(true);
                this._renderBagMap();
            });
        }
        document.getElementById('btnSaveGame').addEventListener('click', () => this.saveGame(this.currentSlot));
        document.getElementById('btnResumeGame').addEventListener('click', () => this.togglePanel(null));
        document.getElementById('btnQuitTitle').addEventListener('click', async () => {
            if (this.running && this.world && this.player) {
                await this.saveGame(this.currentSlot || 'slot1', true);
            }
            this.togglePanel(null);
            this.running = false;
            document.getElementById('hudRoot').classList.add('hidden');
            document.getElementById('titleScreen').classList.remove('hidden');
            this.switchHomeTab('main');
            this.refreshSaveList();
        });
        const flushSaveOnExit = () => {
            if (!this.running || !this.world || !this.player) return;
            const slot = this.currentSlot || 'slot1';
            const payload = this._buildSavePayload(slot);
            try {
                localStorage.setItem(`pixelcraft_save_${slot}`, JSON.stringify(payload));
                localStorage.setItem('pixelcraft_last_slot', slot);
            } catch (_) {}
            try {
                if (navigator.sendBeacon) {
                    navigator.sendBeacon('/api/save', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
                }
            } catch (_) {}
        };
        window.addEventListener('beforeunload', flushSaveOnExit);
        window.addEventListener('pagehide', flushSaveOnExit);
        document.getElementById('btnHealNPC').addEventListener('click', () => {
            if (!this.player) return;
            if ((this.player.inventory.coin || 0) >= 15) {
                this.player.consumeItems({ coin: 15 });
                this.player.health = this.player.maxHealth;
                this.player.mana = this.player.maxMana;
                this.player.hunger = this.player.maxHunger;
                window.sfx.levelUp();
                this.toast('Fully healed by the Guide!');
                this.renderHotbar();
                this.renderNPCPanel();
            } else {
                this.toast('Need 15 Gold Coins to heal.');
            }
        });

        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', () => this.togglePanel(null));
        });

        const stFilter = document.getElementById('stationFilterSelect');
        if (stFilter) {
            stFilter.addEventListener('change', () => {
                this.activeStationFilter = stFilter.value;
                this.renderCraftingPanel();
            });
        }
        const nearChk = document.getElementById('chkNearStations');
        if (nearChk) {
            nearChk.addEventListener('change', () => {
                this.nearStationsOnly = nearChk.checked;
                this.renderCraftingPanel();
            });
        }

        document.querySelectorAll('.craft-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.craft-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.activeCategory = tab.dataset.cat;
                this.renderCraftingPanel();
            });
        });
    }

    updateMuteBtn() {
        const btn = document.getElementById('btnMuteToggle');
        if (btn) btn.textContent = window.sfx.muted ? '🔇' : '🔊';
    }

    renderClassCards() {
        const container = document.getElementById('classSelector');
        container.innerHTML = '';
        for (const [id, cls] of Object.entries(window.PLAYER_CLASSES)) {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = `class-card ${this.selectedClass === id ? 'selected' : ''}`;
            const preview = window.assets.getAnimPreviewDataURL(cls.idleAnim, 64);
            card.innerHTML = `
                <img src="${preview}" alt="${cls.name}" class="class-sprite">
                <div class="class-name">${cls.name}</div>
                <div class="class-desc">${cls.desc}</div>
            `;
            card.addEventListener('click', () => {
                this.selectedClass = id;
                container.querySelectorAll('.class-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
            });
            container.appendChild(card);
        }
    }

    startNewWorld(seed, classId, enterGame = true, mode = 'survival') {
        this.enemies = [];
        this.npcs = [];
        this.minions = [];
        this.beams = [];
        this.projectiles = [];
        this.drops = [];
        this.particles = [];
        this.floatingTexts = [];
        this.ambientParticles = [];
        this.shockwaves = [];
        this.footstepTimer = 0;
        this.currentBiomeId = null;
        this.minimapRadius = 48;
        this.bannerTimer = 0;
        this.bannerEl = null;
        this.activeEvent = null;
        this.townNPCsSpawned.clear();
        this.yoyoState = null;
        this.vehicles = [];
        this.activeVehicle = null;
        this.activeBlueprint = null;
        this.waypoints = [];
        this.defeatedBosses = [];
        this.fishingState = null;
        this.caveReturnPos = null;
        this.weather = { type: 'clear', timer: 95 };
        this.lastDeathCause = 'Slain in battle';
        this.hideDeathScreen();
        this.rules = {
            hunger: document.getElementById('ruleHunger')?.checked ?? true,
            temperature: document.getElementById('ruleTemp')?.checked ?? true,
            difficulty: document.getElementById('ruleDiff')?.value ?? 'normal'
        };
        this.world = new window.World(seed, this.biomes);
        this.world.onSpawnNPC = (x, y, role, name) => {
            if (!this.npcs.some(n => Math.hypot(n.x - x, n.y - y) < 2)) {
                this.npcs.push(new window.FriendlyNPC(x, y, role, name));
            }
        };
        this.player = new window.Player(classId, this.items);
        this.player.mode = mode || 'survival';
        this._deathHandled = false;
        this.world.getTile(0, 0);
        this.camera.x = this.player.x;
        this.camera.y = this.player.y;
        this.worldTime = 0.22;
        this.day = 1;
        this.currentSlot = 'slot1';

        if (enterGame) {
            this.running = true;
            this.paused = false;
            document.getElementById('titleScreen').classList.add('hidden');
            document.getElementById('hudRoot').classList.remove('hidden');
            this.renderHotbar();
            this.renderCraftingPanel();
            this.updateHUD();
            this.toast(`[${this.player.mode.toUpperCase()}] Seed "${seed}" — Forage, build, craft & conquer 3 dimensions!`);
        }
    }

    async refreshSaveList() {
        const listEl = document.getElementById('saveList');
        if (!listEl) return;
        let saves = [];
        try {
            const res = await fetch('/api/saves');
            if (res.ok) {
                const data = await res.json();
                saves = data.saves || [];
            }
        } catch (_) {
            // Fallback to localStorage
            const raw = localStorage.getItem('pixelcraft_save_slot1');
            if (raw) {
                const d = JSON.parse(raw);
                saves = [{ slot: 'slot1', name: d.name || 'Local World', day: d.time?.day || 1, seed: d.seed, playerClass: d.player?.classId || 'knight' }];
            }
        }

        if (saves.length === 0) {
            listEl.innerHTML = '<div class="save-empty">No saved worlds yet.</div>';
            return;
        }
        listEl.innerHTML = '';
        saves.forEach(s => {
            const row = document.createElement('div');
            row.className = 'save-row';
            row.innerHTML = `
                <div>
                    <strong>${s.name}</strong>
                    <span class="save-meta">Day ${s.day} · ${s.playerClass} · Seed: ${s.seed}</span>
                </div>
                <div class="save-actions">
                    <button class="pixel-btn small" data-load="${s.slot}">Load</button>
                    <button class="pixel-btn small danger" data-del="${s.slot}">✕</button>
                </div>
            `;
            row.querySelector('[data-load]').addEventListener('click', () => this.loadGame(s.slot));
            row.querySelector('[data-del]').addEventListener('click', async () => {
                await fetch(`/api/delete/${s.slot}`, { method: 'DELETE' }).catch(() => {});
                localStorage.removeItem(`pixelcraft_save_${s.slot}`);
                this.refreshSaveList();
            });
            listEl.appendChild(row);
        });
    }

    _buildSavePayload(slot = 'slot1') {
        return {
            slot,
            name: `World ${this.world.seed}`,
            seed: this.world.seed,
            time: { worldTime: this.worldTime, day: this.day },
            player: this.player.exportState(),
            world: this.world.exportState(),
            waypoints: this.waypoints,
            defeatedBosses: this.defeatedBosses,
            caveReturnPos: this.caveReturnPos,
            mastery: this.mastery,
            stationLevels: this.stationLevels,
            gameplayPack: this.pack ? this.pack.exportState() : null
        };
    }

    async saveGame(slot = 'slot1', silent = false) {
        if (!this.world || !this.player) return;
        const payload = this._buildSavePayload(slot);
        try {
            const jsonStr = JSON.stringify(payload);
            try {
                if (jsonStr.length < 4_500_000) {
                    localStorage.setItem(`pixelcraft_save_${slot}`, jsonStr);
                }
                localStorage.setItem('pixelcraft_last_slot', slot);
            } catch (_) {}
            const res = await fetch('/api/save', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: jsonStr
            });
            if (res.ok) {
                if (!silent) this.toast(`Saved world to "${slot}"!`);
                return;
            }
            if (!silent) this.toast(`Save failed (HTTP ${res.status})`);
            return;
        } catch (err) {
            console.error('Save error:', err);
        }
        if (!silent) this.toast('Save failed — check console.');
    }

    async loadGame(slot = 'slot1') {
        let data = null;
        try {
            const res = await fetch(`/api/load/${slot}`);
            if (res.ok) data = await res.json();
        } catch (_) {}
        if (!data) {
            const raw = localStorage.getItem(`pixelcraft_save_${slot}`);
            if (raw) data = JSON.parse(raw);
        }
        if (!data) { this.toast('Save not found.'); return; }

        this.startNewWorld(data.seed || 1337, data.player?.classId || 'knight', true, data.player?.mode || 'survival');
        this.currentSlot = slot;
        this.world.importState(data.world || { deltas: data.worldDeltas || {} });
        this.player.importState(data.player);
        this.waypoints = Array.isArray(data.waypoints) ? data.waypoints : [];
        this.defeatedBosses = Array.isArray(data.defeatedBosses) ? data.defeatedBosses : [];
        this.caveReturnPos = data.caveReturnPos || null;
        if (data.mastery) this.mastery = data.mastery;
        this.stationLevels = (data.stationLevels && typeof data.stationLevels === 'object') ? data.stationLevels : {};
        if (data.gameplayPack && this.pack) this.pack.importState(data.gameplayPack);
        this.worldTime = data.time?.worldTime ?? 0.22;
        this.day = data.time?.day ?? 1;
        this.camera.x = this.player.x;
        this.camera.y = this.player.y;
        this.renderHotbar();
        this.renderCraftingPanel();
        this.renderMinimap(true);
        this.updateHUD();
        this.toast(`Loaded "${data.name}" @ (${Math.floor(this.player.x)}, ${Math.floor(this.player.y)})!`);
    }

    toggleCrafting(force) {
        const show = force !== undefined ? force : (this.openPanel !== 'inventory' || this.activeBagTab !== 'crafting');
        this.craftingOpen = show;
        this.togglePanel(show ? 'inventory' : null);
        if (show) this.switchBagTab('crafting');
    }

    switchBagTab(tab = 'bag') {
        this.activeBagTab = tab;
        document.querySelectorAll('.bag-tab').forEach(b => b.classList.toggle('active', b.dataset.bagtab === tab));
        const panes = { bag: 'bagTabBag', crafting: 'bagTabCrafting', map: 'bagTabMap', quests: 'bagTabQuests' };
        for (const [k, id] of Object.entries(panes)) {
            const el = document.getElementById(id);
            if (el) el.classList.toggle('hidden', k !== tab);
        }
        if (tab === 'bag') this.renderInventoryModal();
        else if (tab === 'crafting') this.renderCraftingPanel();
        else if (tab === 'map') this._renderBagMap();
        else if (tab === 'quests') this._renderBagQuests();
    }

    _renderBagMap() {
        const c = document.getElementById('bagMapCanvas');
        if (!c || !this.world || !this.player) return;
        const px = Math.floor(this.player.x), py = Math.floor(this.player.y);
        if (window.Expansion300 && window.Expansion300.drawRichMap) {
            window.Expansion300.drawRichMap(this, c, px, py, 140);
        }
        const lbl = document.getElementById('bagMapCoords');
        if (lbl) lbl.textContent = `Pos: ${px}, ${py} · Biome: ${this.biomes[this.world.getBiomeAt(px, py)]?.name || 'Meadow'} · Click to pin`;
    }

    _renderBagQuests() {
        const list = document.getElementById('bagQuestsList');
        if (!list) return;
        const rows = [];
        const goalEl = document.getElementById('goalTracker');
        if (goalEl) rows.push({ title: 'Current Goal', desc: goalEl.textContent });
        if (this.pack && Array.isArray(this.pack.bounties)) {
            for (const b of this.pack.bounties) {
                rows.push({ title: `${b.done ? '✓' : '🎯'} ${b.label || b.id}`, desc: `${b.progress || 0} / ${b.target || 1} · Reward: ${b.reward || 25} Gold` });
            }
        }
        rows.push({ title: `👑 Bosses Defeated (${(this.defeatedBosses || []).length})`, desc: (this.defeatedBosses || []).length ? this.defeatedBosses.join(', ') : 'Defeat bosses to unlock Hardmode & trophies!' });
        list.innerHTML = rows.map(r => `<div class="bag-quest-card"><div style="font-weight:700;color:#494d7e;">${r.title}</div><div style="font-size:12px;opacity:0.85;">${r.desc}</div></div>`).join('');
    }

    togglePanel(panel) {
        this.openPanel = panel;
        this.craftingOpen = panel === 'inventory';
        this.paused = !!panel;
        document.getElementById('inventoryModal').classList.toggle('hidden', panel !== 'inventory');
        if (panel === 'inventory') {
            this.switchBagTab(this.activeBagTab || 'bag');
        }
        document.getElementById('chestModal').classList.toggle('hidden', panel !== 'chest');
        document.getElementById('npcModal').classList.toggle('hidden', panel !== 'npc');
        document.getElementById('menuModal').classList.toggle('hidden', panel !== 'menu');
        document.getElementById('enchantModal').classList.toggle('hidden', panel !== 'enchant');
        document.getElementById('modsModal').classList.toggle('hidden', panel !== 'mods');
        const bpModal = document.getElementById('blueprintModal');
        if (bpModal) bpModal.classList.toggle('hidden', panel !== 'blueprint');
        const stModal = document.getElementById('stationModal');
        if (stModal) stModal.classList.toggle('hidden', panel !== 'station');
        const wpModal = document.getElementById('waypointsModal');
        if (wpModal) wpModal.classList.toggle('hidden', panel !== 'waypoints');
        const bossModal = document.getElementById('bossTrackerModal');
        if (bossModal) bossModal.classList.toggle('hidden', panel !== 'bosses');
        const mastModal = document.getElementById('masteryModal');
        if (mastModal) mastModal.classList.toggle('hidden', panel !== 'mastery');
        const pinModal = document.getElementById('pinModal');
        if (pinModal) pinModal.classList.toggle('hidden', panel !== 'pin');
        const signModal = document.getElementById('signModal');
        if (signModal) signModal.classList.toggle('hidden', panel !== 'sign');
        const bountyModal = document.getElementById('bountyModal');
        if (bountyModal) bountyModal.classList.toggle('hidden', panel !== 'bounty');
        const achModal = document.getElementById('achModal');
        if (achModal) achModal.classList.toggle('hidden', panel !== 'ach');

        if (panel === 'inventory') this.renderInventoryModal();
        if (panel === 'chest') this.renderChestModal();
        if (panel === 'npc') this.renderNPCPanel();
        if (panel === 'enchant') this.renderEnchantModal();
        if (panel === 'mods') this.renderModsModal();
        if (panel === 'blueprint') this.renderBlueprintModal();
        if (panel === 'station') this.renderStationModal();
        if (panel === 'waypoints') this.renderWaypointsModal();
        if (panel === 'bosses') this.renderBossTrackerModal();
        if (panel === 'mastery') this.renderMasteryModal();
        if (panel === 'bounty' && this.pack) this.pack.renderBountyModal();
        if (panel === 'ach' && this.pack) this.pack.renderAchievementsModal();
    }

    isNight() {
        return this.worldTime > 0.78 || this.worldTime < 0.20;
    }

    getSeason() {
        const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'];
        return seasons[Math.floor((this.day - 1) / 3) % 4];
    }

    getEffectiveWeather(biomeId) {
        if (this.world.dimension !== 'overworld') return 'clear';
        if (this.weather.type === 'clear') return 'clear';
        if (biomeId === 'desert') return 'sandstorm';
        if (biomeId === 'snow') return 'blizzard';
        return this.weather.type;
    }

    getDarknessAlpha() {
        if (this.world && this.world.dimension === 'cave') return 0.72;
        const t = this.worldTime;
        if (t >= 0.25 && t <= 0.68) return (this.weather && this.weather.type === 'storm' && this.world?.dimension === 'overworld') ? 0.22 : 0; // Full bright day (slight storm dim)
        if (t > 0.68 && t <= 0.80) return ((t - 0.68) / 0.12) * 0.78; // Dusk
        if (t > 0.80 || t < 0.15) return 0.78; // Deep night
        return ((0.25 - t) / 0.10) * 0.78; // Dawn
    }

    loop(ts) {
        if (!this.lastTime) this.lastTime = ts;
        const dt = Math.min(0.05, (ts - this.lastTime) / 1000);
        this.lastTime = ts;
        this.globalAnimTime += dt;

        if (this.running && !this.paused) {
            this.update(dt);
        } else if (!this.running) {
            // Gentle pan around starter camp on title screen
            this.camera.x = Math.sin(this.globalAnimTime * 0.18) * 1.6;
            this.camera.y = Math.cos(this.globalAnimTime * 0.14) * 1.0;
        }
        this.render();
        requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
        // Cozy Bed Sleeping Animation tick!
        if (this.sleepAnim) {
            this.sleepAnim.timer += dt;
            if (Math.random() < dt * 2.4) {
                this.spawnText(Math.random() < 0.5 ? 'Z' : 'z', this.sleepAnim.x + (Math.random() - 0.5) * 0.4, this.sleepAnim.y - 0.65, '#bae6fd', Math.random() < 0.45);
            }
            if (this.sleepAnim.timer >= this.sleepAnim.duration) {
                const sn = this.sleepAnim.skippedNight;
                const wakeX = this.sleepAnim.wakeX;
                const wakeY = this.sleepAnim.wakeY;
                this.sleepAnim = null;
                if (wakeX !== undefined && wakeY !== undefined) {
                    this.player.x = wakeX;
                    this.player.y = wakeY;
                }
                if (sn) {
                    this.worldTime = 0.24;
                    this.day++;
                    this.toast(`☀ Good morning! Dawn of Day ${this.day}!`);
                } else {
                    this.toast('Rested & hearts restored! Respawn bed set.');
                }
                window.sfx.levelUp();
            }
            return;
        }

        // Day/night progression
        const prevNight = this.isNight();
        this.worldTime += dt / this.dayLengthSec;
        if (this.worldTime >= 1.0) {
            this.worldTime -= 1.0;
            this.day++;
            this.toast(`Dawn of Day ${this.day}!`);
        }
        if (!prevNight && this.isNight()) {
            this.toast('Night falls... Skeletons & Mages awaken!');
            if (!this.activeEvent && this.day >= 2 && Math.random() < 0.22) {
                this.startEvent(Math.random() < 0.65 ? 'blood_moon' : 'raid');
            }
        }

        // Dynamic event ticking
        if (this.activeEvent) {
            this.activeEvent.timer -= dt;
            if (this.activeEvent.timer <= 0 && this.activeEvent.type !== 'raid') {
                this.toast(`The ${this.activeEvent.name} has ended!`);
                this.activeEvent = null;
            }
        }

        // Town NPC Housing detector
        this.housingTimer -= dt;
        if (this.housingTimer <= 0) {
            this.housingTimer = 8;
            this.checkTownHousing();
        }

        // Hardmode Corruption slow creep
        if (this.world.hardmode && this.world.dimension === 'overworld') {
            this.corruptionTimer -= dt;
            if (this.corruptionTimer <= 0) {
                this.corruptionTimer = 28;
                const sx = Math.floor(this.player.x) + Math.floor((Math.random() - 0.5) * 28);
                const sy = Math.floor(this.player.y) + Math.floor((Math.random() - 0.5) * 28);
                const st = this.world.getTile(sx, sy);
                if (st && st.biome === 'corruption' && !st.obj) {
                    this.world.setTile(sx + 1, sy, { ground: 'tile_dungeon_0', groundType: 'corruption' });
                }
            }
        }

        // Update Summoner Minions, Laser Beams & Yoyo
        for (const m of this.minions) {
            m.update(dt, this.player, this.enemies, (target, dmg, dx, dy, kb) => {
                this.damageEnemy(target, dmg, dx, dy, kb);
            }, (x, y, vx, vy, dmg, friendly, color, radius) => {
                this.projectiles.push(new window.Projectile(x, y, vx, vy, dmg, friendly, color, radius));
            });
        }
        for (const b of this.beams) b.life -= dt;
        this.beams = this.beams.filter(b => b.life > 0);
        if (this.yoyoState) {
            this.yoyoState.life -= dt;
            this.yoyoState.angle += dt * 16;
            const yx = this.yoyoState.x + Math.cos(this.yoyoState.angle) * 0.65;
            const yy = this.yoyoState.y + Math.sin(this.yoyoState.angle) * 0.65;
            if (this.yoyoState.hitCd <= 0) {
                for (const e of this.enemies) {
                    if (!e.dead && Math.hypot(e.x - yx, e.y - yy) < 1.1 + e.radius) {
                        this.damageEnemy(e, this.yoyoState.dmg, e.x - this.player.x, e.y - this.player.y, 3.0);
                        this.yoyoState.hitCd = 0.22;
                    }
                }
            } else {
                this.yoyoState.hitCd -= dt;
            }
            if (this.yoyoState.life <= 0) this.yoyoState = null;
        }

        // Player update + Totem of Undying revive + Hardcore permadeath check
        const wasDead = this.player.dead;
        if (this.activeVehicle) {
            this.activeVehicle.update(dt, true, this.keys, this.world);
            this.player.x = this.activeVehicle.x;
            this.player.y = this.activeVehicle.y;
            this.player.isMoving = Math.hypot(this.activeVehicle.vx, this.activeVehicle.vy) > 0.2;
        } else {
            this.player.update(dt, this.keys, this.world, this.keybinds);
        }
        if (this.player.revivedByTotem) {
            this.player.revivedByTotem = false;
            this.camera.shake = 9;
            this.spawnParticles(this.player.x, this.player.y, '#fde047', 26);
            this.toast('✨ PHOENIX REVIVAL CHARM SAVED YOU! ✨');
        }
        if (!this.rules.hunger) this.player.hunger = this.player.maxHunger;

        // Update idle parked vehicles
        for (const v of this.vehicles) {
            if (v !== this.activeVehicle) v.update(dt, false, this.keys, this.world);
        }

        // Dynamic biome temperature & hazard tick
        this.temperature = window.computeTemperature ? window.computeTemperature(this.world, this.player, this.isNight()) : 0;
        if (this.rules.temperature && this.player.mode !== 'creative' && Math.abs(this.temperature) >= 72) {
            this.tempDamageTimer += dt;
            if (this.tempDamageTimer >= 2.6) {
                this.tempDamageTimer = 0;
                this.lastDeathCause = this.temperature > 0 ? 'Succumbed to extreme heat' : 'Froze in the bitter cold';
                const taken = this.player.takeDamage(5);
                if (taken > 0) {
                    this.spawnText(this.temperature > 0 ? 'HEAT!' : 'COLD!', this.player.x, this.player.y - 0.9, this.temperature > 0 ? '#fb923c' : '#38bdf8', true);
                }
            }
        } else {
            this.tempDamageTimer = 0;
        }

        if (this.player.isMoving && !this.player.dead) {
            this.footstepTimer -= dt;
            if (this.footstepTimer <= 0) {
                if (this.player.inWater) {
                    // Animated water splash droplets while swimming!
                    this.footstepTimer = 0.22;
                    window.sfx.splash();
                    for (let i = 0; i < 2; i++) {
                        this.particles.push({
                            x: this.player.x + (Math.random() - 0.5) * 0.45,
                            y: this.player.y + 0.05,
                            vx: (Math.random() - 0.5) * 1.6,
                            vy: -1.1 - Math.random() * 0.9,
                            color: Math.random() < 0.5 ? '#e0f2fe' : '#7dd3fc',
                            size: 2.5 + Math.random() * 2,
                            life: 0.34
                        });
                    }
                } else {
                    this.footstepTimer = this.keys['Shift'] ? 0.22 : 0.34;
                    const bt = this.world.getTile(this.player.x, this.player.y);
                    const surf = bt ? (bt.groundType === 'wood_floor' || bt.groundType === 'bridge' ? 'wood' : (bt.groundType === 'stone_brick' ? 'stone' : (bt.biome === 'snow' ? 'snow' : (bt.groundType === 'sand' ? 'sand' : 'grass')))) : 'grass';
                    window.sfx.footstep(surf);
                    const dc = bt && bt.biome === 'snow' ? '#e2e8f0' : (bt && bt.groundType === 'sand' ? '#fde68a' : '#a8a29e');
                    this.particles.push({
                        x: this.player.x + (Math.random() - 0.5) * 0.25,
                        y: this.player.y + 0.22,
                        vx: (Math.random() - 0.5) * 0.5,
                        vy: -0.35 - Math.random() * 0.3,
                        color: dc,
                        size: 2.5 + Math.random() * 2,
                        life: 0.26
                    });
                }
            }
        }
        // Death handling is checked after all damage sources (enemies, projectiles, traps, temp) below!

        // Update world mouse coordinate
        this.mouse.worldX = this.camera.x + (this.mouse.x - this.canvas.width / 2) / this.tileSize;
        this.mouse.worldY = this.camera.y + (this.mouse.y - this.canvas.height / 2) / this.tileSize;
        this.mouse.tileX = Math.floor(this.mouse.worldX);
        this.mouse.tileY = Math.floor(this.mouse.worldY);

        // Left-click: prioritize enemy attack, else mine/chop targeted tile
        if (this.mouse.left && !this.player.dead) {
            this.handleLeftAction(dt);
        }

        // Dynamic Weather cycling (Overworld) + Seasonal Rain Crop Boost!
        if (this.world.dimension === 'overworld') {
            this.weather.timer -= dt;
            if (this.weather.timer <= 0) {
                const roll = Math.random();
                if (this.weather.type === 'clear') {
                    this.weather.type = roll < 0.65 ? 'rain' : 'storm';
                    this.weather.timer = 65 + Math.random() * 55;
                    const ct = this.world.getTile(this.player.x, this.player.y);
                    const ew = this.getEffectiveWeather(ct?.biome);
                    this.toast(ew === 'blizzard' ? '❄ Blizzard rolled in!' : (ew === 'sandstorm' ? '🏜 Sandstorm rising!' : (ew === 'storm' ? '⛈ Thunderstorm approaching!' : '🌧 Gentle Rain started — crops grow faster!')));
                } else {
                    this.weather.type = 'clear';
                    this.weather.timer = 95 + Math.random() * 80;
                    this.toast('☀ Skies cleared up!');
                }
            }
        }
        const rainBoost = (this.world.dimension === 'overworld' && this.weather.type !== 'clear') ? 1.5 : 1.0;

        // Fishing bobber bite timer
        if (this.fishingState) {
            this.fishingState.timer -= dt;
            if (this.fishingState.phase === 'wait' && this.fishingState.timer <= 0) {
                this.fishingState.phase = 'bite';
                this.fishingState.timer = 3.2;
                window.sfx.splash();
                this.spawnText('! BITE !', this.fishingState.x, this.fishingState.y - 0.6, '#fde047', true);
                this.spawnParticles(this.fishingState.x, this.fishingState.y, '#e0f2fe', 8);
            } else if (this.fishingState.phase === 'bite' && this.fishingState.timer <= 0) {
                this.fishingState = null;
                this.toast('The fish slipped away!');
            } else if (Math.hypot(this.player.x - this.fishingState.x, this.player.y - this.fishingState.y) > 7.5) {
                this.fishingState = null;
            }
        }

        // Trophy base aura check every 1s
        this.trophyAuraTimer -= dt;
        if (this.trophyAuraTimer <= 0) {
            this.trophyAuraTimer = 1.0;
            const buffs = { speed: 0, melee: 0, defense: 0, mana: 0, hearts: 0, damage: 0 };
            const px = Math.floor(this.player.x);
            const py = Math.floor(this.player.y);
            for (let dy = -12; dy <= 12; dy++) {
                for (let dx = -12; dx <= 12; dx++) {
                    const t = this.world.getTile(px + dx, py + dy);
                    const def = t && t.obj ? window.OBJECT_DEFS[t.obj] : null;
                    if (def && def.kind === 'trophy' && def.aura) buffs[def.aura] = 1;
                }
            }
            this.player.trophyBuffs = buffs;
            if (buffs.mana) this.player.mana = Math.min(this.player.maxMana, this.player.mana + 3);
        }

        // Loyal Forest Wolf companion AI
        if (this.player.hasWolf) {
            if (!this.wolfPos || Math.hypot(this.wolfPos.x - this.player.x, this.wolfPos.y - this.player.y) > 22) {
                this.wolfPos = { x: this.player.x - 1.1, y: this.player.y + 0.5, atkTimer: 0, facingX: 1 };
            }
            if (this.wolfPos.atkTimer > 0) this.wolfPos.atkTimer -= dt;
            let tgt = null;
            let best = 7.5;
            for (const e of this.enemies) {
                if (e.dead) continue;
                const d = Math.hypot(e.x - this.wolfPos.x, e.y - this.wolfPos.y);
                if (d < best) { best = d; tgt = e; }
            }
            const gx = tgt ? tgt.x : this.player.x - 1.2;
            const gy = tgt ? tgt.y : this.player.y + 0.5;
            const wdx = gx - this.wolfPos.x;
            const wdy = gy - this.wolfPos.y;
            const wd = Math.hypot(wdx, wdy);
            if (wd > 0.9) {
                const sp = tgt ? 5.6 : 4.8;
                this.wolfPos.x += (wdx / wd) * sp * dt;
                this.wolfPos.y += (wdy / wd) * sp * dt;
                this.wolfPos.facingX = wdx >= 0 ? 1 : -1;
            }
            if (tgt && wd < 1.35 && this.wolfPos.atkTimer <= 0) {
                this.wolfPos.atkTimer = 0.85;
                this.damageEnemy(tgt, 14 + this.player.level * 2, wdx, wdy, 3.0);
            }
        }

        // Crops grow over time (2x faster near water/sprinklers, +50% in rain!)
        this.world.updateCrops(dt, rainBoost);

        // Smooth camera follow
        this.camera.x += (this.player.x - this.camera.x) * Math.min(1, dt * 8.5);
        this.camera.y += (this.player.y - this.camera.y) * Math.min(1, dt * 8.5);
        if (this.camera.shake > 0) this.camera.shake = Math.max(0, this.camera.shake - dt * 18);

        // Spawn ambient mobs: ONLY at Night (or during Blood Moon / Eclipse / dark dimensions!)
        this.spawnTimer -= dt;
        const canAmbientSpawn = this.isNight()
            || this.activeEvent?.type === 'blood_moon'
            || this.activeEvent?.type === 'solar_eclipse'
            || this.world.dimension === 'cave'
            || this.world.dimension === 'nether'
            || this.world.dimension === 'end';
        const maxMobs = this.activeEvent ? 16 : 12;
        if (canAmbientSpawn && this.spawnTimer <= 0 && this.enemies.length < maxMobs) {
            this.spawnTimer = this.activeEvent ? 2.4 : 3.4;
            this.trySpawnMob();
        }

        // Update NPCs (with villager jobs & companion combat!)
        for (const npc of this.npcs) {
            npc.update(dt, this.world, this.player, this.enemies, (target, dmg, dx, dy, kb) => {
                this.damageEnemy(target, dmg, dx, dy, kb);
            }, (who, itemId, count) => {
                // Smart Villager deposit: store output into nearest chest within 10 tiles, else give to player!
                const cx = Math.floor(who.x);
                const cy = Math.floor(who.y);
                let chestKey = null;
                let bestD = 999;
                for (let dy = -10; dy <= 10; dy++) {
                    for (let dx = -10; dx <= 10; dx++) {
                        const t = this.world.getTile(cx + dx, cy + dy);
                        if (t && t.obj === 'chest') {
                            const d = Math.hypot(dx, dy);
                            if (d < bestD) { bestD = d; chestKey = `${cx + dx},${cy + dy}`; }
                        }
                    }
                }
                const label = this.items[itemId]?.name || itemId;
                if (chestKey) {
                    if (!this.world.chests.has(chestKey)) this.world.chests.set(chestKey, {});
                    const ch = this.world.chests.get(chestKey);
                    ch[itemId] = (ch[itemId] || 0) + count;
                    this.toast(`🏘 ${who.name} stored +${count} ${label} in nearby Chest!`);
                } else {
                    this.player.addItem(itemId, count);
                    this.toast(`🏘 ${who.name} produced +${count} ${label}!`);
                    this.renderHotbar();
                }
            });
        }

        // Update Enemies
        for (const e of this.enemies) {
            e.update(
                dt,
                this.player,
                this.world,
                (x, y, vx, vy, dmg, friendly, color, radius) => {
                    this.projectiles.push(new window.Projectile(x, y, vx, vy, dmg, friendly, color, radius));
                },
                (dmg, nx, ny) => {
                    this.lastDeathCause = `Slain by ${e.name}`;
                    const taken = this.player.takeDamage(dmg);
                    if (this.player.parriedHit) {
                        this.player.parriedHit = false;
                        this.spawnText('⚡ PARRIED!', this.player.x, this.player.y - 0.9, '#facc15', true);
                        this.spawnParticles(this.player.x, this.player.y, '#fde047', 14);
                        this.shockwaves.push({ x: this.player.x, y: this.player.y, r: 0.25, speed: 7, color: '#facc15', life: 0.26, maxLife: 0.26 });
                        for (const ae of this.enemies) {
                            if (!ae.dead && Math.hypot(ae.x - this.player.x, ae.y - this.player.y) < 3.0) {
                                ae.vx = (ae.x - this.player.x) * 4.5;
                                ae.vy = (ae.y - this.player.y) * 4.5;
                            }
                        }
                    } else if (taken > 0) {
                        window.sfx.hurt();
                        this.camera.shake = 5;
                        this.spawnText(`-${taken}`, this.player.x, this.player.y - 0.7, '#f87171', true);
                        this.spawnParticles(this.player.x, this.player.y, '#ef4444', 6);
                    }
                },
                (minionId, mx, my) => {
                    if (this.enemies.length < 18 && this.mobDefs[minionId]) {
                        this.enemies.push(new window.Enemy(minionId, this.mobDefs[minionId], mx, my));
                        this.spawnParticles(mx, my, '#c084fc', 10);
                    }
                }
            );
            // Despawn far regular mobs
            if (!e.isBoss && Math.hypot(e.x - this.player.x, e.y - this.player.y) > 36) {
                e.dead = true;
            }
            // Slowly fade & despawn regular mobs in calm Overworld daylight!
            if (!e.isBoss && !canAmbientSpawn) {
                e.despawnDelay -= dt;
                if (e.despawnDelay <= 0) {
                    e.alpha = Math.max(0, (e.alpha ?? 1.0) - dt * 0.42);
                    if (Math.random() < dt * 4) {
                        this.spawnParticles(e.x, e.y - 0.2, '#e2e8f0', 1);
                    }
                    if (e.alpha <= 0) {
                        e.dead = true;
                        e.hp = 1; // Mark as despawned, NOT killed (no XP/drops)
                    }
                }
            }
        }

        // Update Projectiles & hit detection
        for (const p of this.projectiles) {
            p.update(dt, this.world);
            if (p.dead) continue;
            if (p.friendly) {
                for (const e of this.enemies) {
                    if (e.dead) continue;
                    if (Math.hypot(p.x - e.x, p.y - e.y) < e.radius + p.radius) {
                        this.damageEnemy(e, p.damage, p.vx, p.vy, 3.2);
                        p.dead = true;
                        break;
                    }
                }
            } else if (!this.player.dead) {
                if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < this.player.radius + p.radius) {
                    this.lastDeathCause = 'Struck down by an enemy projectile';
                    const taken = this.player.takeDamage(p.damage);
                    if (taken > 0) {
                        window.sfx.hurt();
                        this.camera.shake = 4;
                        this.spawnText(`-${taken}`, this.player.x, this.player.y - 0.7, '#fb923c', true);
                        this.spawnParticles(this.player.x, this.player.y, p.color, 6);
                    }
                    p.dead = true;
                }
            }
        }
        this.projectiles = this.projectiles.filter(p => !p.dead);

        // Process dead enemies & drops
        const survivors = [];
        for (const e of this.enemies) {
            if (e.dead) {
                if (e.hp <= 0) {
                    this.onEnemyKilled(e);
                }
            } else {
                survivors.push(e);
            }
        }
        this.enemies = survivors;

        // Update camera shake (respects settings toggle)
        if (!this.settings.shake) this.camera.shake = 0;

        // Ambient biome particles & campfire embers
        if (this.settings.particles) this.updateAmbientParticles(dt);
        else this.ambientParticles = [];

        // Region banner when crossing into a new vast biome
        const curBiome = this.world.getBiomeAt(this.player.x, this.player.y);
        if (curBiome !== this.currentBiomeId) {
            const firstLoad = this.currentBiomeId === null;
            this.currentBiomeId = curBiome;
            if (!firstLoad) this.showBiomeBanner(curBiome);
        }
        if (this.bannerTimer > 0) {
            this.bannerTimer -= dt;
            if (this.bannerTimer <= 0 && this.bannerEl) {
                this.bannerEl.classList.remove('show');
            }
        }

        // Update Loot Drops
        for (const d of this.drops) {
            if (d.update(dt, this.player)) {
                this.player.addItem(d.itemId, d.count);
                window.sfx.pickup();
                const name = this.items[d.itemId]?.name || d.itemId;
                this.spawnText(`+${d.count} ${name}`, this.player.x, this.player.y - 0.85, '#fde047', false);
                d.dead = true;
                this.renderHotbar();
                if (this.craftingOpen) this.renderCraftingPanel();
            }
        }
        this.drops = this.drops.filter(d => !d.dead);

        // Update Particles & Floating Text
        for (const pt of this.particles) {
            pt.life -= dt;
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.vy += 4.5 * dt;
        }
        if (this.hitstopTimer > 0) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
            return;
        }
        this._pollGamepad();
        if (this.pack) this.pack.update(dt);
        if (this.wildlife) this.wildlife.update(dt, this.player, this.world);
        if (this.spikeTrapCd > 0) this.spikeTrapCd -= dt;
        const underTile = this.world.getTile(this.player.x, this.player.y);
        if (underTile && underTile.obj === 'spike_trap' && this.spikeTrapCd <= 0 && !this.player.dead) {
            this.spikeTrapCd = 1.1;
            this.lastDeathCause = 'Impaled by a Dungeon Spike Trap';
            const st = this.player.takeDamage(12);
            if (st > 0) {
                window.sfx.hurt();
                this.spawnText(`-${st} SPIKE!`, this.player.x, this.player.y - 0.8, '#ef4444', true);
            }
        }
        if (this.player.dead && !this._deathHandled) {
            this._deathHandled = true;
            window.sfx.death();
            let note = '';
            const dx = Math.floor(this.player.x);
            const dy = Math.floor(this.player.y);
            if (this.player.mode === 'hardcore') {
                note = 'HARDCORE MODE: Your world has ended and will reset on restart.';
            } else if (!this.settings.keepInventory && this.player.mode !== 'creative') {
                const entries = Object.entries(this.player.inventory);
                if (entries.length > 0) {
                    const graveKey = `${dx},${dy}`;
                    const graveItems = {};
                    for (const [id, count] of entries) {
                        if (count > 0) graveItems[id] = count;
                    }
                    this.world.setTile(dx, dy, { obj: 'gravestone' });
                    this.world.chests.set(graveKey, graveItems);
                    this.waypoints = this.waypoints.filter(w => w.name !== 'Death Grave');
                    this.addWaypoint('Death Grave', dx, dy, '#ef4444');
                    this.player.inventory = {};
                    this.player.hotbar = new Array(9).fill(null);
                    this.player.equippedArmor = null;
                    this.renderHotbar();
                    note = `🪦 Your items are sealed inside a Death Grave at (${dx}, ${dy}). Follow the red waypoint to recover them!`;
                }
            } else {
                note = 'Keep Inventory preserved all of your gear.';
            }
            this.showDeathScreen(note);
        }
        this.particles = this.particles.filter(p => p.life > 0);
        if (this.particles.length > 300) this.particles.splice(0, this.particles.length - 300);
        for (const ft of this.floatingTexts) {
            ft.life -= dt;
            ft.y -= dt * 1.1;
        }
        this.floatingTexts = this.floatingTexts.filter(f => f.life > 0);
        for (const sw of this.shockwaves) {
            sw.life -= dt;
            sw.r += dt * sw.speed;
        }
        this.shockwaves = this.shockwaves.filter(s => s.life > 0);

        // Periodic UI updates & autosave
        if (window.Expansion300) window.Expansion300.update(this, dt);
        this.hudTimer -= dt;
        if (this.hudTimer <= 0) {
            this.hudTimer = 0.12;
            this.updateHUD();
        }
        this.minimapTimer -= dt;
        if (this.minimapTimer <= 0) {
            this.minimapTimer = 0.85;
            this.renderMinimap(false);
        }
        this.audioCtxTimer -= dt;
        if (this.audioCtxTimer <= 0) {
            this.audioCtxTimer = 0.5;
            const curTile = this.world && this.player ? this.world.getTile(this.player.x, this.player.y) : null;
            const hasBoss = this.enemies.some(e => !e.dead && e.isBoss);
            window.sfx.setContext({
                screen: this.running ? 'game' : 'title',
                biome: curTile ? curTile.biome : 'meadow',
                dimension: this.world ? this.world.dimension : 'overworld',
                isNight: this.isNight(),
                hasBoss,
                inWater: !!(this.player && this.player.inWater),
                weather: this.world && this.world.dimension === 'overworld' ? this.getEffectiveWeather(curTile?.biome) : 'clear'
            });
        }
        this.autoSaveTimer -= dt;
        if (this.autoSaveTimer <= 0) {
            this.autoSaveTimer = 10;
            this.saveGame(this.currentSlot, true);
        }
    }

    handleLeftAction(dt) {
        const sel = this.player.getSelectedItem();
        const aimDx = this.mouse.worldX - this.player.x;
        const aimDy = this.mouse.worldY - this.player.y;
        const aimAngle = Math.atan2(aimDy, aimDx);
        this.player.facingX = aimDx >= 0 ? 1 : -1;

        // 0. Fishing Rod cast / reel minigame!
        if (sel && sel.tool === 'rod') {
            if (this.player.attackCooldown > 0) return;
            this.player.attackCooldown = 0.35;
            if (this.fishingState) {
                if (this.fishingState.phase === 'bite') {
                    const r = Math.random();
                    const catchId = r < 0.17 ? 'sunken_crate' : (r < 0.35 ? 'golden_fish' : 'raw_fish');
                    this.player.addItem(catchId, 1);
                    if (this.pack) {
                        this.pack.fishStreak++;
                        this.pack.record('fish', 1);
                        if (this.pack.fishStreak >= 3) {
                            this.player.addItem('coin', 15);
                            this.toast(`🔥 ${this.pack.fishStreak}× Fishing Streak! (+15 Bonus Gold!)`);
                        }
                    }
                    window.sfx.levelUp();
                    this.spawnParticles(this.fishingState.x, this.fishingState.y, '#38bdf8', 12);
                    this.spawnText(`🎣 +1 ${this.items[catchId]?.name || catchId}!`, this.player.x, this.player.y - 0.9, '#38bdf8', true);
                    this.renderHotbar();
                } else {
                    window.sfx.splash();
                    this.toast('Reeled in early — wait for ! BITE !');
                }
                this.fishingState = null;
                return;
            }
            const tTile = this.world.getTile(this.mouse.tileX, this.mouse.tileY);
            if (tTile && (tTile.groundType === 'water' || tTile.groundType === 'deep_water') && distToPlayer <= 6.2) {
                this.fishingState = { x: this.mouse.tileX + 0.5, y: this.mouse.tileY + 0.5, phase: 'wait', timer: 2.0 + Math.random() * 2.8 };
                window.sfx.splash();
                this.spawnParticles(this.fishingState.x, this.fishingState.y, '#e0f2fe', 6);
                this.toast('🎣 Line cast! Wait for ! BITE ! then click again!');
            } else {
                this.toast('Aim at a water tile within reach to cast your Angler Rod.');
            }
            return;
        }

        // 1. Check if clicking an enemy or holding a ranged/magic weapon
        const clickedEnemy = this.enemies.find(e => !e.dead && Math.hypot(e.x - this.mouse.worldX, e.y - this.mouse.worldY) < 1.05 * e.scale);
        const distToPlayer = Math.hypot(aimDx, aimDy);

        if (sel && sel.weapon === 'yoyo') {
            if (this.player.attackCooldown <= 0) {
                this.player.attackCooldown = sel.cooldown || 0.28;
                const yDmg = Math.round(sel.damage * this.player.getDamageMultiplier(sel.id));
                this.yoyoState = { x: this.mouse.worldX, y: this.mouse.worldY, dmg: yDmg, life: 0.45, angle: 0, hitCd: 0 };
                window.sfx.swing();
            }
            return;
        }

        if (sel && sel.weapon === 'laser') {
            if (this.player.attackCooldown <= 0) {
                const cost = sel.manaCost || 6;
                if (this.player.mana >= cost) {
                    this.player.mana -= cost;
                    this.player.attackCooldown = sel.cooldown || 0.22;
                    const len = sel.range || 12;
                    const ex = this.player.x + Math.cos(aimAngle) * len;
                    const ey = this.player.y + Math.sin(aimAngle) * len;
                    this.beams.push({ x1: this.player.x, y1: this.player.y - 0.15, x2: ex, y2: ey, color: '#22d3ee', life: 0.14, maxLife: 0.14 });
                    window.sfx.magic();
                    const dmg = Math.round(sel.damage * this.player.getDamageMultiplier(sel.id));
                    for (const e of this.enemies) {
                        if (e.dead) continue;
                        const t = Math.max(0, Math.min(1, ((e.x - this.player.x) * Math.cos(aimAngle) + (e.y - this.player.y) * Math.sin(aimAngle)) / len));
                        const px = this.player.x + Math.cos(aimAngle) * len * t;
                        const py = this.player.y + Math.sin(aimAngle) * len * t;
                        if (Math.hypot(e.x - px, e.y - py) < e.radius + 0.55) {
                            this.damageEnemy(e, dmg, Math.cos(aimAngle), Math.sin(aimAngle), 2.5);
                        }
                    }
                }
            }
            return;
        }

        if (sel && sel.weapon === 'spellbook') {
            if (this.player.attackCooldown <= 0) {
                const cost = sel.manaCost || 10;
                if (this.player.mana >= cost) {
                    this.player.mana -= cost;
                    this.player.attackCooldown = sel.cooldown || 0.3;
                    window.sfx.magic();
                    const dmg = Math.round(sel.damage * this.player.getDamageMultiplier(sel.id));
                    for (let i = -1; i <= 1; i++) {
                        const a = aimAngle + i * 0.22;
                        this.projectiles.push(new window.Projectile(this.player.x, this.player.y - 0.1, Math.cos(a) * 10, Math.sin(a) * 10, dmg, true, '#fb923c', 0.25));
                    }
                }
            }
            return;
        }

        if (sel && sel.weapon === 'summon') {
            if (this.player.attackCooldown <= 0) {
                const cost = sel.manaCost || 18;
                if (this.player.mana >= cost) {
                    this.player.mana -= cost;
                    this.player.attackCooldown = sel.cooldown || 0.55;
                    const maxM = this.player.getMaxMinions();
                    if (this.minions.length >= maxM) this.minions.shift();
                    const mDmg = Math.round(sel.damage * (this.player.classId === 'summoner' ? 1.25 : 1.0) * this.player.getDamageMultiplier(sel.id));
                    this.minions.push(new window.Minion(sel.minionType || 'imp', this.player.x, this.player.y, mDmg));
                    window.sfx.levelUp();
                    this.toast(`Summoned ${sel.minionType === 'sprite' ? 'Star Sprite' : 'Bone Familiar'} (${this.minions.length}/${maxM})`);
                }
            }
            return;
        }

        if (sel && sel.weapon === 'ranged' && (clickedEnemy || !this.isMineableTile(this.mouse.tileX, this.mouse.tileY))) {
            if (this.player.attackCooldown <= 0) {
                if (!sel.ammo || (this.player.inventory[sel.ammo] || 0) > 0) {
                    if (sel.ammo) this.player.consumeItems({ [sel.ammo]: 1 });
                    this.player.attackCooldown = sel.cooldown || 0.4;
                    this.player.swingTimer = 0.16;
                    this.player.swingAngle = aimAngle;
                    window.sfx.bow();
                    this.projectiles.push(new window.Projectile(
                        this.player.x, this.player.y - 0.1,
                        Math.cos(aimAngle) * 12, Math.sin(aimAngle) * 12,
                        sel.damage, true, '#fde047', 0.2, 'icon_arrow'
                    ));
                    this.renderHotbar();
                } else {
                    this.toast('Out of Arrows! Craft more in Crafting [C].');
                    this.player.attackCooldown = 0.5;
                }
            }
            return;
        }

        if (sel && sel.weapon === 'magic' && (clickedEnemy || !this.isMineableTile(this.mouse.tileX, this.mouse.tileY))) {
            if (this.player.attackCooldown <= 0) {
                const cost = sel.manaCost || 8;
                if (this.player.mana >= cost) {
                    this.player.mana -= cost;
                    this.player.attackCooldown = sel.cooldown || 0.34;
                    this.player.swingTimer = 0.2;
                    this.player.swingAngle = aimAngle;
                    window.sfx.magic();
                    const color = sel.tint || '#38bdf8';
                    this.projectiles.push(new window.Projectile(
                        this.player.x, this.player.y - 0.1,
                        Math.cos(aimAngle) * 11, Math.sin(aimAngle) * 11,
                        sel.damage + Math.floor(this.player.level * 1.5), true, color, 0.28
                    ));
                    this.spawnParticles(this.player.x + Math.cos(aimAngle) * 0.5, this.player.y + Math.sin(aimAngle) * 0.5, color, 5);
                }
            }
            return;
        }

        // Melee swing (3-hit Combo + Dash-Strike bonus crit!)
        const hasNearbyEnemy = this.enemies.some(e => !e.dead && Math.hypot(e.x - this.player.x, e.y - this.player.y) < (sel?.range || 1.9) + e.radius);
        if (clickedEnemy || (hasNearbyEnemy && !this.isMineableTile(this.mouse.tileX, this.mouse.tileY)) || (sel?.weapon === 'melee' && !this.isMineableTile(this.mouse.tileX, this.mouse.tileY))) {
            if (this.player.attackCooldown <= 0) {
                const combo = this.player.comboStep || 0;
                const isFinisher = combo === 2;
                const dashBonus = this.player.dashStrikeTimer > 0;
                if (dashBonus) this.player.dashStrikeTimer = 0;
                const mult = (isFinisher ? 1.55 : (combo === 1 ? 1.15 : 1.0)) * (dashBonus ? 1.35 : 1.0);
                const dmg = Math.round(((sel?.damage || 7) + Math.floor(this.player.level * 1.2)) * this.player.getMeleeBonus() * mult);
                const range = (sel?.range || 1.75) + (isFinisher ? 0.85 : 0.35);
                this.player.attackCooldown = sel?.cooldown || (isFinisher ? 0.42 : 0.32);
                this.player.swingTimer = this.player.swingDuration;
                this.player.swingAngle = aimAngle;
                this.player.comboStep = (combo + 1) % 3;
                this.player.comboTimer = 0.95;
                window.sfx.swing();
                if (isFinisher) {
                    this.shockwaves.push({ x: this.player.x + Math.cos(aimAngle) * 0.7, y: this.player.y + Math.sin(aimAngle) * 0.7, r: 0.25, speed: 6.5, color: '#f97316', life: 0.22, maxLife: 0.22 });
                }

                let hit = false;
                for (const e of this.enemies) {
                    if (e.dead) continue;
                    const dx = e.x - this.player.x;
                    const dy = e.y - this.player.y;
                    const d = Math.hypot(dx, dy);
                    if (d <= range + e.radius) {
                        const aDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - aimAngle), Math.cos(Math.atan2(dy, dx) - aimAngle)));
                        if (aDiff < (isFinisher ? 1.85 : 1.25) || d < 1.05) {
                            this.damageEnemy(e, dmg, dx, dy, (sel?.knockback || 4.2) * (isFinisher ? 1.45 : 1.0), dashBonus);
                            hit = true;
                        }
                    }
                }
                if (hit) this.camera.shake = Math.max(this.camera.shake, isFinisher ? 5.2 : 3.2);
            }
            return;
        }

        // 2. Mine / Chop world tile within reach!
        if (distToPlayer <= 4.6) {
            this.mineTile(this.mouse.tileX, this.mouse.tileY, dt, sel);
        }
    }

    isMineableTile(tx, ty) {
        const tile = this.world.getTile(tx, ty);
        if (!tile) return false;
        if (tile.obj) return true;
        return ['wood_floor', 'stone_brick', 'bridge'].includes(tile.groundType);
    }

    getObjectMaterial(objId, def) {
        if (!def) return 'stone';
        const id = String(objId || '');
        if (def.kind === 'decor' || def.kind === 'plant' || def.isCrop || id.startsWith('bush') || id.startsWith('flower') || id.startsWith('mushroom') || id === 'grass_tuft') return 'grass';
        if (['crystal_node', 'amber_node', 'sapphire_node', 'ruby_node', 'corrupt_node', 'mythril_node', 'redstone_lamp_off', 'redstone_lamp_on', 'juicer', 'enchanting_table', 'essence_table'].includes(id)) return 'crystal';
        if (['bed', 'loom', 'spinning_wheel'].includes(id)) return 'cloth';
        if (['compost_bin'].includes(id)) return 'crate';
        if (['anvil', 'metal_smelter', 'redstone_piston_off', 'redstone_piston_on', 'sprinkler', 'gem_cutter', 'stone_breaker', 'redstone_lever_off', 'redstone_lever_on'].includes(id)) return 'metal';
        if (def.kind === 'tree' || def.kind === 'stump' || def.kind === 'door' || def.kind === 'fence' || ['loose_stick', 'torch', 'bonfire', 'wood_wall', 'chest', 'workbench', 'wood_table', 'rope_ladder', 'lumber_mill', 'grain_mill', 'food_processor'].includes(id)) return 'wood';
        if (def.tool === 'axe') return 'wood';
        return 'stone';
    }

    mineTile(tx, ty, dt, sel) {
        const tile = this.world.getTile(tx, ty);
        if (!tile) {
            this.mining.key = null;
            this.mining.progress = 0;
            return;
        }
        // Allow breaking player-placed floors when no object sits on top!
        if (!tile.obj && ['wood_floor', 'stone_brick', 'bridge'].includes(tile.groundType)) {
            const gt = tile.groundType;
            const drop = gt === 'bridge' ? 'wood_bridge' : (gt === 'stone_brick' ? 'stone_brick' : 'wood_plank');
            const needTool = gt === 'stone_brick' ? 'pickaxe' : 'axe';
            const hp = gt === 'stone_brick' ? 32 : 20;
            const key = `${tx},${ty}_floor`;
            if (this.mining.key !== key) this.mining = { key, tx, ty, progress: 0, maxHp: hp, shake: 0 };
            const match = sel && sel.tool === needTool;
            const speed = this.player.mode === 'creative' ? 999 : (match ? (sel.speed || 1) * 40 : 22);
            this.mining.progress += speed * dt;
            if (this.player.attackCooldown <= 0) {
                this.player.attackCooldown = 0.24;
                if (needTool === 'axe') window.sfx.chop(); else window.sfx.mine();
                this.spawnParticles(tx + 0.5, ty + 0.5, gt === 'stone_brick' ? '#cbd5e1' : '#b45309', 4);
            }
            if (this.mining.progress >= hp) {
                window.sfx.breakTile(needTool === 'axe' ? 'wood' : 'stone');
                this.drops.push(new window.LootDrop(drop, 1, tx + 0.5, ty + 0.5));
                if (gt === 'bridge') {
                    this.world.setTile(tx, ty, { ground: 'tile_water_0', groundType: 'water' });
                } else {
                    const biome = this.biomes[tile.biome] || this.biomes.meadow;
                    this.world.setTile(tx, ty, { ground: biome.groundSprites[0], groundType: tile.biome });
                }
                this.mining.key = null;
                this.mining.progress = 0;
            }
            return;
        }
        if (!tile.obj) {
            this.mining.key = null;
            this.mining.progress = 0;
            return;
        }
        const def = window.OBJECT_DEFS[tile.obj];
        if (!def) return;

        const key = `${tx},${ty}`;
        if (this.mining.key !== key) {
            this.mining = { key, tx, ty, progress: 0, maxHp: def.hp, shake: 0 };
        }

        // #15 Auto-Switch Best Tool from hotbar when mining/chopping!
        if (this.settings.autoTool !== false && def.tool && def.tool !== 'any' && (!sel || sel.tool !== def.tool)) {
            let bestSlot = -1;
            let bestPower = -1;
            for (let i = 0; i < 9; i++) {
                const hid = this.player.hotbar[i];
                const hItem = hid ? this.items[hid] : null;
                if (hItem && hItem.tool === def.tool && (this.player.inventory[hid] || 0) > 0) {
                    const p = hItem.power || 1;
                    if (p > bestPower) { bestPower = p; bestSlot = i; }
                }
            }
            if (bestSlot !== -1) {
                this.player.selectedSlot = bestSlot;
                sel = { id: this.player.hotbar[bestSlot], ...this.items[this.player.hotbar[bestSlot]] };
                this.renderHotbar();
            }
        }
        const matchesTool = def.tool === 'any' || (sel && sel.tool === def.tool);
        const power = this.player.mode === 'creative' ? 99 : ((sel && sel.tool === def.tool) ? (sel.power || 1) : 0);
        const minerPerk = 1 + ((this.mastery?.ranks?.miner || 0) * 0.18);
        const speed = (matchesTool ? ((sel?.speed || 1) * 32 * this.player.getMiningSpeedMultiplier(sel?.id)) : 14) * minerPerk;

        if (def.minPower > 0 && power < def.minPower) {
            if (this.player.attackCooldown <= 0) {
                this.toast(`Need a stronger ${def.tool} (Tier ${def.minPower}+) to mine this!`);
                this.player.attackCooldown = 0.9;
                window.sfx.mine();
            }
            return;
        }

        this.mining.progress += speed * dt;
        this.mining.shake = 0.12;

        const mat = this.getObjectMaterial(tile.obj, def);
        if (this.player.attackCooldown <= 0) {
            this.player.attackCooldown = 0.24;
            this.player.swingTimer = 0.18;
            this.player.swingAngle = Math.atan2(ty + 0.5 - this.player.y, tx + 0.5 - this.player.x);
            window.sfx.hitMaterial(mat);
            const color = mat === 'wood' ? '#92400e' : (mat === 'grass' ? '#4d7c0f' : (mat === 'crystal' ? '#38bdf8' : (mat === 'cloth' ? '#fca5a5' : '#a8a29e')));
            this.spawnParticles(tx + 0.5, ty + 0.5, color, 4);
        }

        if (this.mining.progress >= def.hp) {
            // Destroyed! Drop items & chest contents
            if (this.pack && (def.kind === 'rock' || def.kind === 'ore')) this.pack.record('mines', 1);
            window.sfx.breakTile(mat);
            const brColor = mat === 'wood' ? '#92400e' : (mat === 'grass' ? '#4d7c0f' : (mat === 'crystal' ? '#7dd3fc' : '#d6d3d1'));
            this.spawnParticles(tx + 0.5, ty + 0.5, brColor, 10);

            if (def.isCrop) {
                const stage = this.world.getCropStage(tx, ty);
                if (stage >= 3) {
                    this.drops.push(new window.LootDrop('carrot', 2 + Math.floor(Math.random() * 2), tx + 0.5, ty + 0.5));
                    this.drops.push(new window.LootDrop('carrot_seed', 1 + Math.floor(Math.random() * 2), tx + 0.5, ty + 0.5));
                } else {
                    this.drops.push(new window.LootDrop('carrot_seed', 1, tx + 0.5, ty + 0.5));
                }
            } else if (def.requireToolForDrop && !matchesTool && this.player.mode !== 'creative') {
                // Classic Minecraft rule: breaking stone/coal without a pickaxe drops NOTHING!
                this.toast(`Need a ${def.tool.toUpperCase()} to harvest ${this.items[def.drop]?.name || def.drop}!`);
            } else {
                const [mn, mx] = def.dropCount || [1, 1];
                const fortune = (sel && this.player.enchantments[sel.id]?.fortune) || 0;
                const cnt = mn + Math.floor(Math.random() * (mx - mn + 1)) + fortune;
                this.drops.push(new window.LootDrop(def.drop, cnt, tx + 0.5, ty + 0.5));
                if (def.bonus && Math.random() < def.bonus.chance) {
                    this.drops.push(new window.LootDrop(def.bonus.item, 1, tx + 0.5, ty + 0.5));
                }
            }

            if (def.kind === 'chest') {
                const contents = this.world.chests.get(key);
                if (contents) {
                    for (const [id, c] of Object.entries(contents)) {
                        this.drops.push(new window.LootDrop(id, c, tx + 0.5, ty + 0.5));
                    }
                    this.world.chests.delete(key);
                }
            }

            if (def.leaveStump) {
                this.world.setTile(tx, ty, { obj: 'stump' });
            } else {
                this.world.setTile(tx, ty, { obj: null });
            }
            this.mining.key = null;
            this.mining.progress = 0;
        }
    }

    handleRightClickAction() {
        if (!this.running || this.paused || this.player.dead) return;
        const sel = this.player.getSelectedItem();
        if (!sel) {
            this.tryInteract();
            return;
        }

        // Consume food
        if (sel.type === 'food') {
            this.player.health = Math.min(this.player.getEffectiveMaxHealth(), this.player.health + (sel.heal || 10));
            this.player.hunger = Math.min(this.player.maxHunger, this.player.hunger + (sel.hunger || 15));
            if (sel.mana) this.player.mana = Math.min(this.player.maxMana, this.player.mana + sel.mana);
            this.player.consumeItems({ [sel.id]: 1 });
            window.sfx.eat();
            this.spawnText(`+${sel.heal} HP`, this.player.x, this.player.y - 0.8, '#4ade80', false);
            this.renderHotbar();
            return;
        }

        // Utility Consumables: Sunken Crate, Mount Whistle, Wolf Collar
        if (sel.id === 'sunken_crate') {
            this.player.consumeItems({ sunken_crate: 1 });
            const loot = [
                ['coin', 18 + Math.floor(Math.random() * 28)],
                [Math.random() < 0.5 ? 'iron_ore' : 'gold_ore', 3 + Math.floor(Math.random() * 4)],
                [Math.random() < 0.5 ? 'health_potion' : 'mana_potion', 1]
            ];
            for (const [lid, cnt] of loot) this.player.addItem(lid, cnt);
            window.sfx.chestOpen();
            this.toast(`📦 Opened Sunken Crate! Got ${loot.map(([l, c]) => `+${c} ${this.items[l]?.name || l}`).join(', ')}`);
            this.renderHotbar();
            return;
        }
        if (sel.id === 'mount_whistle') {
            this.player.mounted = !this.player.mounted;
            window.sfx.levelUp();
            this.toast(this.player.mounted ? '🐎 Mounted Meadow Steed! (+65% Speed)' : 'Dismounted Meadow Steed.');
            this.spawnParticles(this.player.x, this.player.y, '#fef3c7', 8);
            return;
        }
        if (sel.id === 'wolf_collar') {
            this.player.hasWolf = !this.player.hasWolf;
            this.wolfPos = { x: this.player.x - 1.1, y: this.player.y + 0.5, atkTimer: 0, facingX: 1 };
            window.sfx.pickup();
            this.toast(this.player.hasWolf ? '🐺 Forest Wolf companion summoned!' : 'Forest Wolf dismissed to camp.');
            this.spawnParticles(this.wolfPos.x, this.wolfPos.y, '#cbd5e1', 8);
            return;
        }
        if (sel.id === 'raft') {
            this.raftActive = !this.raftActive;
            window.sfx.splash();
            this.toast(this.raftActive ? '🛶 Oak Raft deployed! Faster ocean crossing!' : 'Oak Raft stowed.');
            return;
        }

        // Consume potion
        if (sel.type === 'potion') {
            if (sel.heal) {
                this.player.health = Math.min(this.player.maxHealth, this.player.health + sel.heal);
                this.spawnText(`+${sel.heal} HP`, this.player.x, this.player.y - 0.8, '#4ade80', true);
            }
            if (sel.mana) {
                this.player.mana = Math.min(this.player.maxMana, this.player.mana + sel.mana);
                this.spawnText(`+${sel.mana} MP`, this.player.x, this.player.y - 0.8, '#38bdf8', true);
            }
            if (sel.buff === 'ironskin') {
                this.player.ironskinTimer = sel.duration || 60;
                this.toast('Stoneguard Tonic active! (+8 DEF)');
            }
            if (sel.buff === 'heat_resist') {
                this.player.heatResistTimer = sel.duration || 120;
                this.toast('❄ Glacier Mint Shake! Heat Resistance active (2m)!');
            }
            if (sel.buff === 'cold_resist') {
                this.player.coldResistTimer = sel.duration || 120;
                this.toast('🔥 Spicy Burger! Cold Resistance active (2m)!');
            }
            if (sel.buff === 'speed') {
                this.player.speedBuffTimer = sel.duration || 45;
                this.toast('Swiftness active! (+35% Speed)');
            }
            this.player.consumeItems({ [sel.id]: 1 });
            window.sfx.pickup();
            this.renderHotbar();
            return;
        }

        // Summon Terraria-style Boss!
        if (sel.type === 'summon' && sel.summonBoss) {
            if (this.enemies.some(e => e.isBoss)) {
                this.toast('A Boss is already awakened!');
                return;
            }
            const bdef = this.mobDefs[sel.summonBoss];
            if (bdef) {
                const a = Math.random() * Math.PI * 2;
                const bx = this.player.x + Math.cos(a) * 9;
                const by = this.player.y + Math.sin(a) * 9;
                this.enemies.push(new window.Enemy(sel.summonBoss, bdef, bx, by));
                this.player.consumeItems({ [sel.id]: 1 });
                window.sfx.bossRoar();
                this.camera.shake = 10;
                this.toast(`⚠ ${bdef.name} has awoken! ⚠`);
                this.renderHotbar();
            }
            return;
        }

        // Event Summoners (Blood Moon, Solar Eclipse, Goblin Raid)
        if (sel.type === 'event' && sel.triggerEvent) {
            this.startEvent(sel.triggerEvent);
            if (this.player.mode !== 'creative') this.player.consumeItems({ [sel.id]: 1 });
            this.renderHotbar();
            return;
        }

        // Vehicle spawning & Blueprint Kit
        if (sel.type === 'vehicle' && sel.vehicleType) {
            const v = new window.Vehicle(sel.vehicleType, this.player.x + 1.2, this.player.y);
            this.vehicles.push(v);
            if (this.player.mode !== 'creative') this.player.consumeItems({ [sel.id]: 1 });
            window.sfx.place();
            this.toast(`Deployed ${sel.name}! Press [V] to drive / fly!`);
            this.renderHotbar();
            return;
        }
        if (sel.type === 'utility' && sel.utility === 'blueprint') {
            this.togglePanel('blueprint');
            return;
        }

        // Utility items (Grappling Hook, Firework Rocket, Power Cell, Purification Powder)
        if (sel.type === 'utility') {
            if (sel.utility === 'hook') { this.fireGrapplingHook(); return; }
            if (sel.utility === 'fish') { if (window.Expansion300) window.Expansion300.castFishingRod(this); return; }
            if (sel.utility === 'firework') { this.fireFireworkBoost(); return; }
            if (sel.utility === 'recall') {
                if (this.world.dimension !== 'overworld') this.world.switchDimension('overworld');
                if (this.player.bedPos && this.world.getTile(this.player.bedPos.tx, this.player.bedPos.ty)?.obj === 'bed') {
                    this.player.x = this.player.bedPos.tx + 0.5;
                    this.player.y = this.player.bedPos.ty + 1.1;
                } else {
                    this.player.x = 0.5;
                    this.player.y = 1.6;
                }
                this.camera.x = this.player.x;
                this.camera.y = this.player.y;
                window.sfx.portal();
                this.spawnParticles(this.player.x, this.player.y, '#60a5fa', 24);
                this.toast('🪞 Recalled home!');
                this.renderMinimap(true);
                this.updateHUD();
                return;
            }
            if (sel.utility === 'powercell') {
                if (this.activeVehicle) {
                    this.activeVehicle.thrustTimer = 6.0;
                    if (this.player.mode !== 'creative') this.player.consumeItems({ [sel.id]: 1 });
                    window.sfx.levelUp();
                    this.toast('⚡ Power Cell loaded! Supercharged vehicle thrust (6s)!');
                    this.renderHotbar();
                } else {
                    this.toast('Mount a vehicle [V] to load a Power Cell!');
                }
                return;
            }
            if (sel.utility === 'purify') {
                let cleaned = 0;
                for (let dy = -3; dy <= 3; dy++) {
                    for (let dx = -3; dx <= 3; dx++) {
                        const t = this.world.getTile(Math.floor(this.player.x) + dx, Math.floor(this.player.y) + dy);
                        if (t && t.groundType === 'corruption') {
                            this.world.setTile(t.tx, t.ty, { ground: 'tile_grass_0', groundType: 'meadow' });
                            cleaned++;
                        }
                    }
                }
                if (this.player.mode !== 'creative') this.player.consumeItems({ [sel.id]: 1 });
                this.spawnParticles(this.player.x, this.player.y, '#67e8f9', 14);
                this.toast(cleaned > 0 ? `Purified ${cleaned} corrupted tiles!` : 'Scattered Purification Powder!');
                this.renderHotbar();
                return;
            }
        }

        // Equip armor, accessory, or charm directly
        if (sel.type === 'armor') {
            this.player.equippedArmor = sel.id;
            this.toast(`Equipped ${this.player.getDisplayName(sel.id)}! (+${sel.defense} DEF)`);
            window.sfx.place();
            this.renderHotbar();
            return;
        }
        if (sel.type === 'accessory') {
            this.equipAccessory(sel.id);
            return;
        }
        if (sel.type === 'charm') {
            this.equipCharm(sel.id);
            return;
        }

        // Place block / floor / station / seed!
        if (sel.type === 'placeable') {
            const tx = this.mouse.tileX;
            const ty = this.mouse.tileY;
            if (Math.hypot(tx + 0.5 - this.player.x, ty + 0.5 - this.player.y) > 5.0) {
                this.toast('Too far away to place.');
                return;
            }
            const tile = this.world.getTile(tx, ty);
            if (!tile) return;

            if (sel.placeGround) {
                if (sel.placeGround === 'bridge' && tile.groundType !== 'water' && tile.groundType !== 'deep_water') {
                    this.toast('Place Wood Bridges on water tiles!');
                    return;
                }
                const gSprite = sel.placeGround === 'wood_floor' ? 'tile_wood_floor'
                    : (sel.placeGround === 'bridge' ? 'tile_wood_bridge' : 'tile_brick_0');
                this.world.setTile(tx, ty, { ground: gSprite, groundType: sel.placeGround });
                this.player.consumeItems({ [sel.id]: 1 });
                window.sfx.place();
                this.renderHotbar();
                return;
            }

            if (sel.placeObj) {
                if (tile.obj) {
                    this.tryInteract();
                    return;
                }
                if (tile.groundType === 'water' || tile.groundType === 'deep_water') {
                    this.toast('Cannot build on water. Place a Wood Bridge first!');
                    return;
                }
                const def = window.OBJECT_DEFS[sel.placeObj];
                if (def && def.solid && Math.hypot(tx + 0.5 - this.player.x, ty + 0.5 - this.player.y) < 0.72) {
                    this.toast('Too close to player!');
                    return;
                }
                this.world.setTile(tx, ty, { obj: sel.placeObj });
                if (sel.placeObj === 'chest') {
                    this.world.chests.set(`${tx},${ty}`, {});
                }
                this.player.consumeItems({ [sel.id]: 1 });
                window.sfx.place();
                this.spawnParticles(tx + 0.5, ty + 0.5, '#fef08a', 5);
                this.renderHotbar();
                if (this.craftingOpen) this.renderCraftingPanel();
                return;
            }
        }

        // Default fallback: try interacting with nearby tile/NPC
        this.tryInteract();
    }

    tryInteract() {
        // 1. Check nearby friendly NPC
        const npc = this.npcs.find(n => Math.hypot(n.x - this.player.x, n.y - this.player.y) < 2.4);
        if (npc) {
            this.activeNPC = npc;
            this.togglePanel('npc');
            return;
        }

        // 2. Check hovered or adjacent interactive tile
        const candidates = [
            [this.mouse.tileX, this.mouse.tileY],
            [Math.floor(this.player.x), Math.floor(this.player.y)],
            [Math.floor(this.player.x) + this.player.facingX, Math.floor(this.player.y)],
            [Math.floor(this.player.x), Math.floor(this.player.y) - 1],
            [Math.floor(this.player.x), Math.floor(this.player.y) + 1]
        ];
        for (const [tx, ty] of candidates) {
            if (Math.hypot(tx + 0.5 - this.player.x, ty + 0.5 - this.player.y) > 3.5) continue;
            const tile = this.world.getTile(tx, ty);
            if (!tile || !tile.obj) continue;
            const def = window.OBJECT_DEFS[tile.obj];
            if (!def) continue;

            if (def.interact === 'toggle_door') {
                const next = tile.obj === 'door_closed' ? 'door_open' : 'door_closed';
                this.world.setTile(tx, ty, { obj: next });
                window.sfx.door(next === 'door_open');
                return;
            }
            if (def.interact === 'chest') {
                this.activeChestKey = `${tx},${ty}`;
                if (!this.world.chests.has(this.activeChestKey)) {
                    const init = {};
                    if (this.world.dimension === 'cave') {
                        init.coin = 20 + Math.floor(Math.random() * 35);
                        init.gold_ore = 3 + Math.floor(Math.random() * 5);
                        init.crystal = 1 + Math.floor(Math.random() * 3);
                        init.health_potion = 2;
                    }
                    this.world.chests.set(this.activeChestKey, init);
                }
                window.sfx.chestOpen();
                this.togglePanel('chest');
                return;
            }
            if (def.interact === 'grave') {
                const gk = `${tx},${ty}`;
                const loot = this.world.chests.get(gk) || {};
                let total = 0;
                for (const [lid, cnt] of Object.entries(loot)) {
                    if (cnt > 0) { this.player.addItem(lid, cnt); total += cnt; }
                }
                this.world.chests.delete(gk);
                this.world.setTile(tx, ty, { obj: null });
                this.waypoints = this.waypoints.filter(w => w.name !== 'Death Grave');
                window.sfx.levelUp();
                this.toast(`🪦 Recovered ${total} items from your Death Grave!`);
                this.renderHotbar();
                this.renderMinimap();
                return;
            }
            if (def.interact === 'enter_cave') {
                if (this.pack) this.pack.record('caves', 1);
                this.caveReturnPos = { x: this.player.x, y: this.player.y, dim: this.world.dimension };
                this.enemies = [];
                this.projectiles = [];
                this.world.switchDimension('cave');
                this.player.x = 0.5;
                this.player.y = 1.6;
                this.camera.x = this.player.x;
                this.camera.y = this.player.y;
                window.sfx.portal();
                this.toast('⛏ Entered Underground Cave! Watch out for monsters — use Surface Ladder at (0,0) to exit.');
                // Spawn an initial cave pack at a safe distance so caves feel alive & dangerous!
                if (this.rules.difficulty !== 'peaceful') {
                    const caveMobs = ['skeleton', 'skel_rogue', 'skel_warrior', 'creeper_imp'];
                    for (let i = 0; i < 3; i++) {
                        const a = (Math.PI * 2 * i) / 3 + Math.random() * 0.6;
                        const mx = 0.5 + Math.cos(a) * (10 + Math.random() * 5);
                        const my = 1.6 + Math.sin(a) * (10 + Math.random() * 5);
                        const mid = caveMobs[Math.floor(Math.random() * caveMobs.length)];
                        if (!this.world.isSolid(mx, my) && this.mobDefs[mid]) {
                            this.enemies.push(new window.Enemy(mid, this.mobDefs[mid], mx, my, { hpMult: 1.45, dmgMult: 1.25, xpMult: 1.65 }));
                        }
                    }
                }
                this.renderMinimap();
                this.updateHUD();
                return;
            }
            if (def.interact === 'exit_cave') {
                const ret = this.caveReturnPos || { x: 0.5, y: 1.6, dim: 'overworld' };
                this.enemies = [];
                this.projectiles = [];
                this.world.switchDimension(ret.dim || 'overworld');
                this.player.x = ret.x;
                this.player.y = ret.y;
                this.camera.x = ret.x;
                this.camera.y = ret.y;
                window.sfx.portal();
                this.toast('☀ Climbed back out to the surface!');
                this.renderMinimap();
                this.updateHUD();
                return;
            }
            if (def.interact === 'edit_sign') {
                this.editingSignKey = `${tx},${ty}`;
                const inp = document.getElementById('signTextInput');
                const d = this.world.deltas.get(this.editingSignKey) || {};
                if (inp) inp.value = d.signText || '';
                this.togglePanel('sign');
                setTimeout(() => { if (inp) inp.focus(); }, 30);
                return;
            }
            if (def.interact === 'toggle_lever') {
                const next = tile.obj === 'redstone_lever_off' ? 'redstone_lever_on' : 'redstone_lever_off';
                this.world.setTile(tx, ty, { obj: next });
                this.redstone.propagate(this.world, tx, ty);
                window.sfx.lever(next.endsWith('on'));
                this.toast(`Circuit Lever: ${next.endsWith('on') ? 'ON (Powered!)' : 'OFF'}`);
                return;
            }
            if (def.interact === 'enchant') {
                this.togglePanel('enchant');
                return;
            }
            if (def.interact === 'portal_nether') {
                this.travelDimension(this.world.dimension === 'nether' ? 'overworld' : 'nether');
                return;
            }
            if (def.interact === 'village') {
                const vInfo = window.computeVillageLevel(this.world, tx, ty);
                this.toast(`🏘 Village Level ${vInfo.level} (Score ${vInfo.score} · Beds:${vInfo.beds} Stations:${vInfo.stations} Walls:${vInfo.walls})`);
                return;
            }
            if (def.interact === 'portal_end') {
                this.travelDimension(this.world.dimension === 'end' ? 'overworld' : 'end');
                return;
            }
            if (def.interact === 'bed') {
                const prevX = this.player.x;
                const prevY = this.player.y;
                const candidates = [
                    [tx + 0.5, ty + 1.25],
                    [tx - 0.35, ty + 0.55],
                    [tx + 1.35, ty + 0.55],
                    [tx + 0.5, ty - 0.35],
                    [prevX, prevY]
                ];
                let wakeX = prevX, wakeY = prevY;
                for (const [cx, cy] of candidates) {
                    if (!this.player._collides(cx, cy, this.world)) {
                        wakeX = cx;
                        wakeY = cy;
                        break;
                    }
                }
                this.player.bedPos = { tx, ty };
                this.player.spawnX = wakeX;
                this.player.spawnY = wakeY;
                this.player.x = tx + 0.5;
                this.player.y = ty + 0.55;
                this.player.health = this.player.getEffectiveMaxHealth();
                this.player.mana = this.player.maxMana;
                window.sfx.sleep();
                this.sleepAnim = {
                    timer: 0,
                    duration: this.isNight() ? 2.4 : 1.5,
                    x: tx + 0.5,
                    y: ty + 0.35,
                    wakeX,
                    wakeY,
                    skippedNight: this.isNight()
                };
                return;
            }
            if (def.quickGrab) {
                const [mn, mx] = def.dropCount || [1, 1];
                const cnt = mn + Math.floor(Math.random() * (mx - mn + 1));
                this.player.addItem(def.drop, cnt);
                window.sfx.pickup();
                this.spawnText(`+${cnt} ${this.items[def.drop]?.name || def.drop}`, tx + 0.5, ty, '#fde047', false);
                this.world.setTile(tx, ty, { obj: null });
                this.renderHotbar();
                if (this.craftingOpen) this.renderCraftingPanel();
                return;
            }
            if (def.station) {
                this.craftingOpen = false;
                const cd = document.getElementById('craftingDrawer');
                if (cd) cd.classList.add('hidden');
                this.activeStationId = def.station;
                this.wbTab = 'recipes';
                this.wbCat = 'all';
                this.wbSelectedRecipeId = null;
                this.togglePanel('station');
                return;
            }
        }
    }

    damageEnemy(e, rawDmg, dx, dy, kb, forceCrit = false) {
        const crit = forceCrit || Math.random() < this.player.getCritChance();
        const dmg = crit ? Math.round(rawDmg * 1.65) : rawDmg;
        const len = Math.hypot(dx, dy) || 1;
        e.takeDamage(dmg, dx / len, dy / len, kb);
        window.sfx.hit();
        this.spawnText(forceCrit ? `⚡${dmg}!` : (crit ? `${dmg}!` : `${dmg}`), e.x, e.y - 0.7 * e.scale, forceCrit ? '#38bdf8' : (crit ? '#fde047' : '#ffffff'), crit);
        this.spawnParticles(e.x, e.y, forceCrit ? '#38bdf8' : (crit ? '#fde047' : '#ef4444'), crit ? 10 : 5);
        if (crit) {
            this.hitstopTimer = 0.028; // #5 Crisp impact hitstop freeze on crits!
            this.shockwaves.push({ x: e.x, y: e.y, r: 0.2, speed: 5.5, color: forceCrit ? '#38bdf8' : '#fde047', life: 0.28, maxLife: 0.28 });
        }
    }

    onEnemyKilled(e) {
        const xpGain = e.xpReward || e.def.xp || 15;
        if (this.pack) {
            this.pack.record('kills', 1);
            if (e.isChampion) {
                this.pack.record('champions', 1);
                this.drops.push(new window.LootDrop('coin', 35, e.x, e.y));
            }
        }
        const leveled = this.player.addXP(xpGain);
        const essGain = Math.max(4, Math.round(xpGain * 0.45));
        this.player.essence = (this.player.essence || 0) + essGain;
        this.spawnParticles(e.x, e.y, e.isBoss ? '#facc15' : '#94a3b8', e.isBoss ? 28 : 12);
        if (leveled) {
            this.mastery.points = (this.mastery.points || 0) + 1;
            window.sfx.levelUp();
            this.toast(`LEVEL UP! Level ${this.player.level} (+1 Mastery Point [K]!)`);
            this.spawnText('LEVEL UP!', this.player.x, this.player.y - 1.2, '#4ade80', true);
        }
        if (e.isBoss) {
            window.sfx.levelUp();
            this.toast(`★ DEFEATED ${e.name}! ★`);
            if (!this.defeatedBosses.includes(e.typeId)) this.defeatedBosses.push(e.typeId);
            const trophyMap = {
                forest_sentinel: 'trophy_sentinel',
                orc_warlord: 'trophy_warlord',
                wall_of_flesh: 'trophy_colossus',
                skeletal_lich: 'trophy_lich',
                ender_dragon: 'trophy_wyrm',
                storm_king: 'trophy_tempest'
            };
            const tr = trophyMap[e.typeId];
            if (tr) {
                this.drops.push(new window.LootDrop(tr, 1, e.x, e.y));
                this.toast(`🏆 Claimed ${this.items[tr]?.name || tr}! Place it at base for a passive aura!`);
            }
            if (e.def.triggersHardmode && !this.world.hardmode) {
                this.world.hardmode = true;
                window.sfx.bossRoar();
                this.toast('⚠ THE WORLD ASCENDS — ASCENDED ERA HAS BEGUN! Aetherium & Blight unlocked!');
            }
        }
        const sel = this.player.getSelectedItemId();
        if (sel && this.player.enchantments[sel]?.lifesteal) {
            this.player.health = Math.min(this.player.maxHealth, this.player.health + this.player.enchantments[sel].lifesteal);
        }
        if (this.activeEvent && this.activeEvent.type === 'raid') {
            this.activeEvent.killsNeeded--;
            if (this.activeEvent.killsNeeded <= 0) {
                this.activeEvent = null;
                this.player.addItem('coin', 120);
                this.player.addItem('mythril_bar', 2);
                window.sfx.levelUp();
                this.toast('★ RAID DEFEATED! Earned 120 Gold & 2 Aetherium Bars! ★');
            }
        }
        for (const d of (e.def.drops || [])) {
            if (Math.random() <= d.chance) {
                const cnt = d.min + Math.floor(Math.random() * (d.max - d.min + 1));
                this.drops.push(new window.LootDrop(d.item, cnt, e.x, e.y));
            }
        }
    }

    trySpawnMob() {
        if (this.rules.difficulty === 'peaceful') return;
        const inCave = this.world.dimension === 'cave';
        const allowDay = inCave
            || this.activeEvent?.type === 'blood_moon'
            || this.activeEvent?.type === 'solar_eclipse'
            || this.world.dimension === 'nether'
            || this.world.dimension === 'end';
        if (!this.isNight() && !allowDay) return;
        const biomeId = this.world.getBiomeAt(this.player.x, this.player.y);
        const biome = this.biomes[biomeId] || this.biomes.meadow;
        const pool = inCave
            ? ['skeleton', 'skel_rogue', 'skel_warrior', 'creeper_imp', 'skel_mage']
            : (this.isNight() ? biome.nightMobs : biome.dayMobs);
        if (!pool || pool.length === 0) return;

        const a = Math.random() * Math.PI * 2;
        const dist = inCave ? (9 + Math.random() * 7) : (13 + Math.random() * 8);
        const sx = this.player.x + Math.cos(a) * dist;
        const sy = this.player.y + Math.sin(a) * dist;
        if (this.world.isSolid(sx, sy)) return;

        // Don't spawn right next to a bright bonfire!
        for (let dy = -4; dy <= 4; dy++) {
            for (let dx = -4; dx <= 4; dx++) {
                const t = this.world.getTile(sx + dx, sy + dy);
                if (t && t.obj === 'bonfire') return;
            }
        }
        const mobId = pool[Math.floor(Math.random() * pool.length)];
        const def = this.mobDefs[mobId];
        if (def) {
            const diffBoost = this.rules.difficulty === 'hard' ? 1.35 : 1.0;
            const mult = inCave
                ? { hpMult: 1.45 * diffBoost, dmgMult: 1.25 * diffBoost, xpMult: 1.65 * diffBoost }
                : {
                    hpMult: (biome.hpMult || 1.0) * diffBoost,
                    dmgMult: (biome.dmgMult || 1.0) * diffBoost,
                    xpMult: (biome.xpMult || 1.0) * diffBoost
                };
            const ne = new window.Enemy(mobId, def, sx, sy, mult);
            if (this.pack) this.pack.maybeMakeChampion(ne);
            this.enemies.push(ne);
        }
    }

    spawnParticles(wx, wy, color, count = 6) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 1.2 + Math.random() * 3.0;
            this.particles.push({
                x: wx, y: wy,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - 1.5,
                color,
                size: 2 + Math.random() * 3,
                life: 0.28 + Math.random() * 0.25
            });
        }
    }

    spawnText(text, wx, wy, color = '#fff', big = false) {
        this.floatingTexts.push({ text, x: wx, y: wy, color, big, life: 0.9 });
    }

    toast(msg) {
        const box = document.getElementById('toastBox');
        if (!box) return;
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = msg;
        box.appendChild(el);
        setTimeout(() => { el.classList.add('fade'); setTimeout(() => el.remove(), 350); }, 3200);
    }

    // ============ Creative Command Console [T] ============
    toggleCommandConsole() {
        const el = document.getElementById('cmdConsole');
        if (!el) return;
        if (this.player?.mode !== 'creative') {
            el.classList.add('hidden');
            this.toast('Commands are only available in Creative mode!');
            return;
        }
        const inp = document.getElementById('cmdInput');
        if (!inp._cmdBound) {
            inp.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    const res = this.runCommand(inp.value);
                    inp.value = '';
                    if (res === 'close') el.classList.add('hidden');
                    else inp.focus();
                } else if (e.key === 'Tab') {
                    e.preventDefault();
                    const v = inp.value.trim().toLowerCase();
                    if (v.startsWith('find ')) {
                        const part = v.slice(5);
                        const places = ['mountains', 'snowpass', 'grotto', 'quarry', 'inn', 'farm', 'cabin', 'desert', 'meadow', 'forest', 'jungle', 'mushroom'];
                        const match = places.find(p => p.startsWith(part));
                        if (match) inp.value = `find ${match}`;
                    }
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    el.classList.add('hidden');
                }
            });
            inp._cmdBound = true;
        }
        if (el.classList.contains('hidden')) {
            el.classList.remove('hidden');
            this.cmdMsg('Creative console — type a command, Enter to run:\n  tp <x> <y> · find <place> · list · help');
            inp.value = '';
            inp.focus();
        } else {
            el.classList.add('hidden');
            inp.blur();
        }
    }

    cmdMsg(text, kind) {
        const r = document.getElementById('cmdResult');
        if (!r) return;
        r.textContent = text;
        r.style.color = kind === 'ok' ? '#4ade80' : kind === 'err' ? '#f87171' : '#cbd5e1';
    }

    runCommand(raw) {
        if (this.player?.mode !== 'creative') {
            this.cmdMsg('Commands are disabled in Survival & Hardcore modes.', 'err');
            return 'close';
        }
        const parts = raw.trim().split(/\s+/);
        const cmd = (parts[0] || '').toLowerCase();
        const p = this.player, w = this.world;
        switch (cmd) {
            case 'help': {
                this.cmdMsg(
                    'Commands:\n' +
                    '  tp <x> <y>        — teleport to tile coordinates\n' +
                    '  find <place>      — warp to nearest: snowpass · grotto · quarry · mountain · desert · meadow · forest · inn · farm · cabin\n' +
                    '  list              — show formations around you\n' +
                    '  close             — hide this console', 'ok');
                return 'keep';
            }
            case 'tp': {
                const x = parseFloat(parts[1]), y = parseFloat(parts[2]);
                if (isNaN(x) || isNaN(y)) { this.cmdMsg('usage: tp <x> <y>  (tile coordinates)', 'err'); return 'keep'; }
                p.x = x; p.y = y;
                this.toast(`Teleported to ${x}, ${y}`);
                this.cmdMsg(`✓ teleported to ${x}, ${y}`, 'ok');
                return 'close';
            }
            case 'find': {
                const place = (parts[1] || '').toLowerCase();
                const found = this.findLandmark(place);
                if (!found) return 'keep';
                p.x = found.tx; p.y = found.ty;
                this.toast(`Warp: ${found.label} @ ${found.tx}, ${found.ty}`);
                this.cmdMsg(`✓ ${found.label} found ${Math.round(found.dist)} tiles away — teleported`, 'ok');
                return 'close';
            }
            case 'list': {
                const rows = this.listNearbyFormations(5);
                this.cmdMsg(rows, 'ok');
                return 'keep';
            }
            case 'close':
            case 'exit':
                return 'close';
            default:
                this.cmdMsg(`unknown command "${cmd}" — type help`, 'err');
                return 'keep';
        }
    }

    // Classify what landmark (if any) a chunk receives, mirroring _generateChunkStructures priority
    classifyChunk(cx, cy) {
        const w = this.world;
        const roll = w.noise.hash2(cx, cy, 4099);
        const hillRoll = w.noise.hash2(cx, cy, 5581);
        const biome = w.getBiomeAt(cx * 16 + 8, cy * 16 + 8);
        if (cx === 0 && cy === 0) return { type: 'spawn', label: '🏕 Spawn (Maya the Guide)', roll, biome };
        if (Math.hypot(cx * 16, cy * 16) > 30 && roll > 0.72) {
            if (biome === 'snow') return { type: 'snowpass', label: '❄ Alpine Snow Pass', roll, biome };
            if (biome === 'highlands') return { type: 'grotto', label: '⛰ Mountain Cave Grotto', roll, biome };
        }
        if (biome === 'mountains' && Math.hypot(cx * 16, cy * 16) > 20 && hillRoll > 0.25) {
            return { type: 'mountains', label: '⛰ Granite Mountain Peak', roll, biome };
        }
        if (['mountains', 'highlands', 'desert', 'snow'].includes(biome) && roll >= 0.89) return { type: 'quarry', label: '⛏ Enhanced Mountain Quarry', roll, biome };
        if (roll >= 0.78) {
            if (['meadow', 'forest'].includes(biome) && roll < 0.83) return { type: 'farm', label: '🌾 Farmstead', roll, biome };
            if (roll < 0.87 && this.isLandmarkNearWater(cx, cy)) return { type: 'cabin', label: '🛶 Riverside Cabin + Dock', roll, biome };
            if (roll >= 0.85) return { type: 'inn', label: '🍺 Grand Inn / Tavern', roll, biome };
            return { type: 'camp', label: '🏕 Wild Camp', roll, biome };
        }
        const bName = this.biomes[biome]?.name || biome;
        return { type: biome, label: `🌍 ${bName}`, roll, biome };
    }

    isLandmarkNearWater(cx, cy) {
        const w = this.world;
        const X = cx * 16 + 8, Y = cy * 16 + 8;
        const isWater = (x, y) => w.getTile(x, y)?.groundType === 'water';
        return isWater(X, Y + 10) || isWater(X, Y - 10) || isWater(X + 10, Y) || isWater(X - 10, Y);
    }

    findLandmark(type) {
        const w = this.world, p = this.player;
        const aliases = {
            snowpass: 'snowpass', snow: 'snowpass', pass: 'snowpass',
            mountains: 'mountains', mountain: 'mountains', peak: 'mountains',
            grotto: 'grotto', cave: 'grotto', highlands: 'grotto',
            quarry: 'quarry', mine: 'quarry',
            inn: 'inn', tavern: 'inn', pub: 'inn',
            farm: 'farm', farmstead: 'farm',
            cabin: 'cabin', dock: 'cabin', riverside: 'cabin',
            desert: 'desert', meadow: 'meadow', forest: 'forest',
            jungle: 'jungle', autumn: 'autumn', lost_isles: 'lost_isles',
            swamp: 'swamp', sakura: 'sakura', volcanic: 'volcanic',
            mushroom: 'mushroom', mycelium: 'mushroom', corruption: 'corruption'
        };
        const want = aliases[type];
        if (!want) {
            this.cmdMsg(`unknown place "${type}".\ntry: mountains · snowpass · grotto · quarry · inn · farm · cabin · desert · meadow · forest · jungle · mushroom`, 'err');
            return null;
        }
        const pcx = Math.floor(p.x / 16), pcy = Math.floor(p.y / 16);
        const R = 40;
        const cands = [];
        for (let dx = -R; dx <= R; dx++) {
            for (let dy = -R; dy <= R; dy++) {
                const cx = pcx + dx, cy = pcy + dy;
                const info = this.classifyChunk(cx, cy);
                if (info.type !== want) continue;
                cands.push({ cx, cy, d: dx * dx + dy * dy, info });
            }
        }
        if (!cands.length) {
            this.cmdMsg(`no "${type}" found within ${R} chunks. Try a wider place or tp somewhere else first.`, 'err');
            return null;
        }
        cands.sort((a, b) => a.d - b.d);
        const best = cands[0];
        // Teleport target: formations sit at chunk-local offsets; land near their center
        const ox = best.cx * 16 + 4, oy = best.cy * 16 + 4;
        let tx = best.cx * 16 + 8, ty = best.cy * 16 + 8;
        if (best.info.type === 'farm') { tx = ox + 1; ty = oy + 1; }
        else if (best.info.type === 'cabin') { tx = ox + 3; ty = oy + 2; }
        else if (best.info.type === 'inn') { tx = ox + 3; ty = oy + 3; }
        else if (best.info.type === 'quarry') { tx = ox + 5; ty = oy + 4; }
        else if (best.info.type === 'snowpass') { tx = best.cx * 16 + 8; ty = best.cy * 16 + 8; }
        // Pre-generate the target chunk so structures exist
        w._getChunk(Math.floor(tx / 16), Math.floor(ty / 16));
        return { tx, ty, label: best.info.label, dist: Math.sqrt(best.d) * 16 };
    }

    listNearbyFormations(n) {
        const p = this.player;
        const pcx = Math.floor(p.x / 16), pcy = Math.floor(p.y / 16);
        const cands = [];
        for (let dx = -8; dx <= 8; dx++) {
            for (let dy = -8; dy <= 8; dy++) {
                const cx = pcx + dx, cy = pcy + dy;
                const info = this.classifyChunk(cx, cy);
                if (info.type === 'spawn') continue;
                cands.push({ dx, dy, cx, cy, info, d: dx * dx + dy * dy });
            }
        }
        cands.sort((a, b) => a.d - b.d);
        const rows = cands.slice(0, Math.max(n, 8)).map(c => {
            const where = c.dx === 0 && c.dy === 0 ? '@' : `${c.dx >= 0 ? '+' : ''}${c.dx},${c.dy >= 0 ? '+' : ''}${c.dy}`;
            return `${c.info.label}  chunk(${where})  tile(${c.cx * 16 + 8},${c.cy * 16 + 8})  roll=${c.info.roll.toFixed(2)}`;
        });
        if (!rows.length) return 'no landmarks nearby — travel further out!';
        return 'Nearby formations:\n' + rows.join('\n');
    }

    showBiomeBanner(biomeId) {
        const b = this.biomes[biomeId];
        if (!b) return;
        const el = document.getElementById('biomeBanner');
        if (!el) return;
        document.getElementById('biomeBannerName').textContent = b.name;
        document.getElementById('biomeBannerSub').textContent = b.subtitle || '';
        el.classList.add('show');
        this.bannerEl = el;
        this.bannerTimer = 3.6;
    }

    updateAmbientParticles(dt) {
        const biomeId = this.world.getBiomeAt(this.camera.x, this.camera.y);
        const biome = this.biomes[biomeId] || this.biomes.meadow;
        const mode = this.isNight() && (biomeId === 'meadow' || biomeId === 'forest') ? 'firefly' : (biome.ambient || 'pollen');

        const targetCount = mode === 'snow' ? 75 : (mode === 'leaf' ? 38 : (mode === 'dust' ? 42 : 34));
        if (this.ambientParticles.length < targetCount && Math.random() < 0.65) {
            const cw = this.canvas.width;
            const ch = this.canvas.height;
            this.ambientParticles.push({
                x: Math.random() * cw,
                y: mode === 'snow' || mode === 'leaf' ? -10 : Math.random() * ch,
                vx: mode === 'snow' ? -28 - Math.random() * 24 : (mode === 'dust' ? 35 + Math.random() * 30 : (mode === 'leaf' ? -18 + Math.random() * 36 : (Math.random() - 0.5) * 18)),
                vy: mode === 'snow' ? 32 + Math.random() * 35 : (mode === 'leaf' ? 22 + Math.random() * 24 : (Math.random() - 0.5) * 16),
                size: mode === 'leaf' ? 5 : (mode === 'snow' ? 2 + Math.random() * 2.5 : 2 + Math.random() * 2),
                color: mode === 'firefly' ? '#bef264' : (biome.ambientColor || '#fef08a'),
                life: 4 + Math.random() * 5,
                maxLife: 9,
                phase: Math.random() * Math.PI * 2,
                mode
            });
        }

        const cw = this.canvas.width;
        const ch = this.canvas.height;
        for (const p of this.ambientParticles) {
            p.life -= dt;
            p.phase += dt * 2.4;
            if (p.mode === 'leaf') {
                p.x += (p.vx + Math.sin(p.phase) * 28) * dt;
                p.y += p.vy * dt;
            } else if (p.mode === 'firefly') {
                p.x += (p.vx + Math.cos(p.phase * 0.8) * 14) * dt;
                p.y += (p.vy + Math.sin(p.phase) * 14) * dt;
            } else {
                p.x += p.vx * dt;
                p.y += p.vy * dt;
            }
            if (p.x < -20) p.x = cw + 15;
            if (p.x > cw + 20) p.x = -15;
            if (p.y > ch + 20) { p.y = -10; p.x = Math.random() * cw; }
        }
        this.ambientParticles = this.ambientParticles.filter(p => p.life > 0);
    }

    getSunVector() {
        // Morning (0.22) -> Noon (0.48) -> Dusk (0.76) sweeps angled cast shadows!
        const t = this.worldTime;
        if (t >= 0.18 && t <= 0.80) {
            const p = (t - 0.18) / 0.62; // 0..1 across day
            const sx = -0.85 + p * 1.7;
            const sy = 0.25 + Math.sin(p * Math.PI) * 0.22;
            const alpha = 0.20 + Math.sin(p * Math.PI) * 0.14;
            return { x: sx, y: sy, alpha };
        }
        return { x: 0.22, y: 0.3, alpha: 0.22 };
    }

    getTileLiftPx(elev, ts) {
        if (elev <= 0) return -Math.round(ts * 0.08); // Recessed water basin
        return (elev - 1) * Math.round(ts * 0.42);     // Tall 3D mountain & terrace cliffs
    }

    getSmoothElevLift(wx, wy, ts) {
        const tile = this.world.getTile(Math.floor(wx), Math.floor(wy));
        return tile ? this.getTileLiftPx(tile.elev, ts) : 0;
    }

    // ============ RENDERING (2.5D DEPTH ENGINE) ============

    render() {
        const ctx = this.ctx;
        const cw = this.canvas.width;
        const ch = this.canvas.height;
        const ts = this.tileSize;
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#090e1a';
        ctx.fillRect(0, 0, cw, ch);

        const shakeX = this.camera.shake > 0 ? (Math.random() - 0.5) * this.camera.shake * 2 : 0;
        const shakeY = this.camera.shake > 0 ? (Math.random() - 0.5) * this.camera.shake * 2 : 0;
        const camX = this.camera.x - cw / (2 * ts);
        const camY = this.camera.y - ch / (2 * ts);

        const startX = Math.floor(camX) - 2;
        const startY = Math.floor(camY) - 2;
        const endX = Math.ceil(camX + cw / ts) + 2;
        const endY = Math.ceil(camY + ch / ts) + 3;

        const worldToScreen = (wx, wy, lift = 0) => [
            (wx - camX) * ts + shakeX,
            (wy - camY) * ts + shakeY - lift
        ];

        const sun = this.getSunVector();
        const drawQueue = [];
        const lights = [];

        // Pass 1: Back-to-front 2.5D terrain rows with extruded cliff faces, water rims & biome blending
        for (let ty = startY; ty <= endY; ty++) {
            for (let tx = startX; tx <= endX; tx++) {
                const tile = this.world.getTile(tx, ty);
                if (!tile) continue;

                const south = this.world.getTile(tx, ty + 1);
                const north = this.world.getTile(tx, ty - 1);
                const west = this.world.getTile(tx - 1, ty);
                const east = this.world.getTile(tx + 1, ty);

                const lift = this.getTileLiftPx(tile.elev, ts);
                const sx = Math.floor((tx - camX) * ts + shakeX);
                const sy = Math.floor((ty - camY) * ts + shakeY - lift);

                // Animated water surface + recessed glints
                let groundSprite = tile.ground;
                const isWater = tile.groundType === 'water' || tile.groundType === 'deep_water';
                if (isWater) {
                    const wf = Math.floor(this.globalAnimTime * 2.2 + tx * 0.65 + ty * 0.45) % 3;
                    groundSprite = tile.groundType === 'deep_water' ? `tile_deep_water_${wf}` : `tile_water_${wf}`;
                }
                window.assets.drawSprite(ctx, groundSprite, sx, sy, ts + 1, ts + 1);

                // Deterministic micro-texture surface detail (no two tiles look flat or identical!)
                const mh = Math.abs(Math.imul(tx, 73856093) ^ Math.imul(ty, 19349663)) % 100;
                if (!isWater) {
                    if (tile.groundType === 'meadow' || tile.groundType === 'forest') {
                        if (mh < 38) {
                            ctx.fillStyle = 'rgba(134, 239, 172, 0.22)';
                            ctx.fillRect(sx + (mh % 24) + 4, sy + ((mh * 3) % 24) + 4, 2, 5);
                            ctx.fillRect(sx + (mh % 24) + 7, sy + ((mh * 3) % 24) + 6, 2, 4);
                        } else if (mh < 54) {
                            ctx.fillStyle = 'rgba(20, 83, 45, 0.20)';
                            ctx.fillRect(sx + ((mh * 5) % 26) + 3, sy + ((mh * 7) % 26) + 3, 4, 3);
                        }
                    } else if (tile.groundType === 'sand') {
                        if (mh < 40) {
                            ctx.fillStyle = 'rgba(180, 120, 60, 0.22)';
                            ctx.fillRect(sx + (mh % 16) + 4, sy + ((mh * 3) % 24) + 6, 12, 2);
                        }
                    } else if (tile.biome === 'snow') {
                        if (mh < 35) {
                            ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
                            ctx.fillRect(sx + (mh % 28) + 4, sy + ((mh * 7) % 28) + 4, 3, 3);
                        }
                    }
                } else {
                    // Subtle underwater caustic ripple shimmer
                    const cShift = Math.sin(this.globalAnimTime * 1.8 + tx * 0.6 + ty * 0.8) * 4;
                    if (mh < 28) {
                        ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
                        ctx.fillRect(sx + 6 + cShift, sy + 12, 16, 2);
                        ctx.fillRect(sx + 10 - cShift, sy + 24, 12, 2);
                    }
                }

                // Soft organic biome transition strips (no harsh grid seams!)
                if (!isWater) {
                    const bDef = this.biomes[tile.biome];
                    // Soft organic biome transition strips (zero-allocation inline checks!)
                    const te = tile.elev, tb = tile.biome, tg = tile.ground;
                    let didBlend = false;
                    if (north && north.elev === te && north.groundType !== 'water' && north.groundType !== 'deep_water' && north.biome !== tb && north.ground !== tg) {
                        if (!didBlend) { ctx.save(); ctx.globalAlpha = 0.34; didBlend = true; }
                        window.assets.drawSprite(ctx, north.ground, sx, sy, ts + 1, 6);
                    }
                    if (south && south.elev === te && south.groundType !== 'water' && south.groundType !== 'deep_water' && south.biome !== tb && south.ground !== tg) {
                        if (!didBlend) { ctx.save(); ctx.globalAlpha = 0.34; didBlend = true; }
                        window.assets.drawSprite(ctx, south.ground, sx, sy + ts - 5, ts + 1, 6);
                    }
                    if (west && west.elev === te && west.groundType !== 'water' && west.groundType !== 'deep_water' && west.biome !== tb && west.ground !== tg) {
                        if (!didBlend) { ctx.save(); ctx.globalAlpha = 0.34; didBlend = true; }
                        window.assets.drawSprite(ctx, west.ground, sx, sy, 6, ts + 1);
                    }
                    if (east && east.elev === te && east.groundType !== 'water' && east.groundType !== 'deep_water' && east.biome !== tb && east.ground !== tg) {
                        if (!didBlend) { ctx.save(); ctx.globalAlpha = 0.34; didBlend = true; }
                        window.assets.drawSprite(ctx, east.ground, sx + ts - 5, sy, 6, ts + 1);
                    }
                    if (didBlend) ctx.restore();

                    // 3D sunlit rim highlight on elevated northern/western cliff edges
                    if (north && north.elev < tile.elev) {
                        ctx.fillStyle = 'rgba(255,255,255,0.22)';
                        ctx.fillRect(sx, sy, ts + 1, 3);
                    }
                    if (west && west.elev < tile.elev) {
                        ctx.fillStyle = 'rgba(255,255,255,0.16)';
                        ctx.fillRect(sx, sy, 3, ts + 1);
                    }
                    if (east && east.elev < tile.elev) {
                        ctx.fillStyle = 'rgba(0,0,0,0.20)';
                        ctx.fillRect(sx + ts - 3, sy, 3, ts + 1);
                    }

                    // 3D vertical extruded South Cliff Wall whenever higher than southern neighbor!
                    if (south && south.elev < tile.elev) {
                        const southLift = this.getTileLiftPx(south.elev, ts);
                        const cliffH = Math.max(8, (lift - southLift) + (south.elev === 0 ? Math.round(ts * 0.24) : Math.round(ts * 0.16)));
                        let cliffSprite = tile.groundType === 'stone_mountain' ? 'cliff_stone' : ((bDef && bDef.cliff) || 'cliff_dirt');
                        // Mix Wall_Tiles & Wall_Variations (craggy + vine cliff faces) naturally!
                        const cHash = Math.abs((tx * 73856093) ^ (ty * 19349663)) % 10;
                        if (cliffSprite === 'cliff_dirt') {
                            cliffSprite = cHash < 3 ? 'cliff_var_dirt' : (cHash === 3 ? 'cliff_vine_dirt' : 'cliff_dirt');
                        } else if (cliffSprite === 'cliff_stone') {
                            cliffSprite = cHash < 3 ? 'cliff_var_stone' : (cHash === 3 ? 'cliff_vine_stone' : 'cliff_stone');
                        } else if (cliffSprite === 'cliff_dark') {
                            cliffSprite = cHash < 3 ? 'cliff_var_dark' : (cHash === 3 ? 'cliff_vine_dark' : 'cliff_dark');
                        }
                        // Draw textured cliff face in crisp ts-tall segments so tall cliffs never stretch
                        for (let cyOff = 0; cyOff < cliffH; cyOff += ts) {
                            const segH = Math.min(ts, cliffH - cyOff);
                            window.assets.drawSprite(ctx, cliffSprite, sx, sy + ts + cyOff, ts + 1, segH + 1);
                        }
                        // Sculpted vertical cliff shading + overhang bevel (zero-allocation stepped bands)
                        ctx.fillStyle = 'rgba(0,0,0,0.26)';
                        ctx.fillRect(sx, sy + ts, ts + 1, 3);
                        ctx.fillStyle = 'rgba(0,0,0,0.12)';
                        ctx.fillRect(sx, sy + ts + 3, ts + 1, Math.max(2, Math.floor(cliffH * 0.25)));
                        ctx.fillStyle = 'rgba(0,0,0,0.24)';
                        ctx.fillRect(sx, sy + ts + Math.floor(cliffH * 0.72), ts + 1, cliffH - Math.floor(cliffH * 0.72));
                        // Draw wooden ladder rungs or carved stone stairs right down the cliff face!
                        if (tile.obj === 'cliff_ladder' || south.obj === 'cliff_ladder') {
                            const lx = sx + Math.round(ts * 0.26);
                            const lw = Math.round(ts * 0.48);
                            ctx.fillStyle = '#5c3a21';
                            ctx.fillRect(lx, sy + ts - 2, 4, cliffH + 4);
                            ctx.fillRect(lx + lw - 4, sy + ts - 2, 4, cliffH + 4);
                            ctx.fillStyle = '#b45309';
                            const rungs = Math.max(2, Math.floor(cliffH / 8));
                            for (let r = 0; r < rungs; r++) {
                                const ry = sy + ts + 3 + Math.round((r / rungs) * (cliffH - 4));
                                ctx.fillRect(lx + 2, ry, lw - 4, 3);
                            }
                        } else if (tile.groundType === 'stone_road' || south.groundType === 'stone_road') {
                            const steps = Math.max(2, Math.floor(cliffH / 7));
                            for (let s = 0; s < steps; s++) {
                                const stepY = sy + ts + Math.round((s / steps) * cliffH);
                                ctx.fillStyle = s % 2 === 0 ? '#94a3b8' : '#64748b';
                                ctx.fillRect(sx + 4, stepY, ts - 8, Math.max(3, Math.floor(cliffH / steps) - 1));
                            }
                        }
                    }

                    // Clean ambient-occlusion shadow at the base of a cliff to the north (drawn on the lower tile so ty+1 never clips it)
                    if (north && north.elev > tile.elev) {
                        const shH = Math.round(ts * 0.28);
                        const b1 = Math.max(2, Math.round(shH * 0.45));
                        ctx.fillStyle = 'rgba(5,10,20,0.32)';
                        ctx.fillRect(sx, sy, ts + 1, b1);
                        ctx.fillStyle = 'rgba(5,10,20,0.14)';
                        ctx.fillRect(sx, sy + b1, ts + 1, shH - b1);
                    }

                    // Smooth directional drop-shadow from elevated neighbor directly west
                    if (west && west.elev > tile.elev) {
                        const wSh = Math.round(ts * 0.24);
                        const w1 = Math.max(2, Math.round(wSh * 0.45));
                        ctx.fillStyle = 'rgba(5,10,20,0.24)';
                        ctx.fillRect(sx, sy, w1, ts + 1);
                        ctx.fillStyle = 'rgba(5,10,20,0.10)';
                        ctx.fillRect(sx + w1, sy, wSh - w1, ts + 1);
                    }
                    // Subtle tint depth cue per elevation tier
                    if (tile.elev === 2) {
                        ctx.fillStyle = 'rgba(255,255,245,0.05)';
                        ctx.fillRect(sx, sy, ts + 1, ts + 1);
                    } else if (tile.elev >= 3) {
                        ctx.fillStyle = tile.elev >= 4 ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.09)';
                        ctx.fillRect(sx, sy, ts + 1, ts + 1);
                    }
                } else {
                    // Water: animated shoreline foam & sunlight shimmer!
                    const wave = Math.sin(this.globalAnimTime * 3.0 + tx * 0.9 + ty * 0.7);
                    const foamA = 0.28 + wave * 0.14;
                    if (north && north.elev > 0) {
                        ctx.fillStyle = `rgba(12, 34, 70, 0.32)`;
                        ctx.fillRect(sx, sy, ts + 1, 6);
                        ctx.fillStyle = `rgba(224, 242, 254, ${foamA.toFixed(2)})`;
                        ctx.fillRect(sx, sy + 5 + Math.round(wave * 1.5), ts + 1, 3);
                        // Waterfall cascade streaks down steep northern cliff drops
                        if (north.elev >= 2) {
                            const wfShift = (this.globalAnimTime * 28 + tx * 7) % 10;
                            ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
                            ctx.fillRect(sx + 6, sy + wfShift, 3, 8);
                            ctx.fillRect(sx + Math.round(ts * 0.55), sy + ((wfShift + 5) % 10), 4, 9);
                        }
                    }
                    // Bioluminescent shoreline sparkles at night
                    if (this.isNight() && (north?.elev > 0 || west?.elev > 0) && ((tx * 13 + ty * 29) % 7 === 0)) {
                        const bio = 0.28 + Math.sin(this.globalAnimTime * 3.0 + tx + ty) * 0.22;
                        ctx.fillStyle = `rgba(56, 189, 248, ${bio.toFixed(2)})`;
                        ctx.fillRect(sx + (tx * 5 & 15) + 4, sy + 6, 4, 3);
                    }
                    if (west && west.elev > 0) {
                        ctx.fillStyle = `rgba(224, 242, 254, ${(foamA * 0.85).toFixed(2)})`;
                        ctx.fillRect(sx + 2 + Math.round(wave), sy, 2, ts + 1);
                    }
                    if (east && east.elev > 0) {
                        ctx.fillStyle = `rgba(224, 242, 254, ${(foamA * 0.85).toFixed(2)})`;
                        ctx.fillRect(sx + ts - 4 - Math.round(wave), sy, 2, ts + 1);
                    }
                    if (south && south.elev > 0) {
                        ctx.fillStyle = `rgba(224, 242, 254, ${(foamA * 0.8).toFixed(2)})`;
                        ctx.fillRect(sx, sy + ts - 4 - Math.round(wave), ts + 1, 2);
                    }
                    // Specular sparkle glints on sunlit water
                    if (!this.isNight() && ((tx * 37 + ty * 17) % 13 === 0)) {
                        const sp = Math.sin(this.globalAnimTime * 2.5 + tx * 1.7 + ty);
                        if (sp > 0.72) {
                            ctx.fillStyle = `rgba(255,255,255,${((sp - 0.72) * 2.5).toFixed(2)})`;
                            ctx.fillRect(sx + (tx * 7 & 15) + 8, sy + (ty * 11 & 15) + 8, 5, 2);
                        }
                    }
                }

                // Queue Objects, Decor, Crops & Lights
                if (tile.obj) {
                    const def = window.OBJECT_DEFS[tile.obj];
                    if (def) {
                        if (def.lightRadius) {
                            lights.push({ wx: tx + 0.5, wy: ty + 0.4, lift, r: def.lightRadius, color: def.lightColor || '#ffad4a' });
                        }
                        if (def.kind === 'decor' || def.isCrop) {
                            let spr = def.sprite;
                            if (def.isCrop) {
                                const st = this.world.getCropStage(tx, ty);
                                spr = `crop_carrot_${st}`;
                            }
                            if (def.sway) {
                                const sw = Math.sin(this.globalAnimTime * 2.2 + tx * 0.8 + ty * 0.6) * 0.08;
                                ctx.save();
                                ctx.translate(sx + ts / 2, sy + ts - 2);
                                ctx.transform(1, 0, sw, 1, 0, 0);
                                window.assets.drawSpriteFitted(ctx, spr, -ts * 0.42, -ts * 0.86, ts * 0.84, ts * 0.86);
                                ctx.restore();
                            } else {
                                window.assets.drawSpriteFitted(ctx, spr, sx + 2, sy + 2, ts - 4, ts - 4);
                            }
                        } else if (def.kind === 'pickup') {
                            // Subtle gleaming ground shimmer on loose twigs, pebbles & coal!
                            const gleam = 0.18 + Math.sin(this.globalAnimTime * 3.2 + tx + ty) * 0.12;
                            ctx.fillStyle = 'rgba(0,0,0,0.28)';
                            ctx.beginPath();
                            ctx.ellipse(sx + ts * 0.5, sy + ts * 0.68, ts * 0.28, ts * 0.11, 0, 0, Math.PI * 2);
                            ctx.fill();
                            window.assets.drawSpriteFitted(ctx, def.sprite, sx + ts * 0.16, sy + ts * 0.24, ts * 0.68, ts * 0.58);
                            ctx.fillStyle = `rgba(255,255,255,${gleam.toFixed(2)})`;
                            ctx.fillRect(sx + ts * 0.35, sy + ts * 0.3, 3, 3);
                        } else {
                            drawQueue.push({
                                sortY: ty + 0.92,
                                draw: () => this.drawObject(ctx, tile, def, sx, sy, ts, sun, { north, south, west, east })
                            });
                        }

                        // Rising embers & smoke puffs from Bonfires / Furnaces!
                        if ((tile.obj === 'bonfire' || tile.obj === 'furnace') && Math.random() < 0.045) {
                            this.particles.push({
                                x: tx + 0.35 + Math.random() * 0.3,
                                y: ty + 0.1 - lift / ts,
                                vx: (Math.random() - 0.5) * 0.35,
                                vy: -1.6 - Math.random() * 0.8,
                                color: Math.random() < 0.65 ? '#fb923c' : '#94a3b8',
                                size: Math.random() < 0.65 ? 2.5 : 4,
                                life: 0.7 + Math.random() * 0.6
                            });
                        }
                    }
                }
            }
        }

        // Holographic LEGO Blueprint preview ghost right on the 2.5D canvas!
        if (this.activeBlueprint) {
            const bp = window.BLUEPRINTS[this.activeBlueprint.id];
            if (bp) {
                const ox = this.activeBlueprint.x;
                const oy = this.activeBlueprint.y;
                ctx.save();
                let minDx = 99, maxDx = -99, minDy = 99, maxDy = -99;
                for (let i = this.activeBlueprint.stepIdx; i < bp.steps.length; i++) {
                    const st = bp.steps[i];
                    if (st.dx < minDx) minDx = st.dx;
                    if (st.dx > maxDx) maxDx = st.dx;
                    if (st.dy < minDy) minDy = st.dy;
                    if (st.dy > maxDy) maxDy = st.dy;
                    const tx = ox + st.dx;
                    const ty = oy + st.dy;
                    const [hx, hy] = worldToScreen(tx, ty, this.getSmoothElevLift(tx, ty, ts));
                    const isNext = i === this.activeBlueprint.stepIdx;
                    ctx.fillStyle = isNext ? 'rgba(250, 204, 21, 0.38)' : 'rgba(56, 189, 248, 0.20)';
                    ctx.strokeStyle = isNext ? '#facc15' : '#38bdf8';
                    ctx.lineWidth = isNext ? 3 : 1.5;
                    ctx.fillRect(hx + 2, hy + 2, ts - 4, ts - 4);
                    ctx.strokeRect(hx + 2, hy + 2, ts - 4, ts - 4);
                    if (isNext) {
                        ctx.font = 'bold 10px monospace';
                        ctx.textAlign = 'center';
                        ctx.fillStyle = '#fef08a';
                        ctx.fillText('[R] Build', hx + ts / 2, hy - 4);
                    }
                }
                // Translucent holographic pitched roof outline over house blueprints!
                if (bp.roof && maxDx >= minDx && maxDy >= minDy) {
                    const [rx, ry] = worldToScreen(ox + minDx, oy + minDy, this.getSmoothElevLift(ox + minDx, oy + minDy, ts));
                    const rw = (maxDx - minDx + 1) * ts;
                    const rh = (maxDy - minDy + 1) * ts;
                    ctx.globalAlpha = 0.28;
                    window.assets.drawSprite(ctx, bp.roof, rx - 4, ry - Math.round(ts * 0.45), rw + 8, rh * 0.72);
                    ctx.globalAlpha = 0.65;
                    ctx.strokeStyle = '#7dd3fc';
                    ctx.setLineDash([6, 4]);
                    ctx.lineWidth = 2;
                    ctx.strokeRect(rx - 4, ry - Math.round(ts * 0.45), rw + 8, rh * 0.72);
                }
                ctx.restore();
            }
        }

        // Hovered tile highlight reticle + diegetic action label!
        if (this.running && !this.openPanel) {
            const d = Math.hypot(this.mouse.tileX + 0.5 - this.player.x, this.mouse.tileY + 0.5 - this.player.y);
            if (d <= 5.0) {
                const hLift = this.getSmoothElevLift(this.mouse.tileX, this.mouse.tileY, ts);
                const [hx, hy] = worldToScreen(this.mouse.tileX, this.mouse.tileY, hLift);
                ctx.save();
                ctx.strokeStyle = 'rgba(255,255,255,0.75)';
                ctx.lineWidth = 2;
                ctx.strokeRect(hx + 1, hy + 1, ts - 2, ts - 2);
                ctx.fillStyle = 'rgba(255,255,255,0.09)';
                ctx.fillRect(hx + 1, hy + 1, ts - 2, ts - 2);

                const hTile = this.world.getTile(this.mouse.tileX, this.mouse.tileY);
                // #11 Placement Ghost Preview (green = valid, red = blocked)
                const hSel = this.player.getSelectedItem();
                if (hSel && hSel.type === 'placeable' && hTile) {
                    const blocked = !!hTile.obj && hSel.places !== 'wood_floor' && hSel.places !== 'stone_brick';
                    ctx.fillStyle = blocked ? 'rgba(239,68,68,0.28)' : 'rgba(74,222,128,0.26)';
                    ctx.strokeStyle = blocked ? '#ef4444' : '#4ade80';
                    ctx.fillRect(hx + 2, hy + 2, ts - 4, ts - 4);
                    ctx.strokeRect(hx + 2, hy + 2, ts - 4, ts - 4);
                    ctx.save();
                    ctx.globalAlpha = 0.6;
                    window.assets.drawSpriteFitted(ctx, hSel.sprite, hx + 4, hy + 4, ts - 8, ts - 8);
                    ctx.restore();
                }
                if (hTile && hTile.obj && window.OBJECT_DEFS[hTile.obj]) {
                    const hDef = window.OBJECT_DEFS[hTile.obj];
                    const lbl = hDef.quickGrab ? `Grab ${this.items[hDef.drop]?.name || ''}`
                        : (hDef.interact === 'chest' ? '[E] Open Chest'
                        : (hDef.interact === 'bed' ? '[E] Sleep / Spawn'
                        : (hDef.interact === 'toggle_door' ? '[E] Door'
                        : (hDef.interact === 'enter_cave' ? '[E] Enter Cave'
                        : (hDef.interact === 'exit_cave' ? '[E] Climb to Surface'
                        : (hDef.interact === 'grave' ? '[E] Recover Death Grave'
                        : (hDef.station ? `[E] ${hTile.obj}`
                        : (hDef.kind === 'tree' ? 'Chop Wood'
                        : (hDef.kind === 'rock' ? `Mine ${this.items[hDef.drop]?.name || 'Stone'} (Pickaxe)`
                        : (hDef.kind === 'ore' ? `Mine ${this.items[hDef.drop]?.name || 'Ore'} (Pickaxe${hDef.minPower > 0 ? ` T${hDef.minPower}` : ''})`
                        : (hDef.isCrop ? 'Harvest' : '')))))))))));
                    if (lbl) {
                        ctx.font = 'bold 10px monospace';
                        ctx.textAlign = 'center';
                        const tw = ctx.measureText(lbl).width + 10;
                        ctx.fillStyle = 'rgba(10,15,30,0.82)';
                        ctx.fillRect(hx + ts / 2 - tw / 2, hy - 20, tw, 15);
                        ctx.fillStyle = '#fde047';
                        ctx.fillText(lbl, hx + ts / 2, hy - 9);
                    }
                } else if (hTile && !hTile.obj && ['wood_floor', 'stone_brick', 'bridge'].includes(hTile.groundType)) {
                    const fLbl = hTile.groundType === 'bridge' ? 'Break Bridge' : (hTile.groundType === 'stone_brick' ? 'Break Stone Floor' : 'Break Wood Floor');
                    ctx.font = 'bold 10px monospace';
                    ctx.textAlign = 'center';
                    const tw = ctx.measureText(fLbl).width + 10;
                    ctx.fillStyle = 'rgba(10,15,30,0.82)';
                    ctx.fillRect(hx + ts / 2 - tw / 2, hy - 20, tw, 15);
                    ctx.fillStyle = '#cbd5e1';
                    ctx.fillText(fLbl, hx + ts / 2, hy - 9);
                    if (this.mining.key === `${this.mouse.tileX},${this.mouse.tileY}_floor` && this.mining.progress > 0) {
                        const pct = Math.min(1, this.mining.progress / this.mining.maxHp);
                        ctx.fillStyle = 'rgba(0,0,0,0.78)';
                        ctx.fillRect(hx + 2, hy - 4, ts - 4, 5);
                        ctx.fillStyle = '#facc15';
                        ctx.fillRect(hx + 3, hy - 3, (ts - 6) * pct, 3);
                    }
                }
                ctx.restore();
            }
        }

        // Queue Drops, Vehicles, NPCs, Enemies, Player with exact terrain elevation lift
        for (const v of this.vehicles) {
            drawQueue.push({
                sortY: v.y,
                draw: () => {
                    const [sx, sy] = worldToScreen(v.x, v.y, this.getSmoothElevLift(v.x, v.y, ts));
                    v.render(ctx, sx, sy, ts);
                }
            });
        }
        for (const d of this.drops) {
            drawQueue.push({
                sortY: d.y,
                draw: () => {
                    const [sx, sy] = worldToScreen(d.x, d.y, this.getSmoothElevLift(d.x, d.y, ts));
                    d.render(ctx, sx, sy, ts, window.assets, this.items);
                }
            });
        }
        for (const n of this.npcs) {
            drawQueue.push({
                sortY: n.y,
                draw: () => {
                    const [sx, sy] = worldToScreen(n.x, n.y, this.getSmoothElevLift(n.x, n.y, ts));
                    const near = Math.hypot(n.x - this.player.x, n.y - this.player.y) < 2.4;
                    n.render(ctx, sx, sy, ts, window.assets, near);
                }
            });
        }
        for (const e of this.enemies) {
            drawQueue.push({
                sortY: e.y,
                draw: () => {
                    const [sx, sy] = worldToScreen(e.x, e.y, this.getSmoothElevLift(e.x, e.y, ts));
                    e.render(ctx, sx, sy, ts, window.assets);
                }
            });
        }
        if (this.running) {
            drawQueue.push({
                sortY: this.player.y,
                draw: () => {
                    const [sx, sy] = worldToScreen(this.player.x, this.player.y, this.getSmoothElevLift(this.player.x, this.player.y, ts));
                    this.player.render(ctx, sx, sy, ts, window.assets);
                }
            });
        }

        drawQueue.sort((a, b) => a.sortY - b.sortY);
        for (const item of drawQueue) item.draw();

        // Crit shockwave rings
        ctx.save();
        for (const sw of this.shockwaves) {
            const [sx, sy] = worldToScreen(sw.x, sw.y, this.getSmoothElevLift(sw.x, sw.y, ts));
            ctx.strokeStyle = sw.color;
            ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(sx, sy, sw.r * ts, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();

        // Minions, Yoyo, Laser Beams, Projectiles & Particles
        for (const m of this.minions) {
            const [sx, sy] = worldToScreen(m.x, m.y, this.getSmoothElevLift(m.x, m.y, ts));
            m.render(ctx, sx, sy, ts, window.assets);
        }
        if (this.yoyoState) {
            const [px, py] = worldToScreen(this.player.x, this.player.y - 0.15, this.getSmoothElevLift(this.player.x, this.player.y, ts));
            const yx = this.yoyoState.x + Math.cos(this.yoyoState.angle) * 0.65;
            const yy = this.yoyoState.y + Math.sin(this.yoyoState.angle) * 0.65;
            const [sx, sy] = worldToScreen(yx, yy, this.getSmoothElevLift(yx, yy, ts));
            ctx.save();
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(sx, sy); ctx.stroke();
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath(); ctx.arc(sx, sy, 8, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
        for (const b of this.beams) {
            const [x1, y1] = worldToScreen(b.x1, b.y1, this.getSmoothElevLift(b.x1, b.y1, ts));
            const [x2, y2] = worldToScreen(b.x2, b.y2, this.getSmoothElevLift(b.x2, b.y2, ts));
            ctx.save();
            ctx.strokeStyle = b.color;
            ctx.shadowColor = b.color;
            ctx.shadowBlur = 0;
            ctx.lineWidth = 6 * (b.life / b.maxLife);
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            ctx.restore();
        }
        for (const p of this.projectiles) {
            const [sx, sy] = worldToScreen(p.x, p.y, this.getSmoothElevLift(p.x, p.y, ts));
            p.render(ctx, sx, sy, ts, window.assets);
        }
        for (const pt of this.particles) {
            const [sx, sy] = worldToScreen(pt.x, pt.y);
            ctx.fillStyle = pt.color;
            ctx.globalAlpha = Math.max(0, pt.life * 2);
            ctx.fillRect(sx, sy, pt.size, pt.size);
        }
        ctx.globalAlpha = 1;

        // Auto-hiding Pitched Roofs over enclosed built & generated houses!
        this._renderAutoRoofs(ctx, worldToScreen, ts);

        // #8 Render Biome Wildlife & Passive Critters
        if (this.wildlife) this.wildlife.render(ctx, worldToScreen);
        if (this.pack) this.pack.render(ctx, worldToScreen, this.globalAnimTime);

        // Fishing bobber & line rendering
        if (this.fishingState) {
            const [px, py] = worldToScreen(this.player.x, this.player.y - 0.15);
            const [bx, by] = worldToScreen(this.fishingState.x, this.fishingState.y);
            const bob = this.fishingState.phase === 'bite' ? Math.sin(this.globalAnimTime * 22) * 5 : Math.sin(this.globalAnimTime * 4) * 2;
            ctx.save();
            ctx.strokeStyle = 'rgba(248,250,252,0.8)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.quadraticCurveTo((px + bx) / 2, Math.min(py, by) - 18, bx, by + bob);
            ctx.stroke();
            ctx.fillStyle = this.fishingState.phase === 'bite' ? '#facc15' : '#ef4444';
            ctx.beginPath();
            ctx.arc(bx, by + bob, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(bx, by + bob - 2, 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // Loyal Forest Wolf companion rendering
        if (this.player && this.player.hasWolf) {
            const [wx, wy] = worldToScreen(this.wolfPos.x, this.wolfPos.y);
            const hop = Math.abs(Math.sin(this.globalAnimTime * 9)) * 2;
            const wd = this.wolfPos.facingX >= 0 ? 1 : -1;
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.beginPath();
            ctx.ellipse(wx, wy + 8, 12, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(wx - 11, wy - 7 - hop, 22, 12);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(wx + wd * 8 - (wd < 0 ? 10 : 0), wy - 12 - hop, 11, 10);
            ctx.fillStyle = '#ef4444'; // collar
            ctx.fillRect(wx + wd * 7 - (wd < 0 ? 4 : 0), wy - 5 - hop, 4, 5);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(wx + wd * 13 - (wd < 0 ? 2 : 0), wy - 9 - hop, 2, 2);
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#e2e8f0';
            ctx.fillText('Wolf', wx, wy - 17);
            ctx.restore();
        }

        // Dynamic Weather Streaks (Rain, Thunderstorm, Sandstorm, Blizzard)
        if (this.world && this.world.dimension === 'overworld' && this.weather && this.weather.type !== 'clear') {
            const ct = this.world.getTile(this.player.x, this.player.y);
            const ew = this.getEffectiveWeather(ct?.biome);
            ctx.save();
            const count = ew === 'storm' || ew === 'blizzard' ? 95 : 55;
            const color = ew === 'sandstorm' ? 'rgba(251,191,36,0.34)' : (ew === 'blizzard' ? 'rgba(241,245,249,0.72)' : 'rgba(147,197,253,0.45)');
            ctx.strokeStyle = color;
            ctx.lineWidth = ew === 'blizzard' ? 2.2 : 1.3;
            const tOff = this.globalAnimTime * (ew === 'sandstorm' ? 900 : 620);
            for (let i = 0; i < count; i++) {
                const rx = ((i * 197 + tOff * (ew === 'sandstorm' ? 1.4 : 0.35)) % (cw + 80)) - 40;
                const ry = ((i * 131 + tOff * (ew === 'sandstorm' ? 0.2 : 1.15)) % (ch + 80)) - 40;
                ctx.beginPath();
                ctx.moveTo(rx, ry);
                ctx.lineTo(rx - (ew === 'sandstorm' ? 22 : 6), ry + (ew === 'sandstorm' ? 3 : 16));
                ctx.stroke();
            }
            if (ew === 'sandstorm') {
                ctx.fillStyle = 'rgba(217,119,6,0.14)';
                ctx.fillRect(0, 0, cw, ch);
            }
            ctx.restore();
        }

        // Ambient drifting biome life (leaves, snow, pollen, dust, fireflies)
        ctx.save();
        for (const ap of this.ambientParticles) {
            const alpha = ap.mode === 'firefly'
                ? Math.max(0, Math.sin(ap.phase * 1.4)) * 0.9
                : Math.min(0.75, ap.life * 0.45);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = ap.color;
            if (ap.mode === 'firefly') {
                ctx.shadowColor = ap.color;
                ctx.shadowBlur = 0;
            } else {
                ctx.shadowBlur = 0;
            }
            ctx.fillRect(Math.round(ap.x), Math.round(ap.y), ap.size, ap.mode === 'leaf' ? 3 : ap.size);
        }
        ctx.restore();

        // Player held light aura
        if (this.running) {
            const sel = this.player.getSelectedItem();
            const r = (sel && sel.lightRadius) ? sel.lightRadius + 2.4 : 4.5;
            lights.push({ wx: this.player.x, wy: this.player.y, lift: this.getSmoothElevLift(this.player.x, this.player.y, ts), r, color: '#ffe4a3' });
        }

        // Pass 2: Day/Night radial lightmap overlay
        const darkness = this.getDarknessAlpha();
        if (darkness > 0.02) {
            const lctx = this.lightCtx;
            const lw = this.lightCanvas.width;
            const lh = this.lightCanvas.height;
            lctx.globalCompositeOperation = 'source-over';
            lctx.clearRect(0, 0, lw, lh);
            lctx.fillStyle = `rgba(8, 12, 34, ${darkness.toFixed(3)})`;
            lctx.fillRect(0, 0, lw, lh);

            lctx.globalCompositeOperation = 'destination-out';
            const flicker = 1 + Math.sin(this.globalAnimTime * 9) * 0.04;
            for (const lt of lights) {
                const [sx, sy] = worldToScreen(lt.wx, lt.wy, lt.lift || 0);
                const lx = sx / 4;
                const ly = sy / 4;
                const lr = (lt.r * ts * flicker) / 4;
                const grad = lctx.createRadialGradient(lx, ly, lr * 0.08, lx, ly, lr);
                grad.addColorStop(0, 'rgba(0,0,0,1)');
                grad.addColorStop(0.55, 'rgba(0,0,0,0.62)');
                grad.addColorStop(1, 'rgba(0,0,0,0)');
                lctx.fillStyle = grad;
                lctx.beginPath();
                lctx.arc(lx, ly, lr, 0, Math.PI * 2);
                lctx.fill();
            }
            ctx.drawImage(this.lightCanvas, 0, 0, cw, ch);
        }

        // Pass 2b: Warm / Arcane Colored Additive Glow Bloom around fires, crystals & altars!
        if (this.settings.bloom !== 'off') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const preset = window.SHADER_PRESETS[this.activeShader] || window.SHADER_PRESETS.fantasy;
            const bFlicker = 1 + Math.sin(this.globalAnimTime * 7.5) * 0.06;
            const mult = this.settings.bloom === 'ultra' ? 1.45 : 1.0;
            const baseAlpha = darkness > 0.1 ? (preset.bloomAlpha || 0.30) : (preset.bloomAlpha || 0.30) * 0.42;
            const bloomAlpha = Math.min(0.62, baseAlpha * mult);
            for (const lt of lights) {
                if (lt.color === '#ffe4a3' && darkness < 0.1) continue;
                const [sx, sy] = worldToScreen(lt.wx, lt.wy, lt.lift || 0);
                const br = lt.r * ts * (this.settings.bloom === 'ultra' ? 0.68 : 0.56) * bFlicker;
                const g = ctx.createRadialGradient(sx, sy, br * 0.05, sx, sy, br);
                g.addColorStop(0, lt.color || '#ffad4a');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.globalAlpha = bloomAlpha;
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(sx, sy, br, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }

        // Soft Daytime Sunbeam Shader (without harsh diagonal shadow stripes)
        if (this.activeShader !== 'none' && this.activeShader !== 'retro' && darkness < 0.45) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const rayGrad = ctx.createLinearGradient(0, 0, cw * 0.85, ch * 0.85);
            rayGrad.addColorStop(0, 'rgba(255, 244, 214, 0.075)');
            rayGrad.addColorStop(0.45, 'rgba(255, 232, 185, 0.030)');
            rayGrad.addColorStop(1, 'rgba(255, 232, 185, 0)');
            ctx.fillStyle = rayGrad;
            ctx.fillRect(0, 0, cw, ch);
            ctx.restore();
        }

        // Golden-hour / sunrise warm diagonal sunbeams
        if (this.worldTime > 0.18 && this.worldTime < 0.80) {
            const gAlpha = this.worldTime > 0.64
                ? Math.sin(((this.worldTime - 0.64) / 0.16) * Math.PI) * 0.17
                : (this.worldTime < 0.34 ? Math.sin(((this.worldTime - 0.18) / 0.16) * Math.PI) * 0.11 : 0);
            if (gAlpha > 0.01) {
                const beamGrad = ctx.createLinearGradient(0, 0, cw, ch);
                beamGrad.addColorStop(0, `rgba(255, 196, 102, ${(gAlpha * 1.2).toFixed(3)})`);
                beamGrad.addColorStop(0.6, `rgba(255, 130, 50, ${(gAlpha * 0.5).toFixed(3)})`);
                beamGrad.addColorStop(1, 'rgba(255, 120, 40, 0)');
                ctx.fillStyle = beamGrad;
                ctx.fillRect(0, 0, cw, ch);
            }
        }

        // Dimension & Dynamic Event sky tints
        if (this.world.dimension === 'nether') {
            ctx.fillStyle = 'rgba(180, 40, 15, 0.22)';
            ctx.fillRect(0, 0, cw, ch);
        } else if (this.world.dimension === 'end') {
            ctx.fillStyle = 'rgba(30, 10, 60, 0.30)';
            ctx.fillRect(0, 0, cw, ch);
        }
        if (this.activeEvent?.type === 'blood_moon') {
            ctx.fillStyle = 'rgba(220, 20, 40, 0.24)';
            ctx.fillRect(0, 0, cw, ch);
        } else if (this.activeEvent?.type === 'solar_eclipse') {
            ctx.fillStyle = 'rgba(20, 15, 5, 0.48)';
            ctx.fillRect(0, 0, cw, ch);
        }
        // Extreme Temperature frost / heat vignette!
        if (this.rules.temperature && Math.abs(this.temperature) >= 62) {
            const tv = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.28, cw / 2, ch / 2, Math.max(cw, ch) * 0.68);
            tv.addColorStop(0, 'rgba(0,0,0,0)');
            tv.addColorStop(1, this.temperature > 0 ? 'rgba(234,88,12,0.34)' : 'rgba(56,189,248,0.36)');
            ctx.fillStyle = tv;
            ctx.fillRect(0, 0, cw, ch);
        }

        // Subtle cinematic radial depth vignette
        if (window.Expansion300) window.Expansion300.renderAtmosphere(this, ctx, cw, ch);
        const vig = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.34, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(4,8,20,0.34)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, cw, ch);

        // Subtle player locator ring on top of dense canopies so you NEVER lose your character!
        if (this.running && !this.player.dead) {
            const pTile = this.world.getTile(Math.floor(this.player.x), Math.floor(this.player.y + 1));
            const underCover = pTile && pTile.obj && window.OBJECT_DEFS[pTile.obj]?.kind === 'tree';
            if (underCover) {
                const [px, py] = worldToScreen(this.player.x, this.player.y, this.getSmoothElevLift(this.player.x, this.player.y, ts));
                ctx.save();
                ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
                ctx.lineWidth = 2;
                ctx.setLineDash([4, 3]);
                ctx.beginPath();
                ctx.arc(px, py - ts * 0.25, ts * 0.44, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }

        // Floating damage & pickup numbers
        ctx.save();
        ctx.textAlign = 'center';
        for (const ft of this.floatingTexts) {
            const [sx, sy] = worldToScreen(ft.x, ft.y, this.getSmoothElevLift(ft.x, ft.y, ts));
            ctx.font = ft.big ? 'bold 16px monospace' : 'bold 12px monospace';
            ctx.globalAlpha = Math.min(1, ft.life * 2);
            ctx.fillStyle = '#000';
            ctx.fillText(ft.text, sx + 1, sy + 1);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, sx, sy);
        }
        ctx.restore();

        // Cozy Dreamy Sleeping Overlay (fade to night → twinkling stars → warm dawn!)
        if (this.sleepAnim) {
            const p = Math.min(1, this.sleepAnim.timer / this.sleepAnim.duration);
            const fade = Math.sin(p * Math.PI);
            ctx.save();
            ctx.fillStyle = `rgba(6, 10, 28, ${(fade * 0.88).toFixed(3)})`;
            ctx.fillRect(0, 0, cw, ch);
            ctx.globalAlpha = fade;
            ctx.fillStyle = '#fef08a';
            for (let i = 0; i < 24; i++) {
                const sx = ((i * 197 + 43) % cw);
                const sy = ((i * 131 + 29) % (ch * 0.72));
                const tw = 1.5 + Math.abs(Math.sin(this.globalAnimTime * 4 + i)) * 2;
                ctx.fillRect(sx, sy, tw, tw);
            }
            ctx.font = 'bold 26px monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#e0f2fe';
            ctx.fillText(this.sleepAnim.skippedNight ? 'Sleeping until Dawn... Zzz' : 'Resting... Zzz', cw / 2, ch / 2);
            ctx.restore();
        }

        // Off-screen Waypoint Edge Indicators (◆ Name · Dist)
        if (this.running && this.waypoints.length > 0) {
            ctx.save();
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'center';
            for (const wp of this.waypoints) {
                const [sx, sy] = worldToScreen(wp.x, wp.y);
                const pad = 34;
                const onScreen = sx > pad && sx < cw - pad && sy > pad && sy < ch - pad;
                if (onScreen) {
                    ctx.fillStyle = wp.color || '#38bdf8';
                    ctx.fillText(`◆ ${wp.name}`, sx, sy - 10);
                } else {
                    const ang = Math.atan2(sy - ch / 2, sx - cw / 2);
                    const ex = Math.max(pad, Math.min(cw - pad, cw / 2 + Math.cos(ang) * (cw / 2 - 44)));
                    const ey = Math.max(pad + 18, Math.min(ch - pad - 56, ch / 2 + Math.sin(ang) * (ch / 2 - 58)));
                    const dist = Math.round(Math.hypot(wp.x - this.player.x, wp.y - this.player.y));
                    ctx.fillStyle = 'rgba(10,15,30,0.78)';
                    const txt = `◆ ${wp.name} · ${dist}m`;
                    const tw = ctx.measureText(txt).width + 10;
                    ctx.fillRect(ex - tw / 2, ey - 9, tw, 16);
                    ctx.fillStyle = wp.color || '#38bdf8';
                    ctx.fillText(txt, ex, ey + 2);
                }
            }
            ctx.restore();
        }
    }

    drawObject(ctx, tile, def, sx, sy, ts, sun = { x: 0.3, y: 0.3, alpha: 0.28 }, neighbors = {}) {
        const isMining = this.mining.key === `${tile.tx},${tile.ty}`;
        const jx = isMining ? (Math.random() - 0.5) * 4 : 0;
        const dx = Math.round(sx + jx);
        const dy = Math.round(sy);
        const north = neighbors && neighbors.north ? neighbors.north : null;
        const south = neighbors && neighbors.south ? neighbors.south : null;
        const west = neighbors && neighbors.west ? neighbors.west : null;
        const east = neighbors && neighbors.east ? neighbors.east : null;

        if (def.kind === 'tree') {
            const scale = def.scale || 1.0;
            const s = window.assets.config.sprites[def.sprite];
            if (s) {
                const drawW = ts * (s.w / 16) * 0.85 * scale;
                const drawH = ts * (s.h / 16) * 0.76 * scale;
                // Soft two-layer directional ground shadow driven by sun position!
                ctx.save();
                ctx.fillStyle = 'rgba(5,10,20,0.16)';
                ctx.beginPath();
                ctx.ellipse(dx + ts * 0.5 + sun.x * ts * 0.78, sy + ts * 0.94 + sun.y * ts * 0.24, drawW * 0.54, ts * 0.28, sun.x * 0.25, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = `rgba(5,10,20,${Math.min(0.36, sun.alpha + 0.06).toFixed(2)})`;
                ctx.beginPath();
                ctx.ellipse(dx + ts * 0.5 + sun.x * ts * 0.52, sy + ts * 0.92 + sun.y * ts * 0.18, drawW * 0.38, ts * 0.19, sun.x * 0.25, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                // Wide canopy transparency fade when player is near or behind dense trees!
                const behindTree = this.running
                    && Math.abs(this.player.x - (tile.tx + 0.5)) < 1.35
                    && this.player.y < tile.ty + 1.15
                    && this.player.y > tile.ty - 2.6;
                const sway = Math.sin(this.globalAnimTime * 1.45 + tile.tx * 0.7 + tile.ty * 0.5) * 0.028;
                ctx.save();
                if (behindTree) ctx.globalAlpha = 0.28;
                ctx.translate(dx + ts / 2, sy + ts + 2);
                ctx.transform(1, 0, sway, 1, 0, 0);
                window.assets.drawSprite(ctx, def.sprite, -drawW / 2, -drawH, drawW, drawH);
                ctx.restore();
            }
        } else if (def.kind === 'wall') {
            const isWall = (nb) => !!(nb && nb.elev === tile.elev && nb.obj && window.OBJECT_DEFS[nb.obj]?.kind === 'wall');
            const hasN = isWall(north);
            const hasS = isWall(south);
            const hasW = isWall(west);
            const hasE = isWall(east);
            const w = hasE ? ts + 1 : ts;

            if (hasS) {
                // Seamless interior/top surface strictly inside tile bounds (zero overlap with south wall)
                window.assets.drawSprite(ctx, def.sprite, dx, dy, w, ts + 1);
                ctx.fillStyle = 'rgba(255,255,255,0.06)';
                ctx.fillRect(dx, dy, w, ts + 1);
            } else {
                // Exposed front wall: clean tile-bounded 2.5D top cap + vertical south face
                const topH = Math.round(ts * 0.46);
                const faceY = dy + topH;
                const faceH = ts - topH;

                // Soft grounded floor shadow strictly below the wall base
                ctx.fillStyle = `rgba(0,0,0,${Math.min(0.32, sun.alpha * 0.78).toFixed(2)})`;
                ctx.fillRect(dx + Math.round(sun.x * 3), dy + ts, w, Math.max(3, Math.round(ts * 0.14)));

                // Top cap
                window.assets.drawSprite(ctx, def.sprite, dx, dy, w, topH);
                ctx.fillStyle = 'rgba(255,255,255,0.06)';
                ctx.fillRect(dx, dy, w, topH);

                // Vertical shaded front face
                window.assets.drawSprite(ctx, def.sprite, dx, faceY, w, faceH);
                const faceGrad = ctx.createLinearGradient(0, faceY, 0, faceY + faceH);
                faceGrad.addColorStop(0, 'rgba(0,0,0,0.24)');
                faceGrad.addColorStop(1, 'rgba(0,0,0,0.46)');
                ctx.fillStyle = faceGrad;
                ctx.fillRect(dx, faceY, w, faceH);

                // Crisp architectural plank / masonry detail aligned across adjacent tiles
                if (tile.obj === 'wood_wall') {
                    const plankH = Math.max(4, Math.floor(faceH / 3));
                    for (let r = 1; r < 3; r++) {
                        const py = faceY + r * plankH;
                        if (py < dy + ts - 2) {
                            ctx.fillStyle = 'rgba(0,0,0,0.28)';
                            ctx.fillRect(dx, py, w, 1);
                            ctx.fillStyle = 'rgba(255,255,255,0.07)';
                            ctx.fillRect(dx, py + 1, w, 1);
                        }
                    }
                    // Timber end grain posts on exposed outer corners
                    if (!hasW) {
                        ctx.fillStyle = 'rgba(0,0,0,0.22)';
                        ctx.fillRect(dx, faceY, 3, faceH);
                    }
                    if (!hasE) {
                        ctx.fillStyle = 'rgba(0,0,0,0.26)';
                        ctx.fillRect(dx + ts - 3, faceY, 3, faceH);
                    }
                } else {
                    // Running-bond brick mortar courses aligned pixel-for-pixel across horizontal walls
                    const midY = faceY + Math.floor(faceH / 2);
                    ctx.fillStyle = 'rgba(0,0,0,0.34)';
                    ctx.fillRect(dx, midY, w, 1);
                    ctx.fillStyle = 'rgba(255,255,255,0.06)';
                    ctx.fillRect(dx, midY + 1, w, 1);
                    const j1 = Math.floor(ts * 0.5);
                    const j2 = (tile.tx & 1) === 0 ? Math.floor(ts * 0.25) : Math.floor(ts * 0.75);
                    ctx.fillStyle = 'rgba(0,0,0,0.30)';
                    ctx.fillRect(dx + j1, faceY, 1, Math.floor(faceH / 2));
                    ctx.fillRect(dx + j2, midY, 1, faceH - Math.floor(faceH / 2));
                }

                // Ledge lip separating top cap from front face
                ctx.fillStyle = 'rgba(255,255,255,0.16)';
                ctx.fillRect(dx, faceY - 2, w, 2);
                ctx.fillStyle = 'rgba(0,0,0,0.42)';
                ctx.fillRect(dx, faceY, w, 2);

                // Ground contact AO strip at very bottom of wall face
                ctx.fillStyle = 'rgba(0,0,0,0.38)';
                ctx.fillRect(dx, dy + ts - 2, w, 2);
            }

            // Outer edge bevels ONLY on exposed sides (no inner seams between connected walls!)
            if (!hasN) {
                ctx.fillStyle = 'rgba(255,255,255,0.24)';
                ctx.fillRect(dx, dy, w, 2);
            }
            if (!hasW) {
                ctx.fillStyle = 'rgba(255,255,255,0.14)';
                ctx.fillRect(dx, dy, 2, hasS ? ts + 1 : Math.round(ts * 0.46));
            }
            if (!hasE) {
                ctx.fillStyle = 'rgba(0,0,0,0.26)';
                ctx.fillRect(dx + ts - 2, dy, 2, hasS ? ts + 1 : Math.round(ts * 0.46));
            }
        } else if (def.kind === 'arch') {
            // Dramatic Cliffside Mine Entrance Arch (clipped to a rounded archway so no square corners show!)
            const w = ts * 1.95;
            const h = ts * 1.72;
            const ax = Math.round(dx + (ts - w) / 2);
            const ay = Math.round(dy + ts - h);
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.42)';
            ctx.beginPath();
            ctx.ellipse(dx + ts * 0.5, dy + ts * 0.94, ts * 0.95, ts * 0.28, 0, 0, Math.PI * 2);
            ctx.fill();
            // Clip out the square grass/stone corners of the sheet tile using a clean dome arch
            ctx.beginPath();
            const r = w * 0.48;
            ctx.arc(ax + w * 0.5, ay + r + 2, r, Math.PI, 0, false);
            ctx.lineTo(ax + w, dy + ts);
            ctx.lineTo(ax, dy + ts);
            ctx.closePath();
            ctx.clip();
            window.assets.drawSprite(ctx, def.sprite, ax, ay, w, h + 4);
            ctx.restore();
            // Subtle stone archway rim outline for crisp 3D integration
            ctx.save();
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(ax + w * 0.5, ay + w * 0.48 + 2, w * 0.48, Math.PI, 0, false);
            ctx.stroke();
            ctx.restore();
        } else if (def.kind === 'ladder' || tile.obj === 'rope_ladder') {
            // Crisp wooden / rope ladder instead of prop_fence stone arch
            const lx = dx + Math.round(ts * 0.24);
            const lw = Math.round(ts * 0.52);
            ctx.fillStyle = tile.obj === 'rope_ladder' ? '#ca8a04' : '#5c3a21';
            ctx.fillRect(lx, dy + 2, 4, ts - 4);
            ctx.fillRect(lx + lw - 4, dy + 2, 4, ts - 4);
            ctx.fillStyle = tile.obj === 'rope_ladder' ? '#fde047' : '#b45309';
            for (let r = 0; r < 4; r++) {
                ctx.fillRect(lx + 2, dy + 6 + r * Math.floor((ts - 12) / 3), lw - 4, 3);
            }
        } else if (def.kind === 'fence') {
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(dx + 4, sy + ts - 4, ts - 8, 4);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(dx + 5, dy + 6, 6, ts - 8);
            ctx.fillRect(dx + ts - 11, dy + 6, 6, ts - 8);
            ctx.fillStyle = '#b45309';
            ctx.fillRect(dx + 2, dy + 12, ts - 4, 5);
            ctx.fillRect(dx + 2, dy + 22, ts - 4, 5);
        } else if (def.kind === 'sign') {
            ctx.fillStyle = '#78350f';
            ctx.fillRect(dx + Math.round(ts * 0.44), dy + Math.round(ts * 0.45), 5, Math.round(ts * 0.5));
            ctx.fillStyle = '#b45309';
            ctx.fillRect(dx + 6, dy + 6, ts - 12, Math.round(ts * 0.42));
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(dx + 10, dy + 11, ts - 20, 2);
            ctx.fillRect(dx + 10, dy + 16, ts - 24, 2);
        } else if (def.kind === 'dummy') {
            ctx.fillStyle = '#78350f';
            ctx.fillRect(dx + Math.round(ts * 0.45), dy + Math.round(ts * 0.35), 5, Math.round(ts * 0.6));
            ctx.fillStyle = '#d97706';
            ctx.fillRect(dx + 8, dy + Math.round(ts * 0.38), ts - 16, 6);
            ctx.fillStyle = '#fde68a';
            ctx.beginPath();
            ctx.arc(dx + ts * 0.5, dy + Math.round(ts * 0.25), Math.round(ts * 0.16), 0, Math.PI * 2);
            ctx.fill();
        } else if (def.kind === 'door') {
            window.assets.drawSpriteFitted(ctx, def.sprite, dx, dy - Math.round(ts * 0.06), ts, Math.round(ts * 1.06), tile.obj === 'door_open' ? { alpha: 0.35 } : null);
        } else if (def.kind === 'ore' || def.kind === 'rock') {
            // Directional rock shadow
            ctx.save();
            ctx.fillStyle = `rgba(0,0,0,${sun.alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(dx + ts * 0.5 + sun.x * ts * 0.35, sy + ts * 0.88, ts * 0.52, ts * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            window.assets.drawSpriteFitted(ctx, def.sprite, dx - ts * 0.1, sy - ts * 0.42, ts * 1.2, ts * 1.42);
            if (def.overlay) {
                window.assets.drawSprite(ctx, def.overlay, dx + ts * 0.22, sy + ts * 0.12, ts * 0.26, ts * 0.24);
                window.assets.drawSprite(ctx, def.overlay, dx + ts * 0.56, sy + ts * 0.32, ts * 0.24, ts * 0.22);
                window.assets.drawSprite(ctx, def.overlay, dx + ts * 0.30, sy + ts * 0.52, ts * 0.26, ts * 0.24);
            }
            // Subtle glowing aura for Mana Crystal nodes!
            if (tile.obj === 'crystal_node') {
                const pulse = 0.22 + Math.sin(this.globalAnimTime * 3.5 + tile.tx) * 0.1;
                ctx.save();
                ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(dx + ts * 0.5, sy + ts * 0.3, ts * 0.62, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        } else if (def.kind === 'bed') {
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.fillRect(dx + 3, sy + ts * 0.78, ts - 4, 8);
            window.assets.drawSpriteFitted(ctx, def.sprite, dx, sy - ts * 0.45, ts, ts * 1.5);
        } else if (def.kind === 'station' && tile.obj === 'furnace') {
            ctx.fillStyle = 'rgba(0,0,0,0.32)';
            ctx.beginPath();
            ctx.ellipse(dx + ts * 0.5, sy + ts * 0.88, ts * 0.54, ts * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();
            window.assets.drawSpriteFitted(ctx, def.sprite, dx - ts * 0.06, sy - ts * 0.52, ts * 1.12, ts * 1.52);
        } else {
            ctx.fillStyle = 'rgba(0,0,0,0.24)';
            ctx.beginPath();
            ctx.ellipse(dx + ts * 0.5, sy + ts * 0.86, ts * 0.42, ts * 0.16, 0, 0, Math.PI * 2);
            ctx.fill();
            // #4 Wall-mounted torch lift when directly south of a wall tile
            const torchWallMount = tile.obj === 'torch' && north && north.obj && window.OBJECT_DEFS[north.obj]?.kind === 'wall';
            const propY = torchWallMount ? dy - Math.round(ts * 0.36) : sy - ts * 0.12;
            window.assets.drawSpriteFitted(ctx, def.sprite, dx, propY, ts, ts * 1.12);
            if (def.animatedFire) {
                const fw = tile.obj === 'bonfire' ? ts * 0.94 : ts * 0.58;
                const fh = tile.obj === 'bonfire' ? ts * 1.28 : ts * 0.82;
                window.assets.drawAnim(ctx, 'fire', this.globalAnimTime + tile.tx * 0.3, dx + (ts - fw) / 2, (torchWallMount ? propY + ts * 0.52 : sy + ts * 0.52) - fh, fw, fh);
            }
        }

        // Mining progress bar + #2 Progressive pixel crack overlay
        if (isMining && this.mining.progress > 0) {
            const pct = Math.min(1, this.mining.progress / def.hp);
            if (window.drawMiningCracks) window.drawMiningCracks(ctx, dx, dy, ts, pct);
            ctx.fillStyle = 'rgba(0,0,0,0.78)';
            ctx.fillRect(sx + 2, sy - 10, ts - 4, 6);
            ctx.fillStyle = '#facc15';
            ctx.fillRect(sx + 3, sy - 9, (ts - 6) * pct, 4);
        }
        // #13 Floating custom label for Wooden Signs
        if (tile.obj === 'sign') {
            const sd = this.world.deltas.get(`${tile.tx},${tile.ty}`);
            if (sd && sd.signText) {
                ctx.save();
                ctx.font = 'bold 10px monospace';
                ctx.textAlign = 'center';
                const tw = ctx.measureText(sd.signText).width + 10;
                ctx.fillStyle = 'rgba(30,20,10,0.85)';
                ctx.fillRect(dx + ts / 2 - tw / 2, dy - 18, tw, 15);
                ctx.fillStyle = '#fef3c7';
                ctx.fillText(sd.signText, dx + ts / 2, dy - 7);
                ctx.restore();
            }
        }
    }

    _hexToRgb(hex) {
        if (!hex || hex[0] !== '#') return [61, 139, 30];
        if (!this._hexCache) this._hexCache = new Map();
        let cached = this._hexCache.get(hex);
        if (cached) return cached;
        const v = parseInt(hex.slice(1), 16);
        cached = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
        this._hexCache.set(hex, cached);
        return cached;
    }

    renderMinimap(force = true) {
        const mctx = this.minimapCtx;
        if (!mctx || !this.world) return;
        // Keep display canvas ultra-sharp (320x320, 2x retina) for crystal-clear text/icons, while computing terrain at fast 64x64!
        const size = 320;
        const tSize = 64;
        if (this.minimapCanvas.width !== size || this.minimapCanvas.height !== size) {
            this.minimapCanvas.width = size;
            this.minimapCanvas.height = size;
        }
        if (!this._mmTerrainCanvas) {
            this._mmTerrainCanvas = document.createElement('canvas');
            this._mmTerrainCanvas.width = tSize;
            this._mmTerrainCanvas.height = tSize;
            this._mmTerrainCtx = this._mmTerrainCanvas.getContext('2d');
        }
        const rad = this.minimapRadius || 48;
        const px = Math.floor(this.player.x);
        const py = Math.floor(this.player.y);
        if (!force && this._lastMinimapDim === this.world.dimension && this._lastMinimapRad === rad
            && Math.hypot(px - (this._lastMinimapX ?? -9999), py - (this._lastMinimapY ?? -9999)) < 5) {
            return;
        }
        this._lastMinimapX = px;
        this._lastMinimapY = py;
        this._lastMinimapDim = this.world.dimension;
        this._lastMinimapRad = rad;

        if (!this._mmImg || this._mmImg.width !== tSize || this._mmImg.height !== tSize) {
            this._mmImg = this._mmTerrainCtx.createImageData(tSize, tSize);
            this._mmElev = new Int8Array(tSize * tSize);
        }
        const img = this._mmImg;
        const data = img.data;
        const tierCache = this._mmElev;
        const invSize = (rad * 2) / tSize;
        const ox = px - rad;
        const oy = py - rad;
        const cs = 16;
        const chunks = this.world.chunks;
        const deltas = this.world.deltas;
        const hasDeltas = deltas.size > 0;
        const biomes = this.biomes;
        const biomeRgb = this._mmBiomeRgb || (this._mmBiomeRgb = {});

        for (let sy = 0; sy < tSize; sy++) {
            const wy = Math.floor(oy + sy * invSize);
            const cy = Math.floor(wy / cs);
            const ly = ((wy % cs) + cs) % cs;
            const rowOff = sy * tSize;
            for (let sx = 0; sx < tSize; sx++) {
                const wx = Math.floor(ox + sx * invSize);
                const ci = rowOff + sx;
                const idx = ci * 4;

                const cx = Math.floor(wx / cs);
                const chunk = chunks.get(`${cx},${cy}`);
                const lx = ((wx % cs) + cs) % cs;
                const tile = chunk ? chunk[ly * cs + lx] : null;

                let biomeId, elev, rgb;
                if (tile) {
                    biomeId = tile.biome;
                    elev = tile.elev;
                } else {
                    elev = this.world.getElevationTier(wx, wy);
                    biomeId = elev === 0 ? 'meadow' : this.world.getBiomeAt(wx, wy);
                }
                tierCache[ci] = elev;

                if (elev === 0) {
                    rgb = (tile && tile.groundType === 'deep_water') ? [22, 50, 184] : [45, 92, 224];
                } else if (elev >= 4) {
                    rgb = [238, 243, 248];
                } else if (elev === 3) {
                    rgb = biomeId === 'snow' ? [232, 238, 246] : [118, 124, 130];
                } else {
                    const pal = {
                        meadow: [58, 156, 34], forest: [29, 112, 25], autumn: [201, 98, 26],
                        jungle: [24, 128, 38], swamp: [56, 108, 62], desert: [223, 206, 142],
                        highlands: [92, 134, 52], mountains: [111, 117, 122], snow: [236, 242, 248]
                    };
                    rgb = pal[biomeId] || biomeRgb[biomeId];
                    if (!rgb) {
                        rgb = this._hexToRgb(biomes[biomeId]?.color || '#3a9c22');
                        biomeRgb[biomeId] = rgb;
                    }
                }

                // Stipple + cream-tan sandy shoreline rim
                const hsh = Math.imul(wx ^ (wy << 1), 374761393) + Math.imul(wy, 668265263);
                let shade = (elev === 0 ? 0 : (elev - 1) * 10) + (((hsh ^ (hsh >>> 13)) & 15) - 7) * 1.4;
                if (elev > 0 && sy > 0 && sx > 0 && (tierCache[ci - 1] === 0 || tierCache[ci - tSize] === 0)) {
                    rgb = [235, 226, 168];
                    shade = 0;
                }

                if (hasDeltas) {
                    const d = deltas.get(`${wx},${wy}`);
                    if (d) {
                        if (d.groundType === 'wood_floor' || d.groundType === 'bridge') { rgb = [166, 108, 56]; shade = 4; }
                        else if (d.groundType === 'stone_road' || d.groundType === 'structure') { rgb = [125, 138, 156]; shade = 4; }
                        if (d.obj === 'chest') { rgb = [250, 204, 21]; shade = 16; }
                        else if (d.obj === 'nether_portal' || d.obj === 'end_portal') { rgb = [56, 189, 248]; shade = 16; }
                        else if (d.obj && d.obj.includes('wall')) { rgb = [215, 222, 232]; shade = 6; }
                    }
                }

                data[idx]     = Math.max(0, Math.min(255, rgb[0] + shade));
                data[idx + 1] = Math.max(0, Math.min(255, rgb[1] + shade));
                data[idx + 2] = Math.max(0, Math.min(255, rgb[2] + shade));
                data[idx + 3] = 255;
            }
        }
        this._mmTerrainCtx.putImageData(img, 0, 0);
        mctx.imageSmoothingEnabled = false;
        mctx.drawImage(this._mmTerrainCanvas, 0, 0, size, size);

        const toMap = (wx, wy) => [
            ((wx - px) / (rad * 2) + 0.5) * size,
            ((wy - py) / (rad * 2) + 0.5) * size
        ];

        // Soft cartographic inner vignette & faint gridlines
        mctx.strokeStyle = 'rgba(255,255,255,0.06)';
        mctx.lineWidth = 1;
        mctx.beginPath();
        mctx.moveTo(size / 2, 0); mctx.lineTo(size / 2, size);
        mctx.moveTo(0, size / 2); mctx.lineTo(size, size / 2);
        mctx.stroke();

        // Bed respawn pin
        if (this.player.bedPos) {
            const [bx, by] = toMap(this.player.bedPos.tx, this.player.bedPos.ty);
            if (bx > 3 && bx < size - 3 && by > 3 && by < size - 3) {
                mctx.fillStyle = '#f472b6';
                mctx.strokeStyle = '#fff';
                mctx.lineWidth = 1.5;
                mctx.fillRect(bx - 3.5, by - 3.5, 7, 7);
                mctx.strokeRect(bx - 3.5, by - 3.5, 7, 7);
            }
        }

        // Parked Vehicles
        for (const v of this.vehicles) {
            const [vx, vy] = toMap(v.x, v.y);
            if (vx < 2 || vx > size - 2 || vy < 2 || vy > size - 2) continue;
            mctx.fillStyle = '#facc15';
            mctx.strokeStyle = '#0f172a';
            mctx.lineWidth = 1;
            mctx.beginPath(); mctx.arc(vx, vy, 3.2, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
        }

        // Friendly NPCs
        for (const n of this.npcs) {
            const [nx, ny] = toMap(n.x, n.y);
            if (nx < 2 || nx > size - 2 || ny < 2 || ny > size - 2) continue;
            mctx.fillStyle = '#4ade80';
            mctx.strokeStyle = '#052e16';
            mctx.lineWidth = 1.2;
            mctx.beginPath(); mctx.arc(nx, ny, 3, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
        }

        // Enemies & Bosses
        for (const e of this.enemies) {
            const [ex, ey] = toMap(e.x, e.y);
            if (ex < 2 || ex > size - 2 || ey < 2 || ey > size - 2) continue;
            mctx.fillStyle = e.isBoss ? '#f43f5e' : '#ef4444';
            mctx.strokeStyle = '#fff';
            mctx.lineWidth = e.isBoss ? 1.5 : 0.8;
            mctx.beginPath(); mctx.arc(ex, ey, e.isBoss ? 4.8 : 2.4, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
        }

        // Custom Waypoint Diamond Beacons (clamped to edge with arrow if off-map!)
        for (const wp of this.waypoints) {
            let [wx, wy] = toMap(wp.x, wp.y);
            const offMap = wx < 6 || wx > size - 6 || wy < 6 || wy > size - 6;
            if (offMap) {
                wx = Math.max(8, Math.min(size - 8, wx));
                wy = Math.max(8, Math.min(size - 8, wy));
            }
            mctx.save();
            mctx.translate(wx, wy);
            mctx.fillStyle = wp.color || '#38bdf8';
            mctx.strokeStyle = '#0f172a';
            mctx.lineWidth = 1.4;
            mctx.beginPath();
            mctx.moveTo(0, -5);
            mctx.lineTo(4.5, 0);
            mctx.lineTo(0, 5);
            mctx.lineTo(-4.5, 0);
            mctx.closePath();
            mctx.fill();
            mctx.stroke();
            mctx.restore();
        }

        // Crisp Player Marker Chevron
        mctx.save();
        mctx.translate(size / 2, size / 2);
        const dir = this.player.facingX >= 0 ? 0 : Math.PI;
        mctx.rotate(dir);
        mctx.fillStyle = '#ffffff';
        mctx.strokeStyle = '#0f172a';
        mctx.lineWidth = 1.4;
        mctx.beginPath();
        mctx.moveTo(5.5, 0);
        mctx.lineTo(-4, -3.5);
        mctx.lineTo(-2, 0);
        mctx.lineTo(-4, 3.5);
        mctx.closePath();
        mctx.fill();
        mctx.stroke();
        mctx.restore();

        // Cardinal compass marks
        mctx.save();
        mctx.font = 'bold 9px monospace';
        mctx.textAlign = 'center';
        mctx.fillStyle = 'rgba(255,255,255,0.85)';
        mctx.shadowColor = '#000';
        mctx.shadowBlur = 3;
        mctx.fillText('N', size / 2, 10);
        mctx.fillText('S', size / 2, size - 4);
        mctx.fillText('W', 7, size / 2 + 3);
        mctx.fillText('E', size - 7, size / 2 + 3);
        mctx.restore();

        const coordEl = document.getElementById('minimapCoords');
        if (coordEl) coordEl.textContent = `${px}, ${py}`;
    }

    // ============ UI SYNC ============

    updateHUD() {
        if (!this.player || !this.world) return;
        const setBar = (id, cur, max) => {
            const el = document.getElementById(id);
            if (el) el.style.width = `${Math.max(0, Math.min(100, (cur / max) * 100))}%`;
        };
        // Render crisp Minecraft/Zelda-style Hearts (1 Heart = 10 HP)!
        const heartsRow = document.getElementById('heartsRow');
        const effMax = this.player.getEffectiveMaxHealth();
        if (heartsRow) {
            const totalHearts = Math.ceil(effMax / 10);
            const cur = Math.max(0, this.player.health);
            let html = '';
            for (let i = 0; i < totalHearts; i++) {
                const rem = cur - i * 10;
                if (rem >= 10) html += '<span class="heart full" title="Full Heart">♥</span>';
                else if (rem >= 4) html += '<span class="heart half" title="Half Heart">♥</span>';
                else html += '<span class="heart empty" title="Empty Heart">♡</span>';
            }
            heartsRow.innerHTML = html;
        }
        const vig = document.getElementById('lowHpVignette');
        if (vig) vig.classList.toggle('hidden', this.player.dead || this.player.health > effMax * 0.25);

        // #9 Live Status Effects pills above hearts
        const stRow = document.getElementById('statusEffectsRow');
        if (stRow) {
            const pills = [];
            if (this.player.ironskinTimer > 0) pills.push(`<span class="status-pill" style="border-color:#94a3b8">🛡 Defense ${Math.ceil(this.player.ironskinTimer)}s</span>`);
            if (this.player.heatResistTimer > 0) pills.push(`<span class="status-pill" style="border-color:#38bdf8">❄ Cool ${Math.ceil(this.player.heatResistTimer)}s</span>`);
            if (this.player.coldResistTimer > 0) pills.push(`<span class="status-pill" style="border-color:#fb923c">🔥 Warm ${Math.ceil(this.player.coldResistTimer)}s</span>`);
            if (this.player.speedBuffTimer > 0) pills.push(`<span class="status-pill" style="border-color:#4ade80">⚡ Swift ${Math.ceil(this.player.speedBuffTimer)}s</span>`);
            if (this.player.mounted) pills.push(`<span class="status-pill" style="border-color:#facc15">🐎 Mounted</span>`);
            if (this.raftActive && this.player.inWater) pills.push(`<span class="status-pill" style="border-color:#38bdf8">🛶 Rafting</span>`);
            if (this.player.hasWolf) pills.push(`<span class="status-pill" style="border-color:#cbd5e1">🐺 Wolf</span>`);
            stRow.innerHTML = pills.join('');
        }

        // #17 Pinned Recipe HUD Tracker
        const pinChip = document.getElementById('pinnedRecipeChip');
        if (pinChip) {
            if (this.pinnedRecipeId) {
                const pr = this.crafting.recipes.find(r => r.id === this.pinnedRecipeId);
                if (pr) {
                    const nm = this.items[pr.result]?.name || pr.result;
                    const parts = Object.entries(pr.ingredients || {}).map(([id, need]) => {
                        const have = this.player.inventory[id] || 0;
                        return `${this.items[id]?.name || id} ${have}/${need}`;
                    }).join(' · ');
                    pinChip.textContent = `📌 ${nm}: ${parts}`;
                    pinChip.classList.remove('hidden');
                } else {
                    pinChip.classList.add('hidden');
                }
            } else {
                pinChip.classList.add('hidden');
            }
        }
        setBar('mpBar', this.player.mana, this.player.maxMana);
        setBar('hungerBar', this.player.hunger, this.player.maxHunger);
        if (this.pack) setBar('staminaBar', this.pack.stamina, this.pack.maxStamina);
        setBar('xpBar', this.player.xp, this.player.xpToNext);

        document.getElementById('mpText').textContent = `${Math.floor(this.player.mana)}/${this.player.maxMana}`;
        document.getElementById('hungerText').textContent = `${Math.floor(this.player.hunger)}%`;
        const tempBadge = document.getElementById('tempBadge');
        if (tempBadge) {
            const t = Math.round(this.temperature);
            tempBadge.textContent = t <= -50 ? `❄ ${t}°` : (t >= 50 ? `🔥 +${t}°` : `🌡 OK`);
            tempBadge.style.color = t <= -50 ? '#38bdf8' : (t >= 50 ? '#fb923c' : '#4ade80');
        }
        document.getElementById('lvlBadge').textContent = `LV ${this.player.level}`;
        document.getElementById('defBadge').textContent = `DEF ${this.player.getDefense()}`;
        document.getElementById('coinBadge').textContent = `🪙 ${this.player.inventory.coin || 0} · ✨ ${this.player.essence || 0}`;

        const biomeId = this.world.getBiomeAt(this.player.x, this.player.y);
        const bObj = this.biomes[biomeId] || {};
        const bName = bObj.name || biomeId;
        const bTier = bObj.tier ? `T${bObj.tier} ` : '';
        const phase = this.isNight() ? '🌙 Night' : (this.worldTime > 0.68 ? '🌅 Dusk' : '☀️ Day');
        const modeTag = this.player.mode !== 'survival' ? ` [${this.player.mode.toUpperCase()}]` : '';
        const dimTag = this.world.dimension !== 'overworld' ? ` · ${this.world.dimension.toUpperCase()}` : '';
        const hmTag = this.world.hardmode ? ' · ASCENDED' : '';
        const evtTag = this.activeEvent ? ` · ⚡${this.activeEvent.name}${this.activeEvent.type === 'raid' ? ` (${this.activeEvent.killsNeeded} left)` : ''}` : '';
        const seasonTag = this.getSeason();
        const ewTag = this.world.dimension === 'overworld' ? this.getEffectiveWeather(biomeId) : 'clear';
        const weatherStr = ewTag === 'rain' ? ' · 🌧 Rain' : (ewTag === 'storm' ? ' · ⛈ Storm' : (ewTag === 'sandstorm' ? ' · 🏜 Sandstorm' : (ewTag === 'blizzard' ? ' · ❄ Blizzard' : '')));
        document.getElementById('worldStatus').textContent = `Day ${this.day} · ${seasonTag} · ${phase}${weatherStr} · ${bTier}${bName}${dimTag}${hmTag}${modeTag}${evtTag}`;

        // Live progression goal tracker for zero-gear survival start!
        const goalEl = document.getElementById('goalTracker');
        if (goalEl) {
            const inv = this.player.inventory;
            const has = (k) => (inv[k] || 0) > 0;
            const stations = this.world.getNearbyStations(this.player.x, this.player.y, 14);
            let goal = 'Slay a Boss! Craft War Horn or Skull Relic';
            if (!has('wood') && !has('wood_plank') && !has('wood_pickaxe')) goal = 'Gather Sticks, Stones & Berries (L-Click / E)';
            else if (!has('wood_pickaxe') && !has('stone_pickaxe') && !has('iron_pickaxe')) goal = 'Craft Wood Plank & Wood Pickaxe [C]';
            else if (!has('workbench') && !stations.has('workbench')) goal = 'Craft & Place a Workbench [C]';
            else if (!has('bonfire') && !stations.has('bonfire')) goal = 'Build a Bonfire for Night Safety [C]';
            else if (!has('stone_pickaxe') && !has('copper_pickaxe') && !has('iron_pickaxe')) goal = 'Mine Stone & Craft Stone Pickaxe [C]';
            else if (!has('furnace') && !stations.has('furnace')) goal = 'Craft & Place a Furnace (10 Stone + 2 Coal)';
            else if (!has('iron_bar') && !has('iron_pickaxe') && !has('iron_sword')) goal = 'Mine Iron Ore & Smelt Iron Bars';
            else if (!has('crystal_blade') && !has('crystal_staff')) goal = 'Explore Frostpeak for Mana Crystals & Bosses!';
            goalEl.textContent = `Goal: ${goal}`;
        }

        // Boss bar
        const boss = this.enemies.find(e => e.isBoss);
        const bossEl = document.getElementById('bossBarWrap');
        if (boss) {
            bossEl.classList.remove('hidden');
            document.getElementById('bossName').textContent = boss.name;
            document.getElementById('bossHpFill').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
            document.getElementById('bossHpText').textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
        } else {
            bossEl.classList.add('hidden');
        }
    }

    renderHotbar() {
        const bar = document.getElementById('hotbar');
        if (!bar || !this.player) return;
        bar.innerHTML = '';
        for (let i = 0; i < 9; i++) {
            const slot = document.createElement('button');
            slot.type = 'button';
            slot.className = `hotbar-slot ${i === this.player.selectedSlot ? 'active' : ''}`;
            const id = this.player.hotbar[i];
            const count = id ? (this.player.inventory[id] || 0) : 0;
            const def = id && this.items[id];

            if (id && count > 0 && def) {
                const icon = window.assets.getIconDataURL(def.sprite, 36, def.tint);
                slot.classList.add(`rarity-${def.rarity || 'common'}`);
                slot.title = def.name;
                slot.innerHTML = `<span class="slot-key">${i + 1}</span><img src="${icon}" alt="${def.name}">${count > 1 ? `<span class="slot-count">${count}</span>` : ''}`;
            } else {
                slot.innerHTML = `<span class="slot-key">${i + 1}</span>`;
            }
            slot.addEventListener('click', () => {
                this.player.selectedSlot = i;
                this.renderHotbar();
            });
            if (id && count > 0) {
                slot.draggable = true;
                slot.addEventListener('dragstart', (e) => {
                    e.dataTransfer.setData('text/plain', JSON.stringify({ from: 'hotbar', slot: i, id }));
                    e.dataTransfer.effectAllowed = 'move';
                });
            }
            slot.addEventListener('dragover', (e) => {
                e.preventDefault();
                slot.classList.add('drag-over');
            });
            slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
            slot.addEventListener('drop', (e) => {
                e.preventDefault();
                slot.classList.remove('drag-over');
                try {
                    const payload = JSON.parse(e.dataTransfer.getData('text/plain') || '{}');
                    if (payload.from === 'hotbar' && typeof payload.slot === 'number') {
                        const tmp = this.player.hotbar[i];
                        this.player.hotbar[i] = this.player.hotbar[payload.slot];
                        this.player.hotbar[payload.slot] = tmp;
                    } else if (payload.from === 'bag' && payload.id) {
                        if (this.player.mode === 'creative' && !(this.player.inventory[payload.id] > 0)) {
                            const d = this.items[payload.id] || {};
                            this.player.addItem(payload.id, (d.stack || d.maxStack || 1) > 1 ? 16 : 1);
                        }
                        // Prevent the same item appearing in multiple hotbar slots
                        for (let k = 0; k < 9; k++) {
                            if (this.player.hotbar[k] === payload.id) this.player.hotbar[k] = null;
                        }
                        this.player.hotbar[i] = payload.id;
                    }
                    this.player.selectedSlot = i;
                    window.sfx.uiClick();
                    this.renderHotbar();
                    this.renderInventoryModal();
                } catch (_) {}
            });
            bar.appendChild(slot);
        }

        const sel = this.player.getSelectedItem();
        const label = document.getElementById('selectedItemLabel');
        if (label) label.textContent = sel ? sel.name : 'Empty Hand (Mine/Interact)';
    }

    renderCraftingPanel() {
        const list = document.getElementById('craftingList');
        if (!list || !this.player) return;

        // Main Craft Menu [C] ONLY shows Hand-Craftable recipes (no workbench required!)
        const recipes = this.crafting.getRecipes(this.activeCategory, 'hand');
        const handOnlySet = new Set(['hand']);
        list.innerHTML = '';
        if (recipes.length === 0) {
            list.innerHTML = '<div class="save-empty">No hand-craftable recipes in this category. Open a placed workbench with [E]!</div>';
            return;
        }
        for (const r of recipes) {
            list.appendChild(this._buildRecipeCard(r, handOnlySet, () => {
                this.renderHotbar();
                this.renderInventoryModal();
                this.renderCraftingPanel();
            }));
        }
    }

    _buildRecipeCard(r, stationsSet, onCrafted) {
        const itemDef = this.items[r.result] || { name: r.result, sprite: 'icon_stone_chunk' };
        const check = this.crafting.canCraft(r, this.player, stationsSet);
        const icon = window.assets.getIconDataURL(itemDef.sprite, 38, itemDef.tint);
        const ingText = Object.entries(r.ingredients)
            .map(([id, cnt]) => {
                const have = this.player.inventory[id] || 0;
                const cls = have >= cnt ? 'ok' : 'low';
                return `<span class="${cls}">${this.items[id]?.name || id} ${have}/${cnt}</span>`;
            }).join(', ');

        const row = document.createElement('div');
        row.className = `craft-row ${check.ok ? 'ready' : 'locked'}`;
        row.innerHTML = `
            <img src="${icon}" class="item-icon" alt="${itemDef.name}">
            <div class="craft-info">
                <div class="craft-name rarity-text-${itemDef.rarity || 'common'}">${itemDef.name}${r.count > 1 ? ` ×${r.count}` : ''}</div>
                <div class="craft-ings">${ingText}</div>
            </div>
            <button class="pixel-btn small" ${check.ok ? '' : 'disabled'}>Craft</button>
        `;
        row.querySelector('button').addEventListener('click', () => {
            const res = this.crafting.craft(r.id, this.player, stationsSet);
            if (res.ok) {
                window.sfx.craft();
            if (this.pack) this.pack.record('crafts', 1);
                this.toast(`Crafted ${itemDef.name} ×${r.count}!`);
                onCrafted();
            } else {
                this.toast(`Cannot craft: ${res.reason}`);
            }
        });
        return row;
    }

    _rawRecipeRequiredBenchLv(r) {
        if (!r || this.player.mode === 'creative') return 1;
        const it = this.items[r.result] || {};
        const t = (it.type || '').toLowerCase();
        // Tools, workbenches/stations, boss summons & trophies stay available immediately (Lv 1)!
        if (t === 'tool' || t === 'summon' || r.result.startsWith('trophy_') || r.category === 'station') return 1;
        const rar = (it.rarity || 'common').toLowerCase();
        if (rar === 'epic') return 4;
        if (rar === 'rare') return 3;
        if (rar === 'uncommon') return 2;
        return 1;
    }

    _getRecipeRequiredBenchLv(r, stationRecipes = null) {
        const raw = this._rawRecipeRequiredBenchLv(r);
        if (raw <= 1) return 1;
        const stId = r?.station || this.activeStationId;
        const list = stationRecipes || (stId ? this.crafting.getRecipes('all', stId) : null);
        if (!list || !list.length) return raw;
        let minLv = 4;
        for (const sr of list) {
            const lv = this._rawRecipeRequiredBenchLv(sr);
            if (lv < minLv) minLv = lv;
        }
        return Math.max(1, raw - (minLv - 1));
    }

    _wbGetFilteredRecipes() {
        const stId = this.activeStationId;
        if (!stId) return [];
        const stLv = this._getStationLevel(stId);
        const stAll = this.crafting.getRecipes('all', stId);
        const all = stAll.filter(r => this._getRecipeRequiredBenchLv(r, stAll) <= stLv);
        if (this.wbCat === 'all') return all;
        return all.filter(r => {
            const cat = (r.category || '').toLowerCase();
            const type = (this.items[r.result]?.type || '').toLowerCase();
            if (this.wbCat === 'tools') return cat === 'tools' || type === 'tool';
            if (this.wbCat === 'weapons') return cat === 'weapons' || cat === 'combat' || type === 'weapon';
            if (this.wbCat === 'armor') return cat === 'armor' || type === 'armor' || type === 'accessory' || type === 'charm';
            if (this.wbCat === 'building') return cat === 'building' || type === 'placeable';
            if (this.wbCat === 'consumable') return cat === 'consumable' || cat === 'food' || type === 'food' || type === 'potion';
            return true;
        });
    }

    _wbMoveSelection(delta) {
        const list = this._wbGetFilteredRecipes();
        if (list.length === 0) return;
        const cur = list.findIndex(r => r.id === this.wbSelectedRecipeId);
        const next = cur === -1 ? 0 : (cur + delta + list.length) % list.length;
        this.wbSelectedRecipeId = list[next].id;
        window.sfx.uiClick();
        this.renderStationModal();
    }

    _getStationLevel(stId) {
        return Math.max(1, Math.min(4, this.stationLevels[stId] || 1));
    }

    _getStationUpgradeCost(stId, curLv) {
        if (curLv >= 4) return null;
        if (curLv === 1) return { wood_plank: 10, stone: 10, coin: 20 };
        if (curLv === 2) return { iron_bar: 6, copper_bar: 6, coin: 50 };
        return { gold_bar: 6, crystal: 4, coin: 120 };
    }

    _upgradeActiveStation() {
        const stId = this.activeStationId;
        if (!stId) return;
        const lv = this._getStationLevel(stId);
        if (lv >= 4) return;
        const cost = this._getStationUpgradeCost(stId, lv);
        if (this.player.mode !== 'creative') {
            for (const [id, need] of Object.entries(cost)) {
                if (this.player.countItem(id) < need) {
                    this.toast(`Need ${need} ${this.items[id]?.name || id} to upgrade!`);
                    return;
                }
            }
            this.player.consumeItems(cost);
        }
        this.stationLevels[stId] = lv + 1;
        window.sfx.levelUp();
        const stName = this.crafting.formatStation(stId);
        const perkTxt = lv + 1 === 2 ? '+25% Bonus Yield!' : (lv + 1 === 3 ? '+50% Yield & 10% Free Craft!' : 'Double Output & Auto-Reforge Unlocked!');
        this.toast(`⬆ Upgraded ${stName} to Lv ${lv + 1}! ${perkTxt}`);
        this.renderHotbar();
        this.renderStationModal();
    }

    _getItemDefinition(id, item, stName) {
        if (item.desc) return item.desc;
        const parts = [];
        const t = item.type || 'item';
        if (item.tool === 'pickaxe') parts.push(`Tier ${item.power || 1} mining pickaxe for stone, coal, and ores.`);
        else if (item.tool === 'axe') parts.push(`Woodcutting axe (Tier ${item.power || 1}) for harvesting trees and timber.`);
        else if (item.tool === 'rod') parts.push('Cast into water tiles to catch fish and sunken treasure crates.');
        else if (item.weapon === 'melee') parts.push(`Close-range melee weapon dealing ${item.damage || 10} base damage.`);
        else if (item.weapon === 'ranged') parts.push(`Ranged weapon firing projectiles for ${item.damage || 10} base damage.`);
        else if (item.weapon === 'magic') parts.push(`Arcane weapon costing ${item.manaCost || 8} Mana per cast (${item.damage || 12} DMG).`);
        else if (item.weapon === 'summon') parts.push('Summons loyal combat minions to fight enemies beside you.');
        else if (item.weapon === 'yoyo') parts.push('Spinning melee weapon that tracks your cursor.');
        else if (item.weapon === 'laser') parts.push('Instant energy beam piercing targets in a line.');
        else if (item.weapon === 'spellbook') parts.push('Fires a 3-way volley of arcane projectiles.');
        else if (t === 'armor') parts.push(`Equippable armor granting +${item.defense || 4} Defense.`);
        else if (t === 'accessory') parts.push('Wearable accessory granting passive movement or combat perks.');
        else if (t === 'charm') parts.push('Totem charm placed in one of your 3 Charm slots for passive buffs.');
        else if (t === 'food') parts.push(`Edible meal restoring ${item.heal || 10} HP and ${item.hunger || 15} Hunger.`);
        else if (t === 'potion') parts.push('Brewed tonic granting instant recovery or temporary status buffs.');
        else if (t === 'summon') parts.push('Boss summoning relic — Right-Click to awaken a Realm Boss.');
        else if (t === 'placeable') parts.push(`Placeable structure/block (${(item.places || id).replace(/_/g, ' ')}) for your base.`);
        else if (t === 'resource') parts.push(`Refined crafting material used in upgrades and recipes at the ${stName}.`);
        else parts.push(`Useful ${t} crafted at the ${stName}.`);
        if (item.buff === 'heat_resist') parts.push('Protects against Desert heat.');
        if (item.buff === 'cold_resist') parts.push('Protects against Frostpeak cold.');
        if (item.buff === 'ironskin') parts.push('Boosts Defense temporarily.');
        if (item.buff === 'speed') parts.push('Grants +35% movement speed.');
        if (item.hpBonus) parts.push(`Raises max HP by +${item.hpBonus}.`);
        if (item.reviveOnce) parts.push('Revives you once on lethal damage.');
        return parts.join(' ');
    }

    _wbCraftSelected() {
        const stId = this.activeStationId;
        if (!stId || !this.wbSelectedRecipeId) return;
        const r = this.crafting.getRecipes('all', stId).find(x => x.id === this.wbSelectedRecipeId);
        if (!r) return;
        const lv = this._getStationLevel(stId);
        const savedIng = (lv >= 4 && Math.random() < 0.20) || (lv === 3 && Math.random() < 0.10);
        const ingSnapshot = savedIng ? { ...r.ingredients } : null;
        const res = this.crafting.craft(r.id, this.player, new Set([stId]));
        if (res.ok) {
            window.sfx.craft();
            if (this.pack) this.pack.record('crafts', 1);
            const nm = this.items[r.result]?.name || r.result;
            const extras = [];
            // Rare Bench Upgrade Perks!
            if (ingSnapshot) {
                for (const [k, v] of Object.entries(ingSnapshot)) this.player.addItem(k, v);
                extras.push('Free Craft!');
            }
            const bonusChance = lv >= 4 ? 0.35 : (lv === 3 ? 0.50 : (lv === 2 ? 0.25 : 0));
            if (bonusChance > 0 && Math.random() < bonusChance) {
                const extraCnt = lv >= 4 ? (r.count || 1) : 1;
                this.player.addItem(r.result, extraCnt);
                extras.push(`+${extraCnt} Bonus!`);
            }
            const rItem = this.items[r.result];
            if (lv >= 4 && rItem && ['weapon', 'tool', 'armor', 'accessory'].includes(rItem.type) && window.REFORGE_MODIFIERS) {
                const mod = window.REFORGE_MODIFIERS[Math.floor(Math.random() * window.REFORGE_MODIFIERS.length)];
                this.player.modifiers[r.result] = mod;
                extras.push(`Rolled ${mod.name}!`);
            }
            this.toast(`Crafted ${r.count > 1 ? `${r.count}× ` : ''}${nm}${extras.length ? ` · ✨ ${extras.join(' ')}` : '!'}`);
            this.renderHotbar();
            this.renderStationModal();
        } else {
            this.toast(`Cannot craft: ${res.reason}`);
        }
    }

    renderStationModal() {
        const stId = this.activeStationId;
        if (!stId) return;
        const meta = {
            workbench:      { icon: '⚒', color: '#f59e0b', sub: 'Primary crafting hub for tools, gear, stations & charms' },
            lumber_mill:    { icon: '🪵', color: '#d97706', sub: 'Turns raw wood, Flexwood & Frostpine into rods, planks & wheels' },
            stone_breaker:  { icon: '🪨', color: '#94a3b8', sub: 'Shapes Granite, Marble & Obsidian into cut stone & slabs' },
            spinning_wheel: { icon: '🧵', color: '#e2e8f0', sub: 'Spins fiber & silk into Thread, Cord, Drawstring & Crossbows' },
            loom:           { icon: '🧶', color: '#e879f9', sub: 'Weaves Fabric, Gliders, Balloons & Cozy Beds' },
            grill:          { icon: '🔥', color: '#fb923c', sub: 'Cooks quick healing meals over open flame' },
            grain_mill:     { icon: '🌾', color: '#facc15', sub: 'Grinds Wheat into Flour for baking' },
            juicer:         { icon: '🥤', color: '#38bdf8', sub: 'Blends Volt Tonic & Heat-Resistant Glacier Mint Shakes' },
            oven:           { icon: '🍞', color: '#f59e0b', sub: 'Bakes Pumpkin Pie, Fruit Pie & Cold-Resistant Spicy Burgers' },
            furnace:        { icon: '🔥', color: '#f97316', sub: 'Smelts Copper, Iron & Gold Ore into metal bars' },
            metal_smelter:  { icon: '🌋', color: '#ef4444', sub: 'High-heat smelter: double-yield bars & Power Cells' },
            anvil:          { icon: '🔨', color: '#cbd5e1', sub: 'Forges high-tier swords, pickaxes, armor & endgame relics' },
            gem_cutter:     { icon: '💎', color: '#38bdf8', sub: 'Cuts Amber, Sapphire & Ruby into endgame weapons & charms' },
            compost_bin:    { icon: '♻', color: '#65a30d', sub: 'Converts bones & fiber into Fertilizer & Biomass' },
            food_processor: { icon: '🥗', color: '#4ade80', sub: 'Refines raw crops into high-yield cooking parts' },
            bonfire:        { icon: '🔥', color: '#fb923c', sub: 'Cooks steaks & bread while warming you at night' }
        }[stId] || { icon: '⚒', color: '#facc15', sub: 'Exclusive recipes for this station' };

        const card = document.getElementById('stationModalCard');
        const kitAccents = {
            workbench: '#fcc02e', lumber_mill: '#d99a5b', stone_breaker: '#cbd5e1',
            spinning_wheel: '#f9a8d4', loom: '#c4b5fd', furnace: '#fb923c',
            metal_smelter: '#f87171', anvil: '#94a3b8', gem_cutter: '#67e8f9',
            bonfire: '#fdba74', grill: '#fca5a5', grain_mill: '#fde047',
            juicer: '#a3e635', oven: '#fbbf24', compost_bin: '#86efac',
            food_processor: '#5eead4', hand: '#fcc02e'
        };
        if (card) card.style.setProperty('--accent', kitAccents[stId] || meta.color || '#fcc02e');
        const stName = this.crafting.formatStation(stId);
        const stLv = this._getStationLevel(stId);
        const stSet = new Set([stId]);
        const allRecipes = this.crafting.getRecipes('all', stId);
        const badge = document.getElementById('wbStationBadge');
        if (badge) badge.textContent = `${meta.icon} ${stName} · Lv ${stLv}/4`;
        document.getElementById('stationGuiIcon').textContent = meta.icon;
        document.getElementById('stationGuiTitle').textContent = stName;
        document.getElementById('stationGuiSub').textContent = meta.sub;

        // Tab toggling
        const tabR = document.getElementById('wbTabRecipes');
        const tabI = document.getElementById('wbTabInfo');
        const pageR = document.getElementById('wbPageRecipes');
        const pageI = document.getElementById('wbPageInfo');
        const craftBtn = document.getElementById('wbBtnCraft');
        if (tabR) tabR.classList.toggle('active', this.wbTab === 'recipes');
        if (tabI) tabI.classList.toggle('active', this.wbTab === 'info');
        if (pageR) pageR.classList.toggle('hidden', this.wbTab !== 'recipes');
        if (pageI) pageI.classList.toggle('hidden', this.wbTab !== 'info');

        if (this.wbTab === 'info') {
            if (craftBtn) craftBtn.disabled = true;
            const nextCost = this._getStationUpgradeCost(stId, stLv);
            const unlockedNow = allRecipes.filter(r => this._getRecipeRequiredBenchLv(r, allRecipes) <= stLv);
            const nextUnlockCount = nextCost ? allRecipes.filter(r => this._getRecipeRequiredBenchLv(r, allRecipes) === stLv + 1).length : 0;
            const craftableNow = unlockedNow.filter(r => this.crafting.canCraft(r, this.player, stSet).ok).length;
            const perkLabels = [
                { lv: 1, label: 'Standard', desc: 'Unlocks all base recipes for this station.' },
                { lv: 2, label: 'Refined', desc: '+25% chance to craft bonus extra output.' },
                { lv: 3, label: 'Masterwork', desc: '+50% bonus yield & 10% chance to keep ingredients!' },
                { lv: 4, label: 'Mythic', desc: '35% Double Output, 20% refund & Auto-Reforge rare modifiers!' }
            ];
            const canUpg = nextCost && (this.player.mode === 'creative' || Object.entries(nextCost).every(([id, n]) => this.player.countItem(id) >= n));
            const costHtml = nextCost ? Object.entries(nextCost).map(([id, need]) => {
                const have = this.player.countItem(id);
                const ok = this.player.mode === 'creative' || have >= need;
                const ii = this.items[id] || { name: id, sprite: 'wood_log' };
                return `<div class="wb-ing-item"><img src="${window.assets.getIconDataURL(ii.sprite, 32, ii.tint)}" alt=""><div><div class="wb-ing-name">${ii.name}</div><div class="wb-ing-count ${ok ? 'ok' : 'missing'}">${this.player.mode === 'creative' ? '∞' : have}/${need}</div></div></div>`;
            }).join('') : '<div style="color:#4ade80;font-weight:800;">★ MAX LEVEL REACHED — All rare perks unlocked!</div>';

            const infoGrid = document.getElementById('wbInfoStats');
            if (infoGrid) {
                infoGrid.innerHTML = `
                    <div class="wb-info-card">
                        <div class="wb-info-label">Bench Tier</div>
                        <div class="wb-info-val" style="color:#fcc02e;">Lv ${stLv} / 4</div>
                        <div class="wb-info-desc">${perkLabels[stLv - 1].label} — ${perkLabels[stLv - 1].desc}</div>
                    </div>
                    <div class="wb-info-card">
                        <div class="wb-info-label">Recipes Ready</div>
                        <div class="wb-info-val" style="color:${craftableNow > 0 ? '#4ade80' : '#f8fafc'}">${craftableNow} / ${allRecipes.length}</div>
                        <div class="wb-info-desc">Craftable right now from your bag.</div>
                    </div>
                    <div class="wb-info-card" style="grid-column: 1 / -1;">
                        <div class="wb-info-label">${nextCost ? `Upgrade to Lv ${stLv + 1} (${perkLabels[stLv].label})` : 'All Perks Active'}</div>
                        <div class="wb-info-desc" style="margin-bottom:10px;color:#fde68a;">${nextCost ? `${perkLabels[stLv].desc}${nextUnlockCount > 0 ? ` <b>Reveals +${nextUnlockCount} rarer recipe(s)!</b>` : ''}` : 'Double output, ingredient refunds & auto-reforged gear enabled.'}</div>
                        <div class="wb-ing-grid" style="padding:4px 0 10px;">${costHtml}</div>
                        ${nextCost ? `<button type="button" id="wbBtnUpgradeNow" class="wb-btn-craft" ${canUpg ? '' : 'disabled'}>⬆ UPGRADE TO LV ${stLv + 1}</button>` : ''}
                    </div>
                `;
                const upgBtn = document.getElementById('wbBtnUpgradeNow');
                if (upgBtn) upgBtn.addEventListener('click', () => this._upgradeActiveStation());
            }
            return;
        }

        // Category icon filter strip (only show tabs that have recipes + 'all')
        const cats = [
            { id: 'all', icon: '★', title: 'All Recipes' },
            { id: 'tools', icon: '⛏', title: 'Tools' },
            { id: 'weapons', icon: '⚔', title: 'Weapons' },
            { id: 'armor', icon: '🛡', title: 'Armor & Charms' },
            { id: 'building', icon: '🧱', title: 'Building & Stations' },
            { id: 'consumable', icon: '🍎', title: 'Food & Potions' }
        ];
        const catBar = document.getElementById('wbCatBar');
        if (catBar) {
            catBar.innerHTML = '';
            for (const c of cats) {
                const subset = c.id === 'all' ? allRecipes : allRecipes.filter(r => {
                    const cat = (r.category || '').toLowerCase();
                    const type = (this.items[r.result]?.type || '').toLowerCase();
                    if (c.id === 'tools') return cat === 'tools' || type === 'tool';
                    if (c.id === 'weapons') return cat === 'weapons' || cat === 'combat' || type === 'weapon';
                    if (c.id === 'armor') return cat === 'armor' || type === 'armor' || type === 'accessory' || type === 'charm';
                    if (c.id === 'building') return cat === 'building' || type === 'placeable';
                    if (c.id === 'consumable') return cat === 'consumable' || cat === 'food' || type === 'food' || type === 'potion';
                    return true;
                });
                if (c.id !== 'all' && subset.length === 0) continue;
                const hasReady = subset.some(r => this.crafting.canCraft(r, this.player, stSet).ok);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = `wb-catbtn ${this.wbCat === c.id ? 'active' : ''}`;
                btn.title = c.title;
                btn.innerHTML = `${c.icon}${hasReady ? '<span class="wb-catdot"></span>' : ''}`;
                btn.addEventListener('click', () => {
                    this.wbCat = c.id;
                    this.wbSelectedRecipeId = null;
                    window.sfx.uiClick();
                    this.renderStationModal();
                });
                catBar.appendChild(btn);
            }
        }

        const recipes = this._wbGetFilteredRecipes();
        const stAllRecipes = this.crafting.getRecipes('all', stId);
        const hiddenLockedCount = stAllRecipes.filter(r => this._getRecipeRequiredBenchLv(r, stAllRecipes) > stLv).length;
        const list = document.getElementById('stationGuiList');
        const detail = document.getElementById('wbDetail');
        const ingGrid = document.getElementById('wbIngredients');
        list.innerHTML = '';

        if (recipes.length === 0) {
            list.innerHTML = `<div class="save-empty">${hiddenLockedCount > 0 ? `🔒 ${hiddenLockedCount} rarer recipe(s) locked — upgrade this bench in BENCH UPGRADE!` : 'No recipes in this category.'}</div>`;
            if (detail) detail.innerHTML = '';
            if (ingGrid) ingGrid.innerHTML = '';
            if (craftBtn) craftBtn.disabled = true;
            return;
        }

        if (!this.wbSelectedRecipeId || !recipes.some(r => r.id === this.wbSelectedRecipeId)) {
            this.wbSelectedRecipeId = recipes[0].id;
        }

        for (const r of recipes) {
            const item = this.items[r.result] || { name: r.result, sprite: 'wood_log' };
            const iconUrl = window.assets.getIconDataURL(item.sprite, 32, item.tint);
            const can = this.crafting.canCraft(r, this.player, stSet).ok;
            const row = document.createElement('button');
            row.type = 'button';
            row.className = `wb-row ${r.id === this.wbSelectedRecipeId ? 'active' : ''}`;
            row.innerHTML = `
                <img src="${iconUrl}" alt="" class="wb-row-icon">
                <span class="wb-row-name">${item.name}${r.count > 1 ? ` ×${r.count}` : ''}</span>
                ${can ? '<span class="wb-row-ready" title="Ready to craft!"></span>' : ''}
            `;
            row.addEventListener('click', () => {
                this.wbSelectedRecipeId = r.id;
                window.sfx.uiClick();
                this.renderStationModal();
            });
            list.appendChild(row);
        }
        if (hiddenLockedCount > 0) {
            const lockNote = document.createElement('div');
            lockNote.style.cssText = 'padding:8px 10px;margin-top:4px;border:1px dashed rgba(250,204,21,0.45);background:rgba(6,21,26,0.75);color:#fde68a;font-size:11px;text-align:center;';
            lockNote.textContent = `🔒 ${hiddenLockedCount} rarer recipe(s) hidden — upgrade bench to reveal!`;
            list.appendChild(lockNote);
        }

        // Render Right-Side Hero Detail + INGREDIENTS Box
        const sel = recipes.find(r => r.id === this.wbSelectedRecipeId) || recipes[0];
        const selItem = this.items[sel.result] || { name: sel.result, sprite: 'wood_log' };
        const selIcon = window.assets.getIconDataURL(selItem.sprite, 56, selItem.tint);
        const rarity = (selItem.rarity || 'common').toLowerCase();
        const stats = [];
        if (selItem.damage) stats.push(`⚔ ${selItem.damage}`);
        if (selItem.power) stats.push(`⛏ T${selItem.power}`);
        if (selItem.defense) stats.push(`🛡 +${selItem.defense}`);
        if (selItem.heal) stats.push(`♥ +${selItem.heal}`);
        if (selItem.hpBonus) stats.push(`♥ +${selItem.hpBonus} Max`);
        if (selItem.mana) stats.push(`💧 +${selItem.mana}`);
        if (sel.count > 1) stats.push(`×${sel.count}`);

        if (detail) {
            detail.innerHTML = `
                <div class="wb-detail-head">
                    <div>
                        <div class="wb-detail-title">${selItem.name}</div>
                        <div class="wb-badges" style="margin-top:8px;">
                            <span class="wb-rarity-pill ${rarity}">${rarity}</span>
                            ${stats.map(s => `<span class="wb-stat-pill">${s}</span>`).join('')}
                        </div>
                    </div>
                    <div class="wb-detail-sprite">
                        <img src="${selIcon}" alt="">
                    </div>
                </div>
                <p class="wb-desc">${this._getItemDefinition(sel.result, selItem, stName)}</p>
                <p class="wb-flavor">Station: ${stName} (Lv ${stLv}/4)</p>
            `;
        }

        if (ingGrid) {
            ingGrid.innerHTML = '';
            for (const [ingId, need] of Object.entries(sel.ingredients || {})) {
                const ingItem = this.items[ingId] || { name: ingId, sprite: 'wood_log' };
                const have = this.player.inventory[ingId] || 0;
                const ok = have >= need;
                const div = document.createElement('div');
                div.className = 'wb-ing-item';
                div.innerHTML = `
                    <img src="${window.assets.getIconDataURL(ingItem.sprite, 36, ingItem.tint)}" alt="">
                    <div>
                        <div class="wb-ing-name">${ingItem.name}</div>
                        <div class="wb-ing-count ${ok ? 'ok' : 'missing'}">${have}<span style="opacity:.65;font-weight:700;">/${need}</span></div>
                    </div>
                `;
                ingGrid.appendChild(div);
            }
        }

        const check = this.crafting.canCraft(sel, this.player, stSet);
        if (craftBtn) craftBtn.disabled = !check.ok;
    }

    renderInventoryModal() {
        const grid = document.getElementById('inventoryGrid');
        const armorEl = document.getElementById('equippedArmorSlot');
        if (!grid || !this.player) return;

        if (this.player.equippedArmor && this.items[this.player.equippedArmor]) {
            const ad = this.items[this.player.equippedArmor];
            armorEl.innerHTML = `<img src="${window.assets.getIconDataURL(ad.sprite, 36, ad.tint)}" alt=""> <span>${this.player.getDisplayName(this.player.equippedArmor)} (+${ad.defense} DEF)</span>`;
        } else {
            armorEl.textContent = 'None Equipped';
        }

        const accBox = document.getElementById('accessorySlots');
        if (accBox) {
            accBox.innerHTML = '';
            this.player.accessories.forEach((aid, idx) => {
                const slot = document.createElement('button');
                slot.type = 'button';
                slot.className = 'acc-slot';
                if (aid && this.items[aid]) {
                    const ad = this.items[aid];
                    slot.innerHTML = `<img src="${window.assets.getIconDataURL(ad.sprite, 28, ad.tint)}" title="${this.player.getDisplayName(aid)} (Click to unequip)">`;
                    slot.addEventListener('click', () => {
                        this.player.accessories[idx] = null;
                        this.renderInventoryModal();
                    });
                } else {
                    slot.textContent = '+';
                    slot.title = 'Empty Accessory Slot';
                }
                accBox.appendChild(slot);
            });
        }

        // Render 3 LEGO Fortnite Charm slots!
        const chBox = document.getElementById('charmSlots');
        if (chBox) {
            chBox.innerHTML = '';
            (this.player.charms || [null, null, null]).forEach((cid, idx) => {
                const slot = document.createElement('button');
                slot.type = 'button';
                slot.className = 'acc-slot';
                if (cid && this.items[cid]) {
                    const cd = this.items[cid];
                    slot.innerHTML = `<img src="${window.assets.getIconDataURL(cd.sprite, 28, cd.tint)}" title="${this.player.getDisplayName(cid)} (Click to unequip)">`;
                    slot.addEventListener('click', () => {
                        this.player.charms[idx] = null;
                        this.renderInventoryModal();
                        this.updateHUD();
                    });
                } else {
                    slot.textContent = '★';
                    slot.title = 'Empty Charm Slot';
                }
                chBox.appendChild(slot);
            });
        }

        grid.innerHTML = '';
        const isCreative = this.player.mode === 'creative';
        const titleEl = document.getElementById('invModalTitle');
        const allItemIds = Object.keys(this.items || {});
        const hotbarSet = new Set((this.player.hotbar || []).filter(Boolean));
        const bagEntries = Object.entries(this.player.inventory || {})
            .filter(([id, c]) => c > 0 && (isCreative || !hotbarSet.has(id)));
        if (titleEl) {
            titleEl.textContent = isCreative ? `Creative (${allItemIds.length} Items)` : `Bag (${Math.min(30, bagEntries.length)}/30)`;
        }
        // Allow dragging items FROM hotbar BACK into the Bag grid!
        grid.ondragover = (e) => { e.preventDefault(); };
        grid.ondrop = (e) => {
            e.preventDefault();
            try {
                const payload = JSON.parse(e.dataTransfer.getData('text/plain') || '{}');
                if (payload.from === 'hotbar' && typeof payload.slot === 'number') {
                    this.player.hotbar[payload.slot] = null;
                    window.sfx.uiClick();
                    this.toast(`Moved ${this.player.getDisplayName(payload.id)} to Bag.`);
                    this.renderHotbar();
                    this.renderInventoryModal();
                }
            } catch (_) {}
        };
        const q = (document.getElementById('invSearchInput')?.value || '').trim().toLowerCase();
        const rawEntries = isCreative
            ? allItemIds.map(id => [id, 99])
            : bagEntries.slice(0, 30);
        const entries = q
            ? rawEntries.filter(([id]) => (this.items[id]?.name || id).toLowerCase().includes(q) || id.toLowerCase().includes(q))
            : rawEntries;
        if (isCreative && entries.length === 0) {
            grid.innerHTML = `<div class="save-empty">${q ? 'No items match your search.' : 'No items loaded yet.'}</div>`;
            return;
        }
        for (const [id, count] of entries) {
            const def = this.items[id];
            if (!def) continue;
            let iconUrl = '';
            try { iconUrl = window.assets.getIconDataURL(def.sprite, 36, def.tint); } catch (_) {}
            const slot = document.createElement('button');
            slot.type = 'button';
            slot.className = `inv-slot rarity-${def.rarity || 'common'}`;
            slot.draggable = true;
            slot.title = `${def.name} (Click to equip, or drag to any hotbar slot)`;
            slot.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('text/plain', JSON.stringify({ from: 'bag', id }));
                e.dataTransfer.effectAllowed = 'copyMove';
            });
            slot.innerHTML = `
                ${iconUrl ? `<img src="${iconUrl}" alt="${def.name}">` : ''}
                <span class="slot-count">${count}</span>
                <span class="inv-name">${def.name}</span>
            `;
            slot.addEventListener('click', () => {
                if (this.player.mode === 'creative') this.player.addItem(id, (def.stack || def.maxStack || 1) > 1 ? 16 : 1);
                if (def.type === 'armor') {
                    this.player.equippedArmor = id;
                    this.toast(`Equipped ${this.player.getDisplayName(id)}!`);
                } else if (def.type === 'accessory') {
                    this.equipAccessory(id);
                } else if (def.type === 'charm') {
                    this.equipCharm(id);
                } else {
                    for (let k = 0; k < 9; k++) {
                        if (this.player.hotbar[k] === id) this.player.hotbar[k] = null;
                    }
                    this.player.hotbar[this.player.selectedSlot] = id;
                    this.toast(`Assigned ${this.player.getDisplayName(id)} to Slot ${this.player.selectedSlot + 1}.`);
                }
                this.renderHotbar();
                this.renderInventoryModal();
            });
            grid.appendChild(slot);
        }
        if (!isCreative && !q) {
            for (let i = entries.length; i < 30; i++) {
                const emptySlot = document.createElement('button');
                emptySlot.type = 'button';
                emptySlot.className = 'inv-slot empty';
                emptySlot.title = 'Empty Bag Slot';
                grid.appendChild(emptySlot);
            }
        }

        // Render 9-slot Hotbar inside Bag with clear separation
        const hbGrid = document.getElementById('bagHotbarGrid');
        if (hbGrid) {
            hbGrid.innerHTML = '';
            for (let i = 0; i < 9; i++) {
                const hid = this.player.hotbar[i];
                const hDef = hid ? this.items[hid] : null;
                const hCount = hid ? (this.player.inventory[hid] || 0) : 0;
                const hb = document.createElement('button');
                hb.type = 'button';
                hb.className = `inv-slot bag-hotbar-slot ${i === this.player.selectedSlot ? 'active' : ''}`;
                hb.title = hDef && hCount > 0 ? `Hotbar ${i + 1}: ${hDef.name} (Click to select)` : `Hotbar ${i + 1} (Empty - click to select)`;
                let hIcon = '';
                if (hDef && hCount > 0) {
                    try { hIcon = window.assets.getIconDataURL(hDef.sprite, 24, hDef.tint); } catch (_) {}
                }
                hb.innerHTML = `<span class="bag-hotbar-num">${i + 1}</span>${hIcon ? `<img src="${hIcon}" alt="${hDef.name}">` : ''}${hCount > 1 ? `<span class="slot-count">${hCount}</span>` : ''}`;
                hb.addEventListener('click', () => {
                    this.player.selectedSlot = i;
                    window.sfx.uiClick();
                    this.renderHotbar();
                    this.renderInventoryModal();
                });
                if (hid && hCount > 0) {
                    hb.draggable = true;
                    hb.addEventListener('dragstart', (e) => {
                        e.dataTransfer.setData('text/plain', JSON.stringify({ from: 'hotbar', slot: i, id: hid }));
                        e.dataTransfer.effectAllowed = 'move';
                    });
                }
                hb.addEventListener('dragover', (e) => {
                    e.preventDefault();
                    hb.classList.add('drag-over');
                });
                hb.addEventListener('dragleave', () => hb.classList.remove('drag-over'));
                hb.addEventListener('drop', (e) => {
                    e.preventDefault();
                    hb.classList.remove('drag-over');
                    try {
                        const payload = JSON.parse(e.dataTransfer.getData('text/plain') || '{}');
                        if (payload.from === 'hotbar' && typeof payload.slot === 'number') {
                            const tmp = this.player.hotbar[i];
                            this.player.hotbar[i] = this.player.hotbar[payload.slot];
                            this.player.hotbar[payload.slot] = tmp;
                        } else if (payload.from === 'bag' && payload.id) {
                            if (this.player.mode === 'creative' && !(this.player.inventory[payload.id] > 0)) {
                                const d = this.items[payload.id] || {};
                                this.player.addItem(payload.id, (d.stack || d.maxStack || 1) > 1 ? 16 : 1);
                            }
                            for (let k = 0; k < 9; k++) {
                                if (this.player.hotbar[k] === payload.id) this.player.hotbar[k] = null;
                            }
                            this.player.hotbar[i] = payload.id;
                            this.toast(`Placed ${this.player.getDisplayName(payload.id)} in Slot ${i + 1}`);
                        }
                        this.player.selectedSlot = i;
                        window.sfx.uiClick();
                        this.renderHotbar();
                        this.renderInventoryModal();
                    } catch (_) {}
                });
                hbGrid.appendChild(hb);
            }
        }
    }

    renderChestModal() {
        const chestEl = document.getElementById('chestGrid');
        const bagEl = document.getElementById('chestPlayerGrid');
        if (!chestEl || !bagEl || !this.activeChestKey) return;
        const chest = this.world.chests.get(this.activeChestKey) || {};

        chestEl.innerHTML = '';
        for (const [id, count] of Object.entries(chest)) {
            const def = this.items[id];
            if (!def || count <= 0) continue;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `inv-slot rarity-${def.rarity || 'common'}`;
            b.innerHTML = `<img src="${window.assets.getIconDataURL(def.sprite, 32, def.tint)}"><span class="slot-count">${count}</span><span class="inv-name">${def.name}</span>`;
            b.addEventListener('click', () => {
                this.player.addItem(id, count);
                delete chest[id];
                window.sfx.pickup();
                this.renderHotbar();
                this.renderChestModal();
            });
            chestEl.appendChild(b);
        }

        bagEl.innerHTML = '';
        for (const [id, count] of Object.entries(this.player.inventory)) {
            const def = this.items[id];
            if (!def || count <= 0) continue;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `inv-slot rarity-${def.rarity || 'common'}`;
            b.innerHTML = `<img src="${window.assets.getIconDataURL(def.sprite, 32, def.tint)}"><span class="slot-count">${count}</span><span class="inv-name">${def.name}</span>`;
            b.addEventListener('click', () => {
                chest[id] = (chest[id] || 0) + count;
                this.player.consumeItems({ [id]: count });
                window.sfx.place();
                this.renderHotbar();
                this.renderChestModal();
            });
            bagEl.appendChild(b);
        }
    }

    renderNPCPanel() {
        const nameEl = document.getElementById('npcName');
        const shopEl = document.getElementById('npcShopList');
        if (!shopEl) return;
        nameEl.textContent = this.activeNPC ? this.activeNPC.name : 'Village Guide';
        document.getElementById('npcCoins').textContent = `Your Gold: 🪙 ${this.player.inventory.coin || 0}`;

        // Villager Job Selector (LEGO Fortnite job assignment!)
        const jobBox = document.getElementById('npcJobRow');
        if (jobBox && this.activeNPC && window.VILLAGER_JOBS) {
            jobBox.innerHTML = '';
            for (const j of window.VILLAGER_JOBS) {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = `pixel-btn small ${this.activeNPC.job === j.id ? 'primary' : ''}`;
                b.textContent = j.label.split(' ')[0];
                b.title = j.desc;
                b.addEventListener('click', () => {
                    this.activeNPC.job = j.id;
                    this.toast(`${this.activeNPC.name} assigned job: ${j.label}`);
                    this.renderNPCPanel();
                });
                jobBox.appendChild(b);
            }
        }

        shopEl.innerHTML = '';
        for (const offer of this.tradeOffers) {
            const def = this.items[offer.id];
            if (!def) continue;
            const canBuy = (this.player.inventory.coin || 0) >= offer.cost;
            const row = document.createElement('div');
            row.className = `craft-row ${canBuy ? 'ready' : 'locked'}`;
            row.innerHTML = `
                <img src="${window.assets.getIconDataURL(def.sprite, 32, def.tint)}" class="item-icon">
                <div class="craft-info">
                    <div class="craft-name">${def.name} ×${offer.count}</div>
                    <div class="craft-ings">🪙 ${offer.cost} Gold</div>
                </div>
                <button class="pixel-btn small" ${canBuy ? '' : 'disabled'}>Buy</button>
            `;
            row.querySelector('button').addEventListener('click', () => {
                if (this.player.consumeItems({ coin: offer.cost })) {
                    this.player.addItem(offer.id, offer.count);
                    window.sfx.craft();
            if (this.pack) this.pack.record('crafts', 1);
                    this.toast(`Bought ${def.name} ×${offer.count}!`);
                    this.renderHotbar();
                    this.renderNPCPanel();
                }
            });
            shopEl.appendChild(row);
        }
    }

    // ============ TERRARIA × MINECRAFT EXPANSION HELPERS ============

    equipAccessory(id) {
        const empty = this.player.accessories.findIndex(x => !x);
        const idx = empty !== -1 ? empty : 0;
        this.player.accessories[idx] = id;
        this.toast(`Equipped ${this.player.getDisplayName(id)} in Accessory Slot ${idx + 1}!`);
        window.sfx.place();
    }

    fireGrapplingHook() {
        if (this.player.mode !== 'creative' && this.player.countItem('grappling_hook') < 1) {
            this.toast('Craft a Grappling Hook at the Crafting Bench [C]!');
            return;
        }
        const tx = this.mouse.tileX;
        const ty = this.mouse.tileY;
        const dist = Math.hypot(tx + 0.5 - this.player.x, ty + 0.5 - this.player.y);
        if (dist > 14 || dist < 1.2) return;
        const tile = this.world.getTile(tx, ty);
        if (tile && tile.obj) {
            this.player.hookTarget = { x: tx + 0.5, y: ty + 0.5 };
            window.sfx.bow();
        } else {
            this.toast('Aim Grappling Hook at a tree, rock, or wall!');
        }
    }

    fireFireworkBoost() {
        if (this.player.mode !== 'creative' && !this.player.consumeItems({ firework_rocket: 1 })) {
            this.toast('Craft Boost Rockets [C] for Wing boost!');
            return;
        }
        this.player.flyBoostTimer = 2.6;
        window.sfx.bossRoar();
        this.spawnParticles(this.player.x, this.player.y, '#f43f5e', 16);
        this.spawnParticles(this.player.x, this.player.y, '#fde047', 12);
        this.toast('🚀 Boost Rocket Active!');
        this.renderHotbar();
    }

    travelDimension(targetDim) {
        this.enemies = [];
        this.projectiles = [];
        this.world.switchDimension(targetDim);
        this.player.x = 0.5;
        this.player.y = 1.6;
        this.camera.x = this.player.x;
        this.camera.y = this.player.y;
        window.sfx.portal();
        this.spawnParticles(this.player.x, this.player.y, targetDim === 'nether' ? '#f97316' : '#c084fc', 24);
        const dLabel = targetDim === 'nether' ? 'THE EMBERDEEP' : (targetDim === 'end' ? 'THE HOLLOW VOID' : 'THE OVERWORLD');
        this.toast(`Entered ${dLabel}!`);
        this.renderMinimap();
        this.updateHUD();
    }

    startEvent(type) {
        const names = { blood_moon: 'BLOOD MOON', solar_eclipse: 'SOLAR ECLIPSE', raid: 'GOBLIN ARMY RAID' };
        this.activeEvent = { type, name: names[type] || type, timer: type === 'raid' ? 180 : 120, killsNeeded: type === 'raid' ? 10 : 0 };
        window.sfx.bossRoar();
        this.toast(`⚠ ${this.activeEvent.name} HAS BEGUN! ⚠`);
        if (type === 'raid') {
            for (let i = 0; i < 4; i++) {
                const a = (Math.PI * 2 * i) / 4;
                const eDef = this.mobDefs.orc_rogue;
                if (eDef) this.enemies.push(new window.Enemy('orc_rogue', eDef, this.player.x + Math.cos(a) * 10, this.player.y + Math.sin(a) * 10));
            }
        }
        this.updateHUD();
    }

    checkTownHousing() {
        const roster = ['Brom the Blacksmith', 'Lyra the Merchant', 'Zeph the Wizard', 'Tara the Nurse'];
        if (this.townNPCsSpawned.size >= roster.length) return;
        if (window.HousingChecker.checkRoom(this.world, this.player.x, this.player.y)) {
            const nextName = roster.find(n => !this.townNPCsSpawned.has(n));
            if (nextName) {
                this.townNPCsSpawned.add(nextName);
                this.npcs.push(new window.FriendlyNPC(this.player.x + 1.2, this.player.y, 'citizen', nextName));
                window.sfx.levelUp();
                this.toast(`🏠 ${nextName} moved into your house!`);
            }
        }
    }

    reforgeSelectedItem() {
        const id = this.player.getSelectedItemId();
        if (!id || !this.items[id] || !['weapon', 'tool', 'armor', 'accessory'].includes(this.items[id].type)) {
            this.toast('Select a weapon, tool, armor, or accessory to reforge!');
            return;
        }
        const cost = 25;
        if (this.player.mode !== 'creative' && !this.player.consumeItems({ coin: cost })) {
            this.toast(`Need ${cost} Gold Coins to Reforge!`);
            return;
        }
        const mod = window.REFORGE_MODIFIERS[Math.floor(Math.random() * window.REFORGE_MODIFIERS.length)];
        this.player.modifiers[id] = mod;
        window.sfx.reforge();
        this.toast(`Reforged → ${this.player.getDisplayName(id)}!`);
        this.renderHotbar();
        this.updateHUD();
    }

    renderEnchantModal() {
        const sel = this.player.getSelectedItemId();
        document.getElementById('enchantTarget').textContent = sel ? `Selected: ${this.player.getDisplayName(sel)}` : 'Hold a weapon/tool first!';
        document.getElementById('enchantLvl').textContent = `LV ${this.player.level} · ✨ ${this.player.essence || 0} Essence`;
        const list = document.getElementById('enchantList');
        list.innerHTML = '';
        for (const en of window.ENCHANTMENTS) {
            const essCost = en.lvlCost * 15;
            const can = sel && (this.player.mode === 'creative' || this.player.level >= en.lvlCost || (this.player.essence || 0) >= essCost);
            const row = document.createElement('div');
            row.className = `craft-row ${can ? 'ready' : 'locked'}`;
            row.innerHTML = `<div class="craft-info"><div class="craft-name rarity-text-epic">${en.name}</div><div class="craft-ings">${en.desc} (${en.lvlCost} LV or ${essCost} ✨ Essence)</div></div><button class="pixel-btn small" ${can ? '' : 'disabled'}>Apply Rune</button>`;
            row.querySelector('button').addEventListener('click', () => {
                if (this.player.mode !== 'creative') {
                    if ((this.player.essence || 0) >= essCost) this.player.essence -= essCost;
                    else this.player.level = Math.max(1, this.player.level - en.lvlCost);
                }
                this.player.enchantments[sel] = en;
                window.sfx.levelUp();
                this.toast(`Applied Rune → ${this.player.getDisplayName(sel)}!`);
                this.renderEnchantModal();
                this.renderHotbar();
                this.updateHUD();
            });
            list.appendChild(row);
        }
    }

    renderCraftGrid() {
        const gridEl = document.getElementById('craftGridCells');
        const outEl = document.getElementById('craftGridResult');
        if (!gridEl || !outEl) return;
        gridEl.innerHTML = '';
        const sel = this.player.getSelectedItemId();

        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                const cell = document.createElement('button');
                cell.type = 'button';
                cell.className = 'grid-cell';
                const id = this.craftGrid[r][c];
                if (id && this.items[id]) {
                    cell.innerHTML = `<img src="${window.assets.getIconDataURL(this.items[id].sprite, 28, this.items[id].tint)}">`;
                }
                cell.addEventListener('click', () => {
                    if (this.craftGrid[r][c]) this.craftGrid[r][c] = null;
                    else if (sel && ((this.player.inventory[sel] || 0) > 0 || this.player.mode === 'creative')) this.craftGrid[r][c] = sel;
                    this.renderCraftGrid();
                });
                gridEl.appendChild(cell);
            }
        }

        const matched = window.matchShapedGrid(this.craftGrid);
        if (matched && this.items[matched.result]) {
            const def = this.items[matched.result];
            outEl.innerHTML = `<button class="pixel-btn primary small" id="btnTakeGridResult">Craft ${def.name} ×${matched.count}</button>`;
            document.getElementById('btnTakeGridResult').addEventListener('click', () => {
                if (this.player.mode !== 'creative') {
                    const req = {};
                    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
                        const x = this.craftGrid[r][c];
                        if (x) req[x] = (req[x] || 0) + 1;
                    }
                    if (!this.player.consumeItems(req)) {
                        this.toast('Missing items for shaped recipe!');
                        return;
                    }
                }
                this.player.addItem(matched.result, matched.count);
                this.craftGrid = [[null,null,null],[null,null,null],[null,null,null]];
                window.sfx.craft();
            if (this.pack) this.pack.record('crafts', 1);
                this.toast(`Crafted ${def.name} ×${matched.count}!`);
                this.renderHotbar();
                this.renderCraftGrid();
            });
        } else {
            outEl.innerHTML = '<span class="modal-hint">Click cells with selected item to form a shape</span>';
        }
    }

    async renderModsModal() {
        const listEl = document.getElementById('modsList');
        if (!listEl) return;
        listEl.innerHTML = '<div class="save-empty">Loading JSON mod packs...</div>';
        try {
            const res = await fetch('/api/mods');
            const data = await res.json();
            this.modsList = data.mods || [];
        } catch (_) {
            this.modsList = [];
        }
        if (this.modsList.length === 0) {
            listEl.innerHTML = '<div class="save-empty">No JSON mods in data/mods/.</div>';
            return;
        }
        listEl.innerHTML = '';
        for (const m of this.modsList) {
            const row = document.createElement('div');
            row.className = 'craft-row ready';
            row.innerHTML = `<div class="craft-info"><div class="craft-name">${m.name}</div><div class="craft-ings">By ${m.author} · ${m.description}</div></div><button class="pixel-btn small">Apply</button>`;
            row.querySelector('button').addEventListener('click', () => {
                for (const [itemId, ov] of Object.entries(m.itemOverrides || {})) {
                    if (this.items[itemId]) Object.assign(this.items[itemId], ov);
                }
                window.sfx.craft();
            if (this.pack) this.pack.record('crafts', 1);
                this.toast(`Applied mod pack "${m.name}"!`);
            });
            listEl.appendChild(row);
        }
    }

    // ============ HOME SCREEN, TUTORIAL & SETTINGS ============

    defaultSettings() {
        return {
            shader: 'fantasy',
            volume: 70,
            musicVolume: 55,
            ambienceVolume: 40,
            sfxVolume: 80,
            tileSize: 48,
            bloom: 'standard',
            minimapSize: 240,
            uiMode: 'light',
            shake: true,
            clouds: true,
            particles: true,
            scanlines: false,
            keepInventory: false,
            autoTool: true,
            customUiKit: true
        };
    }

    loadSettings() {
        const defs = this.defaultSettings();
        try {
            const raw = localStorage.getItem('pixelcraft_settings');
            if (raw) return { ...defs, ...JSON.parse(raw) };
        } catch (_) {}
        return defs;
    }

    saveSettings() {
        try {
            localStorage.setItem('pixelcraft_settings', JSON.stringify(this.settings));
        } catch (_) {}
    }

    applyShader(presetId) {
        const p = window.SHADER_PRESETS[presetId] || window.SHADER_PRESETS.fantasy;
        this.activeShader = presetId in window.SHADER_PRESETS ? presetId : 'fantasy';
        this.canvas.style.filter = 'none';
        const overlay = document.getElementById('shaderOverlay');
        if (overlay) {
            overlay.style.background = p.overlay && p.overlay !== 'none' ? p.overlay : 'transparent';
            overlay.style.mixBlendMode = 'normal';
        }
        const scan = document.getElementById('scanlineOverlay');
        if (scan) scan.classList.toggle('hidden', !(p.scanlines || this.settings.scanlines));
        const sel = document.getElementById('shaderSelect');
        if (sel) sel.value = this.activeShader;
    }

    applySettings() {
        this.applyShader(this.settings.shader);
        window.sfx.setVolumes({
            master: Math.max(0, Math.min(1, (this.settings.volume ?? 70) / 100)),
            music: Math.max(0, Math.min(1, (this.settings.musicVolume ?? 55) / 100)),
            ambience: Math.max(0, Math.min(1, (this.settings.ambienceVolume ?? 40) / 100)),
            sfx: Math.max(0, Math.min(1, (this.settings.sfxVolume ?? 80) / 100))
        });
        this.tileSize = Math.max(24, Math.min(96, Number(this.settings.tileSize) || 48));
        if (this.minimapCanvas) {
            const ms = Number(this.settings.minimapSize) || 240;
            this.minimapCanvas.width = ms;
            this.minimapCanvas.height = ms;
        }
        // Sync controls
        const syncRange = (elId, valId, val, suffix = '%') => {
            const el = document.getElementById(elId);
            if (el) el.value = val;
            const vl = document.getElementById(valId);
            if (vl) vl.textContent = `${val}${suffix}`;
        };
        syncRange('setVolume', 'setVolumeVal', this.settings.volume ?? 70, '%');
        syncRange('setMusicVol', 'setMusicVolVal', this.settings.musicVolume ?? 55, '%');
        syncRange('setAmbienceVol', 'setAmbienceVolVal', this.settings.ambienceVolume ?? 40, '%');
        syncRange('setSfxVol', 'setSfxVolVal', this.settings.sfxVolume ?? 80, '%');
        syncRange('setTileSize', 'setTileSizeVal', this.settings.tileSize, 'px');
        const bEl = document.getElementById('setBloom');
        if (bEl) bEl.value = this.settings.bloom;
        const mEl = document.getElementById('setMinimapSize');
        if (mEl) mEl.value = String(this.settings.minimapSize);
        const uiEl = document.getElementById('setUiMode');
        if (uiEl) uiEl.value = this.settings.uiMode || 'light';
        const isDarkUi = this.settings.uiMode === 'dark';
        document.body.classList.toggle('ui-dark', isDarkUi);
        const ldBtn = document.getElementById('btnBagLightDark');
        if (ldBtn) ldBtn.textContent = isDarkUi ? '☀️ Light' : '🌙 Dark';
        const shEl = document.getElementById('setShake');
        if (shEl) shEl.checked = !!this.settings.shake;
        const clEl = document.getElementById('setClouds');
        if (clEl) clEl.checked = !!this.settings.clouds;
        const ptEl = document.getElementById('setParticles');
        if (ptEl) ptEl.checked = !!this.settings.particles;
        const scEl = document.getElementById('setScanlines');
        if (scEl) scEl.checked = !!this.settings.scanlines;
        const kiEl = document.getElementById('setKeepInv');
        if (kiEl) kiEl.checked = !!this.settings.keepInventory;
        const atEl = document.getElementById('setAutoTool');
        if (atEl) atEl.checked = this.settings.autoTool !== false;
        const kitOn = this.settings.customUiKit !== false;
        document.body.classList.toggle('custom-ui-kit', kitOn);
        const kitEl = document.getElementById('setCustomUiKit');
        if (kitEl) kitEl.checked = kitOn;
    }

    switchHomeTab(tabId) {
        const mainEl = document.getElementById('homeMainMenu');
        const subCard = document.getElementById('homeSubCard');
        const subTitle = document.getElementById('homeSubTitle');
        if (!mainEl || !subCard) return;

        if (tabId === 'main') {
            mainEl.classList.remove('hidden');
            subCard.classList.add('hidden');
            return;
        }
        mainEl.classList.add('hidden');
        subCard.classList.remove('hidden');
        const titles = { play: 'Singleplayer', multiplayer: 'Shared Worlds', tutorial: 'How to Play', settings: 'Options' };
        if (subTitle) subTitle.textContent = titles[tabId] || 'Menu';

        document.getElementById('homePagePlay').classList.toggle('hidden', tabId !== 'play');
        document.getElementById('homePageMultiplayer')?.classList.toggle('hidden', tabId !== 'multiplayer');
        document.getElementById('homePageTutorial').classList.toggle('hidden', tabId !== 'tutorial');
        document.getElementById('homePageSettings').classList.toggle('hidden', tabId !== 'settings');
        if (tabId === 'multiplayer') this.refreshSharedWorlds();
        if (tabId === 'tutorial') this.renderItemCodex();
        if (tabId === 'settings') {
            this.renderShaderCards();
            this.renderKeybindsUI();
        }
    }

    renderShaderCards() {
        const box = document.getElementById('shaderCards');
        if (!box) return;
        const swatches = {
            fantasy: 'linear-gradient(90deg, #16a34a, #38bdf8, #facc15)',
            golden:  'linear-gradient(90deg, #b45309, #f59e0b, #fb7185)',
            dreamy:  'linear-gradient(90deg, #c084fc, #7dd3fc, #fde68a)',
            moonlit: 'linear-gradient(90deg, #0f172a, #0e7490, #5eead4)',
            crt:     'linear-gradient(90deg, #020617, #22c55e, #020617)',
            noir:    'linear-gradient(90deg, #0f172a, #94a3b8, #f8fafc)',
            default: 'linear-gradient(90deg, #334155, #64748b, #cbd5e1)'
        };
        box.innerHTML = '';
        for (const [id, p] of Object.entries(window.SHADER_PRESETS)) {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = `shader-card ${this.activeShader === id ? 'active' : ''}`;
            card.innerHTML = `
                <div class="shader-swatch" style="background:${swatches[id] || swatches.default}"></div>
                <div class="shader-card-name">${p.name}</div>
                <div class="shader-card-desc">${p.desc || ''}</div>
            `;
            card.addEventListener('click', () => {
                this.settings.shader = id;
                this.saveSettings();
                this.applyShader(id);
                this.renderShaderCards();
                window.sfx.pickup();
            });
            box.appendChild(card);
        }
    }

    setupHomeAndSettings() {
        document.querySelectorAll('[data-home]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (this.running && btn.dataset.home === 'main') {
                    document.getElementById('titleScreen').classList.add('hidden');
                } else {
                    this.switchHomeTab(btn.dataset.home);
                }
            });
        });
        const quickBtn = document.getElementById('btnHomeQuickPlay');
        if (quickBtn) {
            quickBtn.addEventListener('click', async () => {
                window.sfx._ensure();
                const lastSlot = localStorage.getItem('pixelcraft_last_slot') || 'slot1';
                let hasSave = !!localStorage.getItem(`pixelcraft_save_${lastSlot}`);
                if (!hasSave) {
                    try {
                        const res = await fetch('/api/saves');
                        if (res.ok) {
                            const d = await res.json();
                            if (d.saves && d.saves.length > 0) {
                                await this.loadGame(d.saves[0].slot);
                                return;
                            }
                        }
                    } catch (_) {}
                }
                if (hasSave) {
                    await this.loadGame(lastSlot);
                    return;
                }
                this.startNewWorld(String(Math.floor(Math.random() * 999999)), this.selectedClass, true, 'survival');
            });
        }
        // Pick a fun Minecraft-style pulsing splash line!
        const splashEl = document.getElementById('mcSplashText');
        if (splashEl) {
            const splashes = [
                'Craft. Build. Survive!',
                '12 Tiered Biomes!',
                'Watch out for Night!',
                'Mine Stone with a Pickaxe!',
                'Now with 10 Hearts!',
                'Swim the Rivers!',
                'Slay the Tempest Sovereign!',
                '3 Dimensions to Explore!',
                'Build Holographic Blueprints!'
            ];
            splashEl.textContent = splashes[Math.floor(Math.random() * splashes.length)];
        }
        document.querySelectorAll('[data-go-home]').forEach(btn => {
            btn.addEventListener('click', () => {
                if (this.running) {
                    document.getElementById('titleScreen').classList.add('hidden');
                } else {
                    this.switchHomeTab(btn.dataset.goHome);
                }
            });
        });

        const bind = (id, key, isBool = false, isNum = false) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('input', () => {
                this.settings[key] = isBool ? el.checked : (isNum ? Number(el.value) : el.value);
                this.saveSettings();
                this.applySettings();
            });
            el.addEventListener('change', () => {
                this.settings[key] = isBool ? el.checked : (isNum ? Number(el.value) : el.value);
                this.saveSettings();
                this.applySettings();
            });
        };
        bind('setVolume', 'volume', false, true);
        bind('setMusicVol', 'musicVolume', false, true);
        bind('setAmbienceVol', 'ambienceVolume', false, true);
        bind('setSfxVol', 'sfxVolume', false, true);
        bind('setTileSize', 'tileSize', false, true);

        const reloadBgmBtn = document.getElementById('btnReloadBgm');
        if (reloadBgmBtn) {
            reloadBgmBtn.addEventListener('click', async () => {
                const count = await window.sfx.refreshTracks();
                window.sfx.uiClick();
                this.toast(count > 0 ? `Loaded ${count} custom BGM track(s) from assets/audio/!` : 'No custom BGM files found in assets/audio/ — using built-in synth.');
            });
        }
        bind('setBloom', 'bloom');
        bind('setMinimapSize', 'minimapSize', false, true);
        bind('setUiMode', 'uiMode');
        bind('setShake', 'shake', true);
        bind('setClouds', 'clouds', true);
        bind('setParticles', 'particles', true);
        bind('setScanlines', 'scanlines', true);
        bind('setKeepInv', 'keepInventory', true);
        bind('setAutoTool', 'autoTool', true);
        bind('setCustomUiKit', 'customUiKit', true);

        const resetBtn = document.getElementById('btnResetSettings');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                this.settings = this.defaultSettings();
                this.saveSettings();
                this.applySettings();
                this.renderShaderCards();
                this.toast('Settings reset to defaults!');
            });
        }
        this.renderShaderCards();
        this.renderKeybindsUI();
        this.refreshSharedWorlds();

        // Item Encyclopedia live search & category filter
        this.codexCategory = 'all';
        const cSearch = document.getElementById('codexSearchInput');
        if (cSearch) cSearch.addEventListener('input', () => this.renderItemCodex());
        document.querySelectorAll('#codexCatTabs .craft-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#codexCatTabs .craft-tab').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.codexCategory = btn.dataset.codex;
                this.renderItemCodex();
            });
        });
        const resetKb = document.getElementById('btnResetKeybinds');
        if (resetKb) {
            resetKb.addEventListener('click', () => {
                this.keybinds = this.defaultKeybinds();
                this.saveKeybinds();
                this.renderKeybindsUI();
                this.toast('Keybinds reset to defaults!');
            });
        }
        const bpBtn = document.getElementById('btnBlueprintToggle');
        if (bpBtn) bpBtn.addEventListener('click', () => this.togglePanel(this.openPanel === 'blueprint' ? null : 'blueprint'));
        const shBtn = document.getElementById('btnSaveSharedWorld');
        if (shBtn) shBtn.addEventListener('click', () => this.saveSharedWorld());
    }

    defaultKeybinds() {
        return {
            moveUp: 'w',
            moveDown: 's',
            moveLeft: 'a',
            moveRight: 'd',
            sprint: 'Shift',
            interact: 'e',
            craft: 'c',
            inventory: 'i',
            blueprint: 'b',
            buildStep: 'r',
            vehicle: 'v',
            hook: 'f',
            firework: 'g',
            fly: 'q',
            minimap: 'n',
            mute: 'm',
            action: ' '
        };
    }

    loadKeybinds() {
        const defs = this.defaultKeybinds();
        try {
            const raw = localStorage.getItem('pixelcraft_keybinds');
            if (raw) return { ...defs, ...JSON.parse(raw) };
        } catch (_) {}
        return defs;
    }

    saveKeybinds() {
        try { localStorage.setItem('pixelcraft_keybinds', JSON.stringify(this.keybinds)); } catch (_) {}
    }

    formatActionLabel(action) {
        const labels = {
            moveUp: 'Move Up', moveDown: 'Move Down', moveLeft: 'Move Left', moveRight: 'Move Right',
            sprint: 'Sprint', interact: 'Interact / Station', craft: 'Hand Crafting', inventory: 'Inventory & Charms',
            blueprint: 'Blueprints', buildStep: 'Build Blueprint Step', vehicle: 'Mount / Exit Vehicle',
            hook: 'Grappling Hook', firework: 'Boost Rocket', fly: 'Fly / Glide / Dash',
            minimap: 'Minimap Zoom', mute: 'Mute Audio', action: 'Place / Use / Thruster'
        };
        return labels[action] || action;
    }

    formatKeyLabel(k) {
        if (k === ' ') return 'Space';
        if (k.length === 1) return k.toUpperCase();
        return k;
    }

    renderKeybindsUI() {
        const box = document.getElementById('keybindsGrid');
        if (!box) return;
        box.innerHTML = '';
        for (const action of Object.keys(this.defaultKeybinds())) {
            const row = document.createElement('div');
            row.className = 'setting-row kb-row';
            const isWait = this.rebindingAction === action;
            row.innerHTML = `
                <span>${this.formatActionLabel(action)}</span>
                <button type="button" class="kb-btn ${isWait ? 'waiting' : ''}">${isWait ? 'Press key...' : this.formatKeyLabel(this.keybinds[action])}</button>
            `;
            row.querySelector('button').addEventListener('click', () => {
                this.rebindingAction = isWait ? null : action;
                this.renderKeybindsUI();
            });
            box.appendChild(row);
        }
    }

    // ============ SEARCHABLE ITEM ENCYCLOPEDIA (CODEX) ============

    _buildCodexIndex() {
        if (this._codexIndex) return this._codexIndex;
        const idx = {};
        const ensure = (id) => {
            if (!idx[id]) idx[id] = { sources: new Set(), craftsAt: new Set(), usedIn: new Set() };
            return idx[id];
        };

        // 1. Scan world objects (trees, rocks, ores, plants, pickups)
        for (const [objId, def] of Object.entries(window.OBJECT_DEFS || {})) {
            const label = objId.replace(/_/g, ' ');
            const req = def.requireToolForDrop ? ` (${def.tool})` : (def.minPower > 0 ? ` (${def.tool} T${def.minPower})` : '');
            if (def.drop) ensure(def.drop).sources.add(`${label}${req}`);
            if (def.bonus?.item) ensure(def.bonus.item).sources.add(`${label} (bonus)`);
        }
        // 2. Scan mobs & bosses
        for (const [mobId, m] of Object.entries(this.mobDefs || {})) {
            for (const d of (m.drops || [])) {
                ensure(d.item).sources.add(`${m.name}`);
            }
        }
        // 3. Scan recipes (where crafted + what uses it!)
        for (const r of (this.crafting.recipes || [])) {
            const stName = this.crafting.formatStation(r.station || 'hand');
            ensure(r.result).craftsAt.add(stName);
            const resName = this.items[r.result]?.name || r.result;
            for (const ingId of Object.keys(r.ingredients || {})) {
                ensure(ingId).usedIn.add(resName);
            }
        }
        this._codexIndex = idx;
        return idx;
    }

    _itemActionSummary(def) {
        if (def.type === 'weapon') return `Combat (${def.weapon || 'melee'})${def.manaCost ? ` · ${def.manaCost} MP` : ''}`;
        if (def.type === 'tool') return `Mining/Chopping ${def.tool} (Tier ${def.power || 1})`;
        if (def.type === 'food') return `Eat to heal +${def.heal || 0} HP, +${def.hunger || 0} Hunger`;
        if (def.type === 'potion') {
            if (def.buff === 'heat_resist') return 'Drink for Heat Resistance (2m)';
            if (def.buff === 'cold_resist') return 'Eat/Drink for Cold Resistance (2m)';
            if (def.buff === 'ironskin') return 'Drink for +8 DEF (1m)';
            if (def.buff === 'speed') return 'Drink for Speed/Stamina Boost';
            return `Drink to restore ${def.heal ? `+${def.heal} HP ` : ''}${def.mana ? `+${def.mana} MP` : ''}`.trim();
        }
        if (def.type === 'charm') {
            const parts = [];
            if (def.hpBonus) parts.push(`+${def.hpBonus} HP`);
            if (def.defense) parts.push(`+${def.defense} DEF`);
            if (def.regen) parts.push(`+${def.regen} HP/s`);
            if (def.heatResist) parts.push('Heat Resist');
            if (def.coldResist) parts.push('Cold Resist');
            if (def.reviveOnce) parts.push('Revives Once');
            return `Equip in Charm slot (${parts.join(', ')})`;
        }
        if (def.type === 'accessory') {
            const parts = [];
            if (def.defense) parts.push(`+${def.defense} DEF`);
            if (def.speedBonus) parts.push(`+${Math.round(def.speedBonus * 100)}% SPD`);
            if (def.dash) parts.push('Air Dash [Q]');
            if (def.flight) parts.push('Flight/Glide [Q]');
            return `Equip in Accessory slot (${parts.join(', ') || 'Passive perk'})`;
        }
        if (def.type === 'armor') return `Equip in Armor slot (+${def.defense || 0} DEF)`;
        if (def.type === 'summon') return `Right-click to summon Boss: ${this.mobDefs[def.summonBoss]?.name || def.summonBoss}`;
        if (def.type === 'event') return `Right-click to trigger Event: ${def.triggerEvent.replace(/_/g, ' ')}`;
        if (def.type === 'vehicle') return `Place & press [V] to drive/fly (${def.vehicleType})`;
        if (def.type === 'utility') {
            if (def.utility === 'hook') return 'Press [F] to grapple to trees/walls';
            if (def.utility === 'firework') return 'Press [G] for glider/wing boost';
            if (def.utility === 'powercell') return 'Use while riding vehicle for super boost';
            if (def.utility === 'purify') return 'Cleanse Corruption tiles nearby';
            if (def.utility === 'blueprint') return 'Opens Holographic Blueprints [B]';
        }
        if (def.type === 'placeable') {
            if (def.station) return `Place station & press [E] for exclusive recipes`;
            if (def.placeGround) return `Place floor/bridge tile (${def.placeGround.replace(/_/g, ' ')})`;
            return `Place block/object in the world`;
        }
        return 'Crafting material / Currency';
    }

    renderItemCodex() {
        const list = document.getElementById('codexList');
        const countEl = document.getElementById('codexCount');
        if (!list) return;

        const q = (document.getElementById('codexSearchInput')?.value || '').trim().toLowerCase();
        const cat = this.codexCategory || 'all';
        const index = this._buildCodexIndex();

        const matchesCat = (def) => {
            if (cat === 'all') return true;
            if (cat === 'gear') return ['armor', 'charm', 'accessory'].includes(def.type);
            if (cat === 'food') return ['food', 'potion'].includes(def.type);
            if (cat === 'special') return ['summon', 'event', 'vehicle', 'utility'].includes(def.type);
            return def.type === cat;
        };

        const entries = [];
        for (const [id, def] of Object.entries(this.items || {})) {
            if (!matchesCat(def)) continue;
            const info = index[id] || { sources: new Set(), craftsAt: new Set(), usedIn: new Set() };
            const sources = Array.from(info.sources);
            const craftsAt = Array.from(info.craftsAt);
            const usedIn = Array.from(info.usedIn);
            const action = this._itemActionSummary(def);
            const haystack = `${id} ${def.name} ${def.type} ${def.rarity || ''} ${sources.join(' ')} ${craftsAt.join(' ')} ${usedIn.join(' ')} ${action}`.toLowerCase();
            if (q && !haystack.includes(q)) continue;
            entries.push({ id, def, sources, craftsAt, usedIn, action });
        }

        if (countEl) countEl.textContent = String(entries.length);
        list.innerHTML = '';
        if (entries.length === 0) {
            list.innerHTML = '<div class="save-empty">No items match your search.</div>';
            return;
        }

        for (const e of entries) {
            const { def, sources, craftsAt, usedIn, action } = e;
            const icon = window.assets.getIconDataURL(def.sprite, 36, def.tint);
            const stats = [];
            if (def.damage) stats.push(`DMG ${def.damage}`);
            if (def.defense) stats.push(`DEF ${def.defense}`);
            if (def.hpBonus) stats.push(`+${def.hpBonus} HP`);
            if (def.heal) stats.push(`HEAL ${def.heal}`);
            if (def.mana) stats.push(`MP ${def.mana}`);
            if (def.power) stats.push(`T${def.power}`);

            const srcParts = [];
            if (sources.length) srcParts.push(`Drops: ${sources.slice(0, 4).join(', ')}${sources.length > 4 ? ` +${sources.length - 4}` : ''}`);
            if (craftsAt.length) srcParts.push(`Crafted at: ${craftsAt.join(', ')}`);
            const srcText = srcParts.length ? srcParts.join(' · ') : 'Loot chests / Trade with Villagers';
            const usesText = usedIn.length
                ? `Crafts: ${usedIn.slice(0, 4).join(', ')}${usedIn.length > 4 ? ` +${usedIn.length - 4} more` : ''}`
                : action;

            const card = document.createElement('div');
            card.className = `codex-card rarity-${def.rarity || 'common'}`;
            card.innerHTML = `
                <img src="${icon}" class="codex-icon" alt="${def.name}">
                <div class="codex-body">
                    <div class="codex-title-row">
                        <span class="codex-name rarity-text-${def.rarity || 'common'}">${def.name}</span>
                        <span class="codex-type">${def.type}</span>
                    </div>
                    ${stats.length ? `<div class="codex-stats">${stats.join(' · ')}</div>` : ''}
                    <div class="codex-meta"><b>From:</b> ${srcText}</div>
                    <div class="codex-meta uses"><b>Use:</b> ${usesText}</div>
                </div>
            `;
            list.appendChild(card);
        }
    }

    // ============ WAYPOINTS SYSTEM ============

    addWaypoint(name, x, y, color = '#38bdf8') {
        const wp = { id: `wp_${Date.now()}_${Math.floor(Math.random() * 999)}`, name, x: Math.round(x), y: Math.round(y), color };
        this.waypoints.push(wp);
        window.sfx.waypoint();
        this.toast(`📍 Waypoint "${name}" added at (${wp.x}, ${wp.y})`);
        this.renderMinimap();
        if (this.openPanel === 'waypoints') this.renderWaypointsModal();
    }

    addWaypointFromForm() {
        const nameEl = document.getElementById('wpNameInput');
        const colEl = document.getElementById('wpColorInput');
        const name = (nameEl?.value || '').trim() || `Pin (${Math.floor(this.player.x)}, ${Math.floor(this.player.y)})`;
        const color = colEl?.value || '#38bdf8';
        this.addWaypoint(name, Math.floor(this.player.x), Math.floor(this.player.y), color);
        if (nameEl) nameEl.value = '';
    }

    showDeathScreen(noteText = '') {
        this.togglePanel(null);
        this.toggleCrafting(false);
        const screen = document.getElementById('deathScreen');
        if (!screen) return;
        const isHC = this.player.mode === 'hardcore';
        const titleEl = document.getElementById('deathTitle');
        const causeEl = document.getElementById('deathCause');
        const dayEl = document.getElementById('deathStatDay');
        const lvlEl = document.getElementById('deathStatLvl');
        const locEl = document.getElementById('deathStatLoc');
        const biomeEl = document.getElementById('deathStatBiome');
        const noteEl = document.getElementById('deathNote');
        const btnEl = document.getElementById('btnDeathRespawn');
        const hintEl = document.getElementById('deathRespawnHint');

        const curTile = this.world.getTile(this.player.x, this.player.y);
        const bName = this.biomes[curTile?.biome]?.name || (this.world.dimension === 'cave' ? 'Underground Cave' : 'Wilds');
        if (titleEl) titleEl.textContent = isHC ? 'GAME OVER' : 'YOU DIED';
        if (causeEl) causeEl.textContent = this.lastDeathCause || 'Slain in battle';
        if (dayEl) dayEl.textContent = `Day ${this.day}`;
        if (lvlEl) lvlEl.textContent = `LV ${this.player.level}`;
        if (locEl) locEl.textContent = `${Math.floor(this.player.x)}, ${Math.floor(this.player.y)}`;
        if (biomeEl) biomeEl.textContent = bName;
        if (noteEl) {
            noteEl.textContent = noteText;
            noteEl.classList.toggle('hidden', !noteText);
        }
        if (btnEl) btnEl.textContent = isHC ? 'New Hardcore World' : 'Respawn at World Spawn';
        if (hintEl) hintEl.textContent = isHC ? 'Press Enter to start a new world' : 'Press Enter to respawn';
        screen.classList.remove('hidden');
    }

    hideDeathScreen() {
        const screen = document.getElementById('deathScreen');
        if (screen) screen.classList.add('hidden');
    }

    handleDeathRespawn() {
        if (!this.player || !this.player.dead) return;
        this.hideDeathScreen();
        this._deathHandled = false;
        if (this.player.mode === 'hardcore') {
            this.toast('HARDCORE DEATH! World reset to Day 1.');
            this.startNewWorld(String(Math.floor(Math.random() * 999999)), this.player.classId, true, 'hardcore');
            return;
        }
        if (this.world && this.world.dimension !== 'overworld') {
            this.world.switchDimension('overworld');
        }
        this.player.respawn(this.world);
        this.camera.x = this.player.x;
        this.camera.y = this.player.y;
        this.renderMinimap(true);
        this.toast('Respawned at World Spawn (0, 0)!');
        window.sfx.pickup();
        this.renderHotbar();
        this.updateHUD();
    }

    handleDeathToTitle() {
        this.hideDeathScreen();
        this._deathHandled = false;
        if (this.player && this.player.dead && this.player.mode !== 'hardcore') {
            this.player.respawn(this.world);
        }
        this.running = false;
        document.getElementById('hudRoot').classList.add('hidden');
        document.getElementById('titleScreen').classList.remove('hidden');
        this.switchHomeTab('main');
        this.refreshSaveList();
    }

    _getBossSpriteURL(animId, size = 72, bossId = null) {
        if (bossId && window.bossSprites) {
            const url = window.bossSprites.getURL(bossId);
            if (url) return url;
        }
        if (!window.assets || !window.assets.config) return '';
        const anim = window.assets.config.animations[animId];
        if (!anim) return '';
        const img = window.assets.sheets[anim.sheet];
        if (!img || !img.complete) return '';
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, anim.frameW, anim.frameH, 0, 0, size, size);
        return c.toDataURL('image/png');
    }

    renderBossTrackerModal() {
        const list = document.getElementById('bossTrackerList');
        if (!list) return;
        const bosses = [
            { id: 'forest_sentinel', name: 'Forest Sentinel',        biome: 'Emerald Meadow / Forest (T1–T2)',     summon: 'Sentinel Sigil', trophy: 'Sentinel Trophy (+10% Speed aura)',      glow: '#4ade80' },
            { id: 'orc_warlord',     name: 'Grok, Orc Warlord',      biome: 'Highlands / Amber Woods (T3–T6)',     summon: 'War Horn',       trophy: 'Warlord Trophy (+15% Melee DMG aura)',   glow: '#f97316' },
            { id: 'wall_of_flesh',   name: 'Crimson Colossus',       biome: 'The Emberdeep (Ascended Era)',        summon: 'Colossus Core',  trophy: 'Colossus Trophy (+6 Defense aura)',      glow: '#ef4444' },
            { id: 'skeletal_lich',   name: 'Malakor, Skeletal Lich', biome: 'Glowing Mycelium / Night (T9)',     summon: 'Skull Relic',    trophy: 'Lich Trophy (Mana Regen aura)',          glow: '#38bdf8' },
            { id: 'ender_dragon',    name: 'Vaelor, Void Wyrm',      biome: 'The Hollow Void (T10)',               summon: 'Void Eye',       trophy: 'Void Wyrm Trophy (+2 Max Hearts aura)',  glow: '#c084fc' },
            { id: 'storm_king',      name: 'Tempest Sovereign',      biome: 'Frostpeak / Final Endgame (T10)',     summon: 'Storm Crown',    trophy: 'Tempest Trophy (+20% All DMG aura)',     glow: '#facc15' }
        ];
        list.innerHTML = '';
        for (const b of bosses) {
            const done = this.defeatedBosses.includes(b.id);
            const mdef = this.mobDefs[b.id] || {};
            const sprUrl = this._getBossSpriteURL(mdef.idleAnim || 'orc_idle', 72, b.id);
            const card = document.createElement('div');
            card.className = `boss-card ${done ? 'defeated' : ''}`;
            card.style.setProperty('--boss-glow', done ? '#4ade80' : b.glow);
            card.innerHTML = `
                <div class="boss-portrait">
                    ${sprUrl ? `<img src="${sprUrl}" alt="${b.name}">` : `<span style="font-size:28px;">${done ? '🏆' : '💀'}</span>`}
                </div>
                <div class="boss-card-body">
                    <div class="boss-card-head">
                        <span class="boss-card-name">${b.name}</span>
                        <span class="boss-status ${done ? 'ok' : ''}">${done ? '✓ SLAIN' : 'ACTIVE'}</span>
                    </div>
                    <div class="boss-meta stats">HP ${mdef.hp || '?'} · DMG ${mdef.damage || '?'} · ${mdef.scale || 1}×</div>
                    <div class="boss-meta">${b.biome}</div>
                    <div class="boss-meta">Summon: <b>${b.summon}</b></div>
                    <div class="boss-trophy">🏆 ${b.trophy}</div>
                </div>
            `;
            list.appendChild(card);
        }
    }

    // ============ ENHANCEMENT HELPERS (#10, #13, #14, #16, #17, #18) ============

    _pinSelectedWorkbenchRecipe() {
        if (!this.wbSelectedRecipeId) return;
        this.pinnedRecipeId = this.wbSelectedRecipeId;
        window.sfx.uiClick();
        this.updateHUD();
        const r = this.crafting.recipes.find(x => x.id === this.pinnedRecipeId);
        this.toast(`📌 Pinned "${this.items[r?.result]?.name || this.pinnedRecipeId}" to HUD!`);
    }

    _savePendingPin() {
        if (!this.pendingPin) return;
        const name = (document.getElementById('pinNameInput')?.value || '').trim() || `Pin (${this.pendingPin.x}, ${this.pendingPin.y})`;
        const color = document.getElementById('pinColorInput')?.value || '#38bdf8';
        this.addWaypoint(name, this.pendingPin.x, this.pendingPin.y, color);
        this.pendingPin = null;
        this.togglePanel(null);
    }

    _saveSignText() {
        if (!this.editingSignKey) return;
        const text = (document.getElementById('signTextInput')?.value || '').trim();
        const prev = this.world.deltas.get(this.editingSignKey) || {};
        prev.signText = text;
        this.world.deltas.set(this.editingSignKey, prev);
        if (text) {
            const [tx, ty] = this.editingSignKey.split(',').map(Number);
            this.waypoints = this.waypoints.filter(w => !(w.x === tx && w.y === ty));
            this.addWaypoint(text, tx, ty, '#facc15');
        }
        this.editingSignKey = null;
        this.togglePanel(null);
        this.toast('🪧 Sign updated!');
    }

    _sortActiveChest() {
        if (!this.activeChestKey) return;
        const raw = this.world.chests.get(this.activeChestKey) || {};
        const sorted = {};
        Object.keys(raw).sort((a, b) => (this.items[a]?.name || a).localeCompare(this.items[b]?.name || b)).forEach(k => { sorted[k] = raw[k]; });
        this.world.chests.set(this.activeChestKey, sorted);
        window.sfx.uiClick();
        this.renderChestModal();
        this.toast('⇅ Chest sorted alphabetically!');
    }

    _quickStackChest() {
        if (!this.activeChestKey) return;
        const chest = this.world.chests.get(this.activeChestKey) || {};
        let moved = 0;
        for (const id of Object.keys(chest)) {
            const have = this.player.inventory[id] || 0;
            if (have > 0) {
                chest[id] += have;
                this.player.consumeItems({ [id]: have });
                moved += have;
            }
        }
        window.sfx.pickup();
        this.renderChestModal();
        this.renderHotbar();
        this.toast(moved > 0 ? `⤓ Quick-stacked ${moved} matching item(s)!` : 'No matching items in your bag.');
    }

    renderMasteryModal() {
        const list = document.getElementById('masteryList');
        const badge = document.getElementById('masteryPtsBadge');
        if (!list) return;
        const pts = this.mastery?.points || 0;
        if (badge) badge.textContent = `${pts} Mastery Point${pts === 1 ? '' : 's'}`;
        list.innerHTML = '';
        for (const p of (window.MASTERY_PERKS || [])) {
            const rank = this.mastery?.ranks?.[p.id] || 0;
            const canBuy = pts > 0 && rank < p.max;
            const row = document.createElement('div');
            row.className = 'recipe-card';
            row.innerHTML = `
                <div style="font-size:22px;margin-right:10px;">${p.icon}</div>
                <div class="recipe-info" style="flex:1;">
                    <div class="recipe-name">${p.name} <span style="color:#facc15;font-size:11px;">(${rank}/${p.max})</span></div>
                    <div class="recipe-desc">${p.desc}</div>
                </div>
                <button type="button" class="pixel-btn small ${canBuy ? 'primary' : ''}" ${canBuy ? '' : 'disabled'}>${rank >= p.max ? 'MAX' : '+1'}</button>
            `;
            const btn = row.querySelector('button');
            if (btn && canBuy) {
                btn.addEventListener('click', () => {
                    this.mastery.points--;
                    this.mastery.ranks[p.id] = rank + 1;
                    window.sfx.levelUp();
                    this.toast(`Upgraded ${p.name} to Rank ${rank + 1}!`);
                    this.renderMasteryModal();
                });
            }
            list.appendChild(row);
        }
    }

    _pollGamepad() {
        if (!navigator.getGamepads) return;
        const gp = Array.from(navigator.getGamepads()).find(Boolean);
        if (!gp) return;
        const ax = gp.axes[0] || 0;
        const ay = gp.axes[1] || 0;
        this.keys['ArrowLeft'] = ax < -0.35;
        this.keys['ArrowRight'] = ax > 0.35;
        this.keys['ArrowUp'] = ay < -0.35;
        this.keys['ArrowDown'] = ay > 0.35;
        const press = (idx) => gp.buttons[idx]?.pressed && !this._gpPrev[idx];
        if (press(0)) { if (this.openPanel === 'station') this._wbCraftSelected(); else this.tryInteract(); }
        if (press(1) && this.openPanel) this.togglePanel(null);
        if (press(3)) this.player.triggerParry();
        if (this.openPanel === 'station' && (press(4) || press(5))) {
            this.wbTab = this.wbTab === 'recipes' ? 'info' : 'recipes';
            this.renderStationModal();
        }
        gp.buttons.forEach((b, i) => { this._gpPrev[i] = !!b.pressed; });
    }

    renderWaypointsModal() {
        const list = document.getElementById('waypointsList');
        if (!list) return;
        list.innerHTML = '';
        if (this.waypoints.length === 0) {
            list.innerHTML = '<div class="save-empty">No waypoints yet. Add one above or click right on the minimap!</div>';
            return;
        }
        for (const wp of this.waypoints) {
            const dist = Math.round(Math.hypot(wp.x - this.player.x, wp.y - this.player.y));
            const row = document.createElement('div');
            row.className = 'craft-row ready';
            row.innerHTML = `
                <div style="width:14px;height:14px;border-radius:3px;transform:rotate(45deg);background:${wp.color};border:1px solid #fff;flex-shrink:0;"></div>
                <div class="craft-info">
                    <div class="craft-name">${wp.name}</div>
                    <div class="craft-ings">(${wp.x}, ${wp.y}) · ${dist} tiles away</div>
                </div>
                <div style="display:flex;gap:5px;">
                    ${this.player.mode === 'creative' ? `<button class="pixel-btn small primary" data-tp="${wp.id}">TP</button>` : ''}
                    <button class="pixel-btn small danger" data-del="${wp.id}">✕</button>
                </div>
            `;
            const tpBtn = row.querySelector('[data-tp]');
            if (tpBtn) {
                tpBtn.addEventListener('click', () => {
                    this.player.x = wp.x + 0.5;
                    this.player.y = wp.y + 0.5;
                    this.camera.x = this.player.x;
                    this.camera.y = this.player.y;
                    this.togglePanel(null);
                    this.toast(`Teleported to "${wp.name}"!`);
                });
            }
            row.querySelector('[data-del]').addEventListener('click', () => {
                this.waypoints = this.waypoints.filter(x => x.id !== wp.id);
                this.renderWaypointsModal();
                this.renderMinimap();
            });
            list.appendChild(row);
        }
    }

    // ============ LEGO FORTNITE SYSTEM HELPERS ============

    equipCharm(id) {
        if (!this.player.charms) this.player.charms = [null, null, null];
        const empty = this.player.charms.findIndex(x => !x);
        const idx = empty !== -1 ? empty : 0;
        this.player.charms[idx] = id;
        this.toast(`Equipped ${this.player.getDisplayName(id)} in Charm Slot ${idx + 1}!`);
        window.sfx.place();
        this.updateHUD();
    }

    toggleMountVehicle() {
        if (this.activeVehicle) {
            this.toast(`Dismounted ${this.activeVehicle.type}.`);
            this.activeVehicle = null;
            return;
        }
        const near = this.vehicles.find(v => Math.hypot(v.x - this.player.x, v.y - this.player.y) < 2.6);
        if (near) {
            this.activeVehicle = near;
            window.sfx.place();
            this.toast(`Mounted ${near.type.toUpperCase()}! WASD steer · Space thruster · [V] exit`);
        } else {
            this.toast('No nearby vehicle. Craft a Rover, Boat, or Airship [C]!');
        }
    }

    _renderAutoRoofs(ctx, worldToScreen, ts) {
        if (!this.world || !this.player || this.world.dimension === 'cave') return;
        const ptx = Math.floor(this.player.x);
        const pty = Math.floor(this.player.y);
        const visited = new Set();
        const isWallOrDoor = (tx, ty) => {
            const t = this.world.getTile(tx, ty);
            if (!t || !t.obj) return false;
            const d = window.OBJECT_DEFS[t.obj];
            return d && (d.kind === 'wall' || d.kind === 'door');
        };
        const isRoofable = (tx, ty) => {
            const t = this.world.getTile(tx, ty);
            if (!t) return false;
            return ['wood_floor', 'stone_brick', 'structure'].includes(t.groundType);
        };

        // Scan visible neighborhood around player for enclosed walled buildings
        const scanR = 14;
        for (let ty = pty - scanR; ty <= pty + scanR; ty++) {
            for (let tx = ptx - scanR; tx <= ptx + scanR; tx++) {
                const k = `${tx},${ty}`;
                if (visited.has(k) || !isWallOrDoor(tx, ty)) continue;
                // Flood-fill contiguous wall/floor rectangle bounding box
                let minX = tx, maxX = tx, minY = ty, maxY = ty;
                const q = [[tx, ty]];
                visited.add(k);
                let wallCount = 0;
                let stoneWalls = 0;
                while (q.length > 0 && wallCount < 80) {
                    const [cx, cy] = q.pop();
                    const ct = this.world.getTile(cx, cy);
                    if (ct && (ct.obj === 'stone_wall' || ct.obj === 'dark_wall')) stoneWalls++;
                    wallCount++;
                    if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
                    if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
                    for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
                        const nk = `${nx},${ny}`;
                        if (!visited.has(nk) && isWallOrDoor(nx, ny)) {
                            visited.add(nk);
                            q.push([nx, ny]);
                        }
                    }
                }
                const bw = maxX - minX + 1;
                const bh = maxY - minY + 1;
                // Only roof genuine house-sized enclosed footprints (3x3 to 10x9 with roofable interior)
                if (bw < 3 || bh < 3 || bw > 10 || bh > 9 || wallCount < 8) continue;
                if (!isRoofable(minX + 1, minY + 1)) continue;

                const playerInside = this.player.x >= minX + 0.65 && this.player.x <= maxX + 0.35 && this.player.y >= minY + 0.65 && this.player.y <= maxY + 0.92;
                const alpha = playerInside ? 0.08 : 1.0;
                const roofSpr = stoneWalls > wallCount * 0.4 ? 'roof_teal' : 'roof_wood';
                const lift = this.getSmoothElevLift(minX, minY, ts);
                const [sx, sy] = worldToScreen(minX, minY, lift);
                const rw = bw * ts;
                const rh = (bh - 0.35) * ts;
                ctx.save();
                ctx.globalAlpha = alpha;
                // Overhang shadow on front wall
                if (!playerInside) {
                    ctx.fillStyle = 'rgba(0,0,0,0.28)';
                    ctx.fillRect(sx - 3, sy + rh - Math.round(ts * 0.4), rw + 6, Math.round(ts * 0.25));
                }
                window.assets.drawSprite(ctx, roofSpr, sx - 6, sy - Math.round(ts * 0.42), rw + 12, rh);
                // Crisp sunlit ridge line down the center of the pitched roof
                ctx.fillStyle = 'rgba(255,255,255,0.22)';
                ctx.fillRect(sx - 4, sy - Math.round(ts * 0.42) + Math.round(rh * 0.45), rw + 8, 3);
                ctx.restore();
            }
        }
    }

    _isBlueprintUnlocked(bp) {
        if (!bp || !bp.unlockReq || this.player.mode === 'creative') return true;
        const req = bp.unlockReq;
        if (!req.level && !req.benchLv && !req.bosses) return true;
        const lvOk = req.level ? this.player.level >= req.level : false;
        const benchOk = req.benchLv ? this._getStationLevel('workbench') >= req.benchLv : false;
        const bossOk = req.bosses ? (this.defeatedBosses || []).length >= req.bosses : false;
        return lvOk || benchOk || bossOk;
    }

    renderBlueprintModal() {
        const list = document.getElementById('blueprintList');
        if (!list) return;
        list.innerHTML = '';
        for (const [id, bp] of Object.entries(window.BLUEPRINTS || {})) {
            const unlocked = this._isBlueprintUnlocked(bp);
            const row = document.createElement('div');
            row.className = `craft-row ${unlocked ? 'ready' : ''}`;
            row.style.opacity = unlocked ? '1' : '0.62';
            const tierColor = bp.tier >= 5 ? '#c084fc' : (bp.tier >= 4 ? '#facc15' : (bp.tier >= 3 ? '#38bdf8' : (bp.tier >= 2 ? '#4ade80' : '#e2e8f0')));
            row.innerHTML = `
                <div class="craft-info">
                    <div class="craft-name" style="color:${tierColor};">${bp.name} ${unlocked ? '' : '<span style="color:#fda4af;font-size:10px;margin-left:6px;">🔒 LOCKED</span>'}</div>
                    <div class="craft-ings">${bp.desc} (${bp.steps.length} steps${bp.roofName ? ` · 🏠 ${bp.roofName}` : ''})</div>
                    <div class="craft-ings" style="color:${unlocked ? '#4ade80' : '#fde047'};font-size:10px;">${unlocked ? '✓ Available' : bp.unlockText}</div>
                </div>
                <button class="pixel-btn ${unlocked ? 'primary' : ''} small" ${unlocked ? '' : 'disabled'}>${unlocked ? 'Project' : 'Locked'}</button>
            `;
            if (unlocked) {
                row.querySelector('button').addEventListener('click', () => {
                    this.activeBlueprint = { id, x: Math.floor(this.player.x) + 2, y: Math.floor(this.player.y) - 1, stepIdx: 0 };
                    this.togglePanel(null);
                    this.toast(`Blueprint "${bp.name}" projected! Press [R] to build each holographic step!`);
                });
            }
            list.appendChild(row);
        }
    }

    buildNextBlueprintStep() {
        if (!this.activeBlueprint) return;
        const bp = window.BLUEPRINTS[this.activeBlueprint.id];
        if (!bp) { this.activeBlueprint = null; return; }
        const st = bp.steps[this.activeBlueprint.stepIdx];
        if (!st) {
            this.toast(`★ Blueprint "${bp.name}" Complete! ★`);
            window.sfx.levelUp();
            this.activeBlueprint = null;
            return;
        }
        if (this.player.mode !== 'creative' && !this.player.consumeItems(st.cost || {})) {
            const need = Object.entries(st.cost || {}).map(([k, v]) => `${v} ${this.items[k]?.name || k}`).join(', ');
            this.toast(`Next Blueprint step needs: ${need}`);
            return;
        }
        const tx = this.activeBlueprint.x + st.dx;
        const ty = this.activeBlueprint.y + st.dy;
        const patch = {};
        if (st.ground) { patch.ground = st.ground; patch.groundType = st.gt; }
        if (st.obj) patch.obj = st.obj;
        this.world.setTile(tx, ty, patch);
        this.spawnParticles(tx + 0.5, ty + 0.5, '#facc15', 8);
        window.sfx.place();
        this.activeBlueprint.stepIdx++;
        if (this.activeBlueprint.stepIdx >= bp.steps.length) {
            this.toast(`★ Blueprint "${bp.name}" Complete! ★`);
            window.sfx.levelUp();
            this.activeBlueprint = null;
        }
        this.renderHotbar();
    }

    async refreshSharedWorlds() {
        const box = document.getElementById('sharedWorldList');
        if (!box) return;
        try {
            const res = await fetch('/api/worlds');
            const data = await res.json();
            const worlds = data.worlds || [];
            if (worlds.length === 0) {
                box.innerHTML = '<div class="save-empty">No shared cloud worlds yet — save one from Pause menu!</div>';
                return;
            }
            box.innerHTML = '';
            worlds.forEach(w => {
                const row = document.createElement('div');
                row.className = 'save-row';
                row.innerHTML = `<div><strong>☁ ${w.name}</strong><span class="save-meta">Day ${w.day} · Seed ${w.seed}</span></div><button class="pixel-btn small primary">Join</button>`;
                row.querySelector('button').addEventListener('click', () => this.joinSharedWorld(w.id));
                box.appendChild(row);
            });
        } catch (_) {}
    }

    async saveSharedWorld() {
        const wid = this.sharedWorldId || `realm_${String(this.world.seed).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || '1'}`;
        this.sharedWorldId = wid;
        const payload = {
            id: wid,
            name: `Shared ${this.world.seed}`,
            seed: this.world.seed,
            rules: this.rules,
            time: { worldTime: this.worldTime, day: this.day },
            player: this.player.exportState(),
            world: this.world.exportState()
        };
        try {
            const res = await fetch(`/api/worlds/${wid}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            if (res.ok) this.toast(`☁ Synced shared world "${wid}" for friends to join!`);
        } catch (_) {
            this.toast('Could not sync shared world.');
        }
    }

    async joinSharedWorld(wid) {
        try {
            const res = await fetch(`/api/worlds/${wid}`);
            if (!res.ok) return;
            const d = await res.json();
            this.sharedWorldId = wid;
            this.startNewWorld(d.seed || 1337, this.selectedClass, true, this.selectedMode);
            this.world.importState(d.world);
            if (d.rules) this.rules = d.rules;
            this.worldTime = d.time?.worldTime ?? 0.22;
            this.day = d.time?.day ?? 1;
            this.toast(`☁ Joined shared world "${d.name}" (Day ${this.day})!`);
        } catch (_) {}
    }
}

window.addEventListener('load', () => {
    window.game = new Game();
});
