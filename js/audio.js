/**
 * PixelCraft Realms — Adaptive Web Audio SFX, Ambience & BGM Engine.
 *
 * Features:
 * - Separate Master / SFX / Music / Ambience buses with dynamics limiting
 * - Filtered-noise + harmonic SFX scheduled via ctx.currentTime (no setTimeout drift)
 * - Auto-discovers custom BGM files dropped into assets/audio/ via /api/audio/list
 *   (title, meadow, night, desert, snow, swamp, cave, nether, end, boss)
 * - Smooth crossfading between custom audio tracks (HTMLAudioElement)
 * - Built-in procedural Web Audio ambient soundtrack fallback when no custom file exists
 * - Continuous subtle biome/water/cave ambience bed
 */
class SoundFX {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.sfxGain = null;
        this.ambienceGain = null;
        this.musicBusGain = null;
        this.noiseBuffer = null;
        this.pinkBuffer = null;

        this._muted = false;
        this._volume = 0.7;      // master 0..1
        this.sfxVolume = 0.8;    // 0..1
        this.musicVolume = 0.55; // 0..1
        this.ambienceVolume = 0.4; // 0..1

        // Custom audio file discovery & crossfade state
        this.customTracks = {};  // { moodName: '/audio/file.ogg' }
        this.fallbackDayTrack = null;
        this.tracksLoaded = false;
        this.audioElA = null;
        this.audioElB = null;
        this.activeEl = null;
        this.activeUrl = null;
        this.fadeTimer = null;
        this.currentMood = 'title';
        this.currentLabel = 'Built-in Synth';
        this.inWater = false;
        this.unlocked = false;

        // Procedural fallback BGM & ambience nodes
        this._ambNode = null;
        this._ambFilter = null;
        this._ambVolNode = null;
        this._ambBirdsGain = null;
        this._ambWaterGain = null;
        this._ambLoopsStarted = false;
        this._synthTimer = null;
        this._synthStep = 0;

        // Real decoded .ogg sample banks (loaded lazily once AudioContext unlocks)
        this._samplesLoaded = false;
        this._buffers = {}; // { bankName: [AudioBuffer, ...] }
        this._lastIdx = {};
        this._SAMPLE_BANKS = {
            chop: ['DesignedAxe1.ogg', 'DesignedAxe2.ogg', 'DesignedAxe3.ogg', 'DesignedAxe4.ogg'],
            mine: ['DesignedPickaxe1.ogg', 'DesignedPickaxe2.ogg', 'DesignedPickaxe3.ogg', 'DesignedPickaxe4.ogg'],
            hammer: ['Hammer1.ogg', 'Hammer2.ogg', 'Hammer3.ogg'],
            woodPlace: ['WoodLogHandling1.ogg', 'WoodLogHandling2.ogg', 'WoodLogHandling3.ogg'],
            woodBreak: ['WoodSnap1.ogg', 'WoodSnap2.ogg', 'WoodSnap3.ogg', 'WoodSnap4.ogg', 'WoodSnap5.ogg'],
            crystalBreak: ['LargeGlassMirrorSmash1.ogg', 'LargeGlassMirrorSmash2.ogg', 'LargeGlassMirrorCrunch1.ogg', 'LargeGlassMirrorCrunch2.ogg'],
            clothBreak: ['ClothRip1.ogg', 'ClothRip2.ogg', 'ClothRip3.ogg'],
            crateBreak: ['CardboardBoxRip1.ogg', 'CardboardBoxRip2.ogg'],
            metalBreak: ['MetalCabinet1.ogg', 'Hammer1.ogg', 'Hammer2.ogg', 'Hammer3.ogg'],
            rockBreak: ['Rockfall1.ogg', 'Rockfall2.ogg', 'Rockfall3.ogg', 'Gravelfall1.ogg', 'Gravelfall2.ogg', 'Gravelfall3.ogg'],
            grassBreak: ['GrassRip1.ogg', 'GrassRip2.ogg'],
            hit: ['DesignedPunch1.ogg', 'DesignedPunch2.ogg', 'DesignedPunch3.ogg', 'DesignedPunch4.ogg'],
            hurt: ['HumanInjured1.ogg', 'HumanInjured2.ogg', 'HumanInjured3.ogg', 'HumanInjured4.ogg'],
            eat: ['EatingFood1.ogg', 'EatingFood2.ogg', 'EatingFood3.ogg'],
            bottle: ['SmallGlassBottles1.ogg', 'SmallGlassBottles2.ogg'],
            doorOpen: ['OldDoorOpen.ogg'],
            doorClose: ['OldDoorClose.ogg'],
            chest: ['MetalCabinet1.ogg'],
            switchOn: ['SwitchButton1_On.ogg'],
            switchOff: ['SwitchButton1_Off.ogg'],
            splash: ['WaterSplash1.ogg', 'WaterSplash2.ogg'],
            stepStone: ['FootstepsConcrete1.ogg', 'FootstepsConcrete2.ogg', 'FootstepsConcrete3.ogg', 'FootstepsConcrete4.ogg'],
            stepSand: ['FootstepsDryBeachTwigs1.ogg', 'FootstepsDryBeachTwigs2.ogg', 'FootstepsDryBeachTwigs3.ogg', 'FootstepsDryBeachTwigs4.ogg'],
            stepSnow: ['FootstepsSlushSnow1.ogg', 'FootstepsSlushSnow2.ogg', 'FootstepsSlushSnow3.ogg', 'FootstepsSlushSnow4.ogg'],
            stepGrass: ['FootstepsStoneDirt1.ogg', 'FootstepsStoneDirt2.ogg', 'FootstepsStoneDirt3.ogg', 'FootstepsStoneDirt4.ogg'],
            ambBirds: ['BirdsCrowsDistantAmbienceLoop.ogg'],
            ambWater: ['CoastalWavesOnRocksLoop.ogg']
        };

        this.MOOD_LABELS = {
            title:      'Title Theme',
            meadow:     'Emerald Meadow',
            forest:     'Ancient Forest',
            autumn:     'Amber Woods',
            sakura:     'Sakura Grove',
            swamp:      'Murky Bog',
            jungle:     'Verdant Jungle',
            lost_isles: 'Sunken Atolls',
            mountains:  'Granite Mountains',
            highlands:  'Stone Highlands',
            desert:     'Sunscar Desert',
            snow:       'Frostpeak Tundra',
            volcanic:   'Volcanic Caldera',
            mushroom:   'Glowing Mycelium',
            corruption: 'The Blightlands',
            nether:     'The Emberdeep',
            end:        'The Hollow Void',
            night:      'Starlit Night',
            boss:       'Boss Encounter'
        };

        this.refreshTracks();
    }

    get muted() { return this._muted; }
    set muted(v) {
        this._muted = !!v;
        this._applyGains();
        if (this.activeEl) {
            this.activeEl.muted = this._muted;
        }
        if (this.audioElA) this.audioElA.muted = this._muted;
        if (this.audioElB) this.audioElB.muted = this._muted;
    }

    get volume() { return this._volume; }
    set volume(v) {
        this._volume = Math.max(0, Math.min(1, Number(v) || 0));
        this._applyGains();
        this._syncActiveElVolume();
    }

    setVolumes({ master, music, ambience, sfx } = {}) {
        if (master !== undefined) this._volume = Math.max(0, Math.min(1, master));
        if (music !== undefined) this.musicVolume = Math.max(0, Math.min(1, music));
        if (ambience !== undefined) this.ambienceVolume = Math.max(0, Math.min(1, ambience));
        if (sfx !== undefined) this.sfxVolume = Math.max(0, Math.min(1, sfx));
        this._applyGains();
        this._syncActiveElVolume();
    }

    _ensure() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            this.ctx = new AC();

            // Soft limiter so layered SFX + ambience + BGM never clip
            const comp = this.ctx.createDynamicsCompressor();
            comp.threshold.value = -10;
            comp.knee.value = 18;
            comp.ratio.value = 6;
            comp.attack.value = 0.005;
            comp.release.value = 0.14;
            comp.connect(this.ctx.destination);

            this.masterGain = this.ctx.createGain();
            this.sfxGain = this.ctx.createGain();
            this.ambienceGain = this.ctx.createGain();
            this.musicBusGain = this.ctx.createGain();

            this.sfxGain.connect(this.masterGain);
            this.ambienceGain.connect(this.masterGain);
            this.musicBusGain.connect(this.masterGain);

            // Gentle damped delay send on music bus for lush, spacious depth
            this.musicDelay = this.ctx.createDelay(1.0);
            this.musicDelay.delayTime.value = 0.34;
            this.musicDelayFilter = this.ctx.createBiquadFilter();
            this.musicDelayFilter.type = 'lowpass';
            this.musicDelayFilter.frequency.value = 1600;
            this.musicDelayFeedback = this.ctx.createGain();
            this.musicDelayFeedback.gain.value = 0.28;
            this.musicDelayWet = this.ctx.createGain();
            this.musicDelayWet.gain.value = 0.24;

            this.musicBusGain.connect(this.musicDelay);
            this.musicDelay.connect(this.musicDelayFilter);
            this.musicDelayFilter.connect(this.musicDelayFeedback);
            this.musicDelayFeedback.connect(this.musicDelay);
            this.musicDelayFilter.connect(this.musicDelayWet);
            this.musicDelayWet.connect(this.masterGain);

            this.masterGain.connect(comp);

            this._buildNoiseBuffers();
            this._applyGains();
            this._startAmbienceBed();
            this._startSynthLoop();
            this._loadSampleBanks();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (!this.unlocked) {
            this.unlocked = true;
            this._updateMusicPlayback();
        }
        return this.muted ? null : this.ctx;
    }

    async _loadSampleBanks() {
        if (this._samplesLoaded || !this.ctx) return;
        this._samplesLoaded = true;
        const entries = Object.entries(this._SAMPLE_BANKS);
        await Promise.all(entries.map(async ([bank, files]) => {
            const loaded = [];
            for (const fname of files) {
                try {
                    const res = await fetch(`/audio/sfx/${encodeURIComponent(fname)}`);
                    if (!res.ok) continue;
                    const arr = await res.arrayBuffer();
                    const buf = await this.ctx.decodeAudioData(arr);
                    loaded.push(buf);
                } catch (_) {}
            }
            if (loaded.length > 0) this._buffers[bank] = loaded;
        }));
        this._startRealAmbienceLoops();
    }

    _playSample(bank, vol = 0.5, rateMin = 0.94, rateMax = 1.06, delay = 0) {
        const ctx = this._ensure();
        if (!ctx) return false;
        const list = this._buffers[bank];
        if (!list || list.length === 0) return false;
        // Avoid repeating exact same variation twice in a row
        let idx = Math.floor(Math.random() * list.length);
        if (list.length > 1 && idx === this._lastIdx[bank]) {
            idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
        }
        this._lastIdx[bank] = idx;
        const src = ctx.createBufferSource();
        src.buffer = list[idx];
        src.playbackRate.value = rateMin + Math.random() * (rateMax - rateMin);
        const gain = ctx.createGain();
        gain.gain.value = vol;
        src.connect(gain);
        gain.connect(this.sfxGain);
        src.start(ctx.currentTime + delay);
        return true;
    }

    _startRealAmbienceLoops() {
        if (this._ambLoopsStarted || !this.ctx) return;
        this._ambLoopsStarted = true;
        const makeLoop = (bank) => {
            const list = this._buffers[bank];
            if (!list || !list[0]) return null;
            const src = this.ctx.createBufferSource();
            src.buffer = list[0];
            src.loop = true;
            const g = this.ctx.createGain();
            g.gain.value = 0;
            src.connect(g);
            g.connect(this.ambienceGain);
            src.start();
            return g;
        };
        this._ambBirdsGain = makeLoop('ambBirds');
        this._ambWaterGain = makeLoop('ambWater');
        this._updateAmbienceColor();
    }

    _applyGains() {
        if (!this.ctx || !this.masterGain) return;
        const t = this.ctx.currentTime;
        const m = this._muted ? 0 : this._volume;
        this.masterGain.gain.setTargetAtTime(m, t, 0.04);
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume, t, 0.03);
        this.ambienceGain.gain.setTargetAtTime(this.ambienceVolume * 0.42, t, 0.12);
        this.musicBusGain.gain.setTargetAtTime(this.musicVolume * 0.48, t, 0.15);
    }

    _targetElVolume() {
        if (this._muted) return 0;
        return Math.max(0, Math.min(1, this._volume * this.musicVolume));
    }

    _syncActiveElVolume() {
        if (this.activeEl && !this.fadeTimer) {
            this.activeEl.volume = this._targetElVolume();
        }
    }

    _buildNoiseBuffers() {
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * 2.0);
        // White noise
        this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
        const wd = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;

        // Soft pink-ish noise (Paul Kellet approximation)
        this.pinkBuffer = this.ctx.createBuffer(1, len, sr);
        const pd = this.pinkBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
            const w = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + w * 0.0555179;
            b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520;
            b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522;
            b5 = -0.7616 * b5 - w * 0.0168980;
            pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
            b6 = w * 0.115926;
        }
    }

    // ============ CUSTOM BGM AUTO-DISCOVERY & CROSSFADING ============

    async refreshTracks() {
        try {
            const res = await fetch('/api/audio/list', { cache: 'no-store' });
            if (!res.ok) return 0;
            const data = await res.json();
            this.customTracks = data.tracks || {};
            const files = data.files || [];
            // Pick a sensible fallback daytime track if meadow isn't explicitly named
            this.fallbackDayTrack = this.customTracks.meadow
                || this.customTracks.overworld
                || (files.find(f => !['title', 'boss', 'night', 'nether', 'end', 'cave'].includes(f.name))?.url)
                || (files[0]?.url)
                || null;
            this.tracksLoaded = true;
            if (this.unlocked) this._updateMusicPlayback();
            this._emitStatus();
            return files.length;
        } catch (_) {
            return 0;
        }
    }

    _resolveTrackUrl(mood) {
        const t = this.customTracks;
        if (!t) return null;
        if (t[mood]) return t[mood];
        // Friendly aliases & sensible fallbacks per biome
        const aliases = {
            boss:       ['combat', 'battle'],
            title:      ['menu', 'meadow', 'overworld'],
            forest:     ['woods', 'meadow', 'overworld'],
            autumn:     ['amber', 'forest', 'meadow'],
            sakura:     ['meadow', 'autumn', 'forest'],
            swamp:      ['jungle', 'forest', 'mushroom'],
            jungle:     ['swamp', 'forest'],
            lost_isles: ['atolls', 'island', 'beach', 'ocean', 'meadow'],
            mountains:  ['highlands', 'stone', 'meadow'],
            highlands:  ['mountains', 'stone', 'meadow'],
            desert:     ['dry_valley', 'badlands', 'sand'],
            snow:       ['frostlands', 'tundra', 'glacier', 'ice'],
            volcanic:   ['nether', 'desert', 'highlands'],
            mushroom:   ['cave', 'underground', 'mycelium'],
            corruption: ['blight', 'crimson', 'swamp', 'dark'],
            nether:     ['emberdeep', 'lava', 'hell', 'cave'],
            end:        ['void', 'hollow_void', 'space'],
            night:      [],
            meadow:     ['overworld', 'day', 'plains']
        };
        for (const a of (aliases[mood] || [])) {
            if (t[a]) return t[a];
        }
        if (['boss', 'night', 'nether', 'end', 'corruption', 'mushroom'].includes(mood)) return null;
        return this.fallbackDayTrack;
    }

    setContext({ screen = 'game', biome = 'meadow', dimension = 'overworld', isNight = false, hasBoss = false, inWater = false, weather = 'clear' } = {}) {
        this.inWater = !!inWater;
        this.weather = weather || 'clear';
        let mood = 'meadow';
        if (screen === 'title') mood = 'title';
        else if (hasBoss) mood = 'boss';
        else if (dimension === 'nether') mood = 'nether';
        else if (dimension === 'end') mood = 'end';
        else if (biome === 'mushroom') mood = 'mushroom';
        else if (biome === 'corruption' || biome === 'crimson') mood = 'corruption';
        else if (isNight) mood = 'night';
        else if (this.MOOD_LABELS[biome]) mood = biome;
        else mood = 'meadow';

        if (mood !== this.currentMood) {
            this.currentMood = mood;
            this._synthStep = 0;
            this._updateAmbienceColor();
            this._updateMusicPlayback();
        } else {
            this._updateAmbienceColor();
        }
    }

    _updateMusicPlayback() {
        const url = this._resolveTrackUrl(this.currentMood);
        const labelBase = this.MOOD_LABELS[this.currentMood] || this.currentMood;
        if (url) {
            const fname = decodeURIComponent(url.split('/').pop());
            this.currentLabel = `${fname} (${labelBase})`;
            if (url !== this.activeUrl) {
                this._crossfadeToUrl(url);
            }
        } else {
            this.currentLabel = `Built-in Synth · ${labelBase}`;
            if (this.activeUrl) {
                this._fadeOutCustomTrack();
            }
        }
        this._emitStatus();
    }

    _emitStatus() {
        const el = document.getElementById('bgmNowPlaying');
        if (el) el.textContent = this.currentLabel;
    }

    _ensureAudioEls() {
        if (!this.audioElA) {
            this.audioElA = new Audio();
            this.audioElA.loop = true;
            this.audioElA.preload = 'auto';
            this.audioElA.volume = 0;
            this.audioElA.muted = this._muted;
        }
        if (!this.audioElB) {
            this.audioElB = new Audio();
            this.audioElB.loop = true;
            this.audioElB.preload = 'auto';
            this.audioElB.volume = 0;
            this.audioElB.muted = this._muted;
        }
    }

    _crossfadeToUrl(url) {
        if (!this.unlocked) return;
        this._ensureAudioEls();
        const incoming = this.activeEl === this.audioElA ? this.audioElB : this.audioElA;
        const outgoing = this.activeEl;
        this.activeUrl = url;
        this.activeEl = incoming;

        incoming.src = url;
        incoming.currentTime = 0;
        incoming.volume = 0;
        incoming.muted = this._muted;
        incoming.play().catch(() => {
            // If playback failed (e.g. corrupt file), fall back gracefully to built-in synth
            this.activeUrl = null;
            this.activeEl = null;
            this.currentLabel = `Built-in Synth · ${this.MOOD_LABELS[this.currentMood] || this.currentMood}`;
            this._emitStatus();
        });

        if (this.fadeTimer) clearInterval(this.fadeTimer);
        const startOutVol = outgoing ? outgoing.volume : 0;
        const steps = 20;
        let step = 0;
        this.fadeTimer = setInterval(() => {
            step++;
            const p = step / steps;
            const target = this._targetElVolume();
            incoming.volume = Math.min(1, target * p);
            if (outgoing) {
                outgoing.volume = Math.max(0, startOutVol * (1 - p));
            }
            if (step >= steps) {
                clearInterval(this.fadeTimer);
                this.fadeTimer = null;
                if (outgoing) {
                    outgoing.pause();
                    outgoing.currentTime = 0;
                }
            }
        }, 55);
    }

    _fadeOutCustomTrack() {
        const outgoing = this.activeEl;
        this.activeUrl = null;
        this.activeEl = null;
        if (!outgoing) return;
        if (this.fadeTimer) clearInterval(this.fadeTimer);
        const startVol = outgoing.volume;
        let step = 0;
        this.fadeTimer = setInterval(() => {
            step++;
            outgoing.volume = Math.max(0, startVol * (1 - step / 15));
            if (step >= 15) {
                clearInterval(this.fadeTimer);
                this.fadeTimer = null;
                outgoing.pause();
                outgoing.currentTime = 0;
            }
        }, 50);
    }

    // ============ BIOME AMBIENCE BED ============

    _startAmbienceBed() {
        if (!this.ctx || !this.pinkBuffer || this._ambNode) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.pinkBuffer;
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        filter.Q.value = 0.8;

        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.value = 0.14;
        lfoGain.gain.value = 110;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();

        const vol = this.ctx.createGain();
        vol.gain.value = 0.16;

        src.connect(filter);
        filter.connect(vol);
        vol.connect(this.ambienceGain);
        src.start();

        this._ambNode = src;
        this._ambFilter = filter;
        this._ambVolNode = vol;
        this._updateAmbienceColor();
    }

    _updateAmbienceColor() {
        if (!this.ctx || !this._ambFilter || !this._ambVolNode) return;
        const t = this.ctx.currentTime;
        const mood = this.currentMood;
        let freq = 320;
        let gain = 0.12;
        if (this.inWater) { freq = 520; gain = 0.2; }
        else if (mood === 'snow') { freq = 760; gain = 0.2; }
        else if (mood === 'highlands') { freq = 620; gain = 0.22; }
        else if (mood === 'desert') { freq = 480; gain = 0.17; }
        else if (mood === 'nether') { freq = 155; gain = 0.26; }
        else if (mood === 'corruption') { freq = 190; gain = 0.22; }
        else if (mood === 'mushroom') { freq = 230; gain = 0.16; }
        else if (mood === 'end') { freq = 260; gain = 0.15; }
        else if (mood === 'night') { freq = 240; gain = 0.13; }
        else if (mood === 'lost_isles') { freq = 440; gain = 0.12; }
        // #20 Weather rain / storm hiss bed boost
        if (this.weather === 'rain') { freq = Math.max(freq, 1150); gain = Math.max(gain, 0.28); }
        else if (this.weather === 'storm' || this.weather === 'blizzard') { freq = Math.max(freq, 1450); gain = Math.max(gain, 0.36); }
        this._ambFilter.frequency.setTargetAtTime(freq, t, 0.8);
        this._ambVolNode.gain.setTargetAtTime(gain, t, 0.6);
        if (this._ambBirdsGain) {
            const birds = ['title', 'meadow', 'forest', 'autumn', 'jungle'].includes(mood) && !this.inWater;
            const bVol = mood === 'forest' || mood === 'jungle' ? 0.65 : (mood === 'meadow' ? 0.55 : 0.35);
            this._ambBirdsGain.gain.setTargetAtTime(birds ? bVol : 0.0, t, 1.1);
        }
        if (this._ambWaterGain) {
            const waveVol = this.inWater ? 0.66 : (mood === 'lost_isles' ? 0.42 : 0.0);
            this._ambWaterGain.gain.setTargetAtTime(waveVol, t, 0.9);
        }
    }

    // ============ PER-BIOME PROCEDURAL BGM SEQUENCER (15 UNIQUE TRACKS) ============

    _startSynthLoop() {
        if (this._synthTimer) return;
        // Each biome has its own tempo, chord progression, scale, melody, bass, timbre, and filter!
        const tracks = {
            title: {
                stepMs: 360, leadWave: 'triangle', padWave: 'sine', bassWave: 'triangle', cutoff: 1450, padVol: 0.085, leadVol: 0.075,
                scale: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25], // C Maj Pentatonic
                chords: [[0, 2, 3], [4, 0, 2], [3, 5, 1], [2, 4, 6]],
                melody: [0, -1, 2, 3, 5, -1, 4, 3, 2, -1, 0, 1, 2, -1, -1, -1, 3, -1, 5, 6, 7, -1, 5, 4, 3, -1, 2, 3, 0, -1, -1, -1]
            },
            meadow: {
                stepMs: 420, leadWave: 'triangle', padWave: 'sine', bassWave: 'sine', cutoff: 1300, padVol: 0.07, leadVol: 0.068,
                scale: [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33], // Warm pastoral C
                chords: [[0, 2, 3], [3, 0, 1], [4, 2, 0], [0, 3, 5]],
                melody: [0, 2, 3, -1, 4, 3, 2, -1, 5, -1, 4, 2, 1, -1, -1, -1, 2, 4, 5, -1, 6, 5, 3, -1, 2, 3, 0, -1, -1, -1, -1, -1]
            },
            forest: {
                stepMs: 410, leadWave: 'sine', padWave: 'triangle', bassWave: 'sine', cutoff: 980, padVol: 0.065, leadVol: 0.078,
                scale: [220.00, 246.94, 261.63, 293.66, 329.63, 392.00, 440.00], // A Dorian woodland flute
                chords: [[0, 2, 4], [3, 5, 0], [2, 4, 6], [0, 4, 5]],
                melody: [0, -1, 3, 4, 5, -1, 4, 2, 3, -1, 1, -1, 0, -1, -1, -1, 4, 5, 6, -1, 5, 4, 3, 2, 1, -1, 3, 2, 0, -1, -1, -1]
            },
            autumn: {
                stepMs: 460, leadWave: 'triangle', padWave: 'sine', bassWave: 'sine', cutoff: 1080, padVol: 0.075, leadVol: 0.066,
                scale: [246.94, 293.66, 329.63, 369.99, 440.00, 493.88, 587.33], // Warm golden B minor / D major
                chords: [[1, 3, 4], [0, 2, 4], [3, 5, 1], [2, 4, 6]],
                melody: [3, -1, 2, 1, 4, -1, 3, -1, 5, -1, 4, 3, 2, -1, -1, -1, 1, 2, 4, -1, 6, 4, 3, 1, 2, -1, 1, -1, 0, -1, -1, -1]
            },
            jungle: {
                stepMs: 265, leadWave: 'triangle', padWave: 'sine', bassWave: 'triangle', cutoff: 1600, padVol: 0.055, leadVol: 0.072, perc: 'tribal',
                scale: [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 523.25], // Lively marimba pulse
                chords: [[0, 2, 4], [3, 5, 0], [4, 6, 1], [0, 3, 4]],
                melody: [0, 2, 4, 2, 5, -1, 4, 2, 3, 5, 6, 5, 4, -1, 2, -1, 0, 4, 2, 5, 6, -1, 4, 3, 2, 4, 3, 1, 0, -1, -1, -1]
            },
            lost_isles: {
                stepMs: 315, leadWave: 'sine', padWave: 'sine', bassWave: 'sine', cutoff: 1750, padVol: 0.068, leadVol: 0.072, chime: true,
                scale: [293.66, 329.63, 369.99, 415.30, 440.00, 493.88, 587.33], // Breezy D Lydian
                chords: [[0, 2, 4], [1, 3, 5], [2, 4, 6], [0, 3, 4]],
                melody: [0, -1, 4, 3, 5, -1, 6, -1, 4, 3, 2, -1, 1, -1, 2, -1, 4, -1, 6, 5, 4, 2, 3, -1, 1, 2, 0, -1, -1, -1, -1, -1]
            },
            mountains: {
                stepMs: 500, leadWave: 'triangle', padWave: 'triangle', bassWave: 'triangle', cutoff: 820, padVol: 0.085, leadVol: 0.058,
                scale: [220.00, 246.94, 293.66, 329.63, 392.00, 440.00, 493.88], // Alpine A Dorian/fifths
                chords: [[0, 3, 5], [2, 4, 6], [1, 3, 5], [0, 3, 5]],
                melody: [0, -1, 3, 5, -1, 4, 3, -1, 2, -1, 4, -1, 5, -1, -1, -1, 4, -1, 5, 6, 5, 3, 2, -1, 1, -1, 2, -1, 0, -1, -1, -1]
            },
            highlands: {
                stepMs: 520, leadWave: 'sawtooth', padWave: 'triangle', bassWave: 'triangle', cutoff: 760, padVol: 0.085, leadVol: 0.055,
                scale: [196.00, 220.00, 261.63, 293.66, 329.63, 392.00, 440.00], // Noble sweeping fifths G
                chords: [[0, 3, 5], [2, 4, 6], [1, 3, 5], [0, 3, 5]],
                melody: [0, -1, -1, 3, 5, -1, -1, 4, 3, -1, 2, -1, 3, -1, -1, -1, 5, -1, 6, -1, 5, 3, 2, -1, 1, -1, 3, -1, 0, -1, -1, -1]
            },
            desert: {
                stepMs: 375, leadWave: 'sawtooth', padWave: 'triangle', bassWave: 'triangle', cutoff: 1120, padVol: 0.068, leadVol: 0.056, perc: 'shaker',
                scale: [293.66, 311.13, 369.99, 392.00, 440.00, 466.16, 554.37, 587.33], // D Phrygian Dominant / Hijaz
                chords: [[0, 2, 4], [1, 3, 5], [0, 2, 4], [3, 5, 0]],
                melody: [0, 1, 2, -1, 4, 3, 2, 1, 0, -1, 2, 4, 5, 4, 2, -1, 4, 5, 6, 5, 4, -1, 2, 3, 2, 1, 0, -1, -1, -1, -1, -1]
            },
            snow: {
                stepMs: 490, leadWave: 'sine', padWave: 'sine', bassWave: 'sine', cutoff: 2100, padVol: 0.062, leadVol: 0.066, chime: true, octave: 1.5,
                scale: [261.63, 293.66, 329.63, 392.00, 440.00, 493.88, 523.25], // Crisp crystalline tundra
                chords: [[0, 2, 5], [3, 4, 6], [2, 4, 5], [0, 3, 6]],
                melody: [5, -1, 4, -1, 6, -1, -1, 2, 3, -1, 4, -1, 5, -1, -1, -1, 6, -1, 5, -1, 3, 2, -1, 1, 2, -1, 0, -1, -1, -1, -1, -1]
            },
            mushroom: {
                stepMs: 390, leadWave: 'sine', padWave: 'sine', bassWave: 'triangle', cutoff: 1900, padVol: 0.065, leadVol: 0.065, chime: true,
                scale: [246.94, 277.18, 329.63, 369.99, 440.00, 493.88, 554.37], // Ethereal glowing Lydian/Mixolydian
                chords: [[0, 2, 4], [1, 3, 5], [2, 4, 6], [3, 5, 0]],
                melody: [0, 2, 4, 6, -1, 5, 3, 1, 2, 4, 5, -1, 6, 3, 2, -1, 1, 3, 5, 4, -1, 6, 2, 0, 4, -1, 3, -1, -1, -1, -1, -1]
            },
            corruption: {
                stepMs: 440, leadWave: 'sawtooth', padWave: 'sawtooth', bassWave: 'sawtooth', cutoff: 520, padVol: 0.06, leadVol: 0.048,
                scale: [146.83, 155.56, 207.65, 220.00, 233.08, 293.66], // Eerie tritone dread
                chords: [[0, 2, 4], [1, 2, 5], [0, 1, 3], [0, 2, 4]],
                melody: [0, -1, 2, 1, -1, -1, 4, 2, 0, -1, -1, 3, 2, 1, -1, -1, 5, -1, 2, -1, 4, 3, 1, -1, 0, -1, -1, -1, -1, -1, -1, -1]
            },
            nether: {
                stepMs: 480, leadWave: 'sawtooth', padWave: 'sawtooth', bassWave: 'square', cutoff: 390, padVol: 0.075, leadVol: 0.052, perc: 'rumble',
                scale: [110.00, 116.54, 155.56, 164.81, 174.61, 220.00], // Volcanic sub-bass Emberdeep
                chords: [[0, 3, 5], [1, 2, 4], [0, 3, 4], [0, 1, 3]],
                melody: [0, -1, -1, 1, 3, -1, 2, -1, 0, -1, 4, -1, 3, -1, 1, -1, 5, -1, 3, 2, -1, 1, 0, -1, -1, -1, -1, -1, -1, -1, -1, -1]
            },
            end: {
                stepMs: 580, leadWave: 'sine', padWave: 'sine', bassWave: 'sine', cutoff: 1400, padVol: 0.055, leadVol: 0.068, chime: true,
                scale: [196.00, 233.08, 261.63, 311.13, 369.99, 466.16, 554.37], // Vast cosmic Hollow Void
                chords: [[0, 3, 5], [1, 4, 6], [2, 4, 5], [0, 2, 4]],
                melody: [0, -1, -1, 5, -1, -1, 4, -1, -1, 2, -1, -1, 6, -1, -1, -1, 3, -1, 5, -1, -1, 1, -1, -1, 4, -1, -1, -1, 0, -1, -1, -1]
            },
            night: {
                stepMs: 520, leadWave: 'sine', padWave: 'sine', bassWave: 'sine', cutoff: 980, padVol: 0.06, leadVol: 0.062, chime: true,
                scale: [220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 493.88], // Gentle starlit lullaby
                chords: [[0, 2, 3], [1, 3, 5], [2, 4, 6], [0, 3, 4]],
                melody: [0, -1, 3, -1, 5, -1, 4, -1, 2, -1, -1, 3, 1, -1, -1, -1, 4, -1, 6, -1, 5, -1, 3, -1, 2, -1, 0, -1, -1, -1, -1, -1]
            },
            boss: {
                stepMs: 205, leadWave: 'sawtooth', padWave: 'sawtooth', bassWave: 'square', cutoff: 960, padVol: 0.08, leadVol: 0.068, perc: 'boss',
                scale: [146.83, 174.61, 196.00, 220.00, 233.08, 293.66, 349.23], // Urgent battle anthem
                chords: [[0, 1, 3], [4, 0, 2], [1, 3, 5], [0, 4, 3]],
                melody: [0, 0, 3, 4, 5, -1, 3, 4, 0, 0, 2, 3, 6, 5, 4, 3, 0, 3, 5, 3, 4, 4, 6, 5, 3, 2, 1, 2, 0, -1, 3, 0]
            }
        };

        this._synthTimer = true;
        const tick = () => {
            const tr = tracks[this.currentMood] || tracks.meadow;
            if (this.ctx && this.ctx.state === 'running' && !this._muted && !this.activeUrl) {
                const sc = tr.scale;
                const s = this._synthStep;
                const now = this.ctx.currentTime;
                const barIdx = Math.floor(s / 8) % tr.chords.length;
                const chord = tr.chords[barIdx];
                const dur = tr.stepMs / 1000;

                // Warm evolving pad chord every bar (8 steps)
                if (s % 8 === 0) {
                    const pDur = dur * 7.8;
                    this._musicNote(sc[chord[0]] * 0.5, pDur, tr.padWave, tr.padVol, tr.cutoff * 0.55, now);
                    this._musicNote(sc[chord[1]] * 0.5, pDur, tr.padWave, tr.padVol * 0.65, tr.cutoff * 0.6, now);
                    this._musicNote(sc[chord[2]] * 0.5, pDur, 'sine', tr.padVol * 0.5, tr.cutoff * 0.7, now);
                }

                // Bass pulse on strong beats
                if (s % 4 === 0 || (tr.perc === 'boss' && s % 2 === 0)) {
                    const bVol = tr.perc === 'boss' ? 0.068 : 0.042;
                    this._musicNote(sc[chord[0]] * 0.5, tr.perc === 'boss' ? dur * 0.78 : dur * 1.9, tr.bassWave, bVol, tr.cutoff * 0.45, now);
                }

                // Melody voice
                const mIdx = tr.melody[s % tr.melody.length];
                if (mIdx >= 0) {
                    const oct = tr.octave || 1;
                    const freq = sc[mIdx % sc.length] * oct;
                    const lDur = tr.perc === 'boss' ? dur * 0.92 : dur * 2.1;
                    this._musicNote(freq, lDur, tr.leadWave, tr.leadVol, tr.cutoff, now);
                    if (tr.chime) {
                        this._musicNote(freq * 2, lDur * 0.75, 'sine', tr.leadVol * 0.32, 3200, now + 0.012);
                    }
                }

                // Subtle rhythmic percussion for Jungle, Desert, Emberdeep & Boss fights!
                if (tr.perc === 'boss') {
                    if (s % 4 === 0) this._musicPerc('kick', 0.14, now);
                    if (s % 4 === 2) this._musicPerc('snare', 0.08, now);
                    this._musicPerc('hat', s % 2 === 0 ? 0.032 : 0.02, now);
                } else if (tr.perc === 'tribal') {
                    if (s % 4 === 0 || s % 8 === 3) this._musicPerc('tom', 0.075, now);
                    if (s % 2 === 1) this._musicPerc('shaker', 0.028, now);
                } else if (tr.perc === 'shaker' && s % 2 === 0) {
                    this._musicPerc('shaker', 0.022, now);
                } else if (tr.perc === 'rumble' && s % 8 === 0) {
                    this._musicPerc('kick', 0.11, now);
                }

                this._synthStep++;
            }
            this._synthTimeout = setTimeout(tick, tr.stepMs);
        };
        tick();
    }

    _musicPerc(kind, vol, startTime) {
        if (!this.ctx || !this.noiseBuffer) return;
        if (kind === 'kick' || kind === 'tom') {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            const f0 = kind === 'kick' ? 115 : 165;
            osc.frequency.setValueAtTime(f0, startTime);
            osc.frequency.exponentialRampToValueAtTime(kind === 'kick' ? 38 : 78, startTime + 0.12);
            g.gain.setValueAtTime(vol, startTime);
            g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.16);
            osc.connect(g);
            g.connect(this.musicBusGain);
            osc.start(startTime);
            osc.stop(startTime + 0.18);
            return;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = kind === 'snare' ? 'bandpass' : 'highpass';
        flt.frequency.setValueAtTime(kind === 'snare' ? 1400 : (kind === 'hat' ? 5200 : 3800), startTime);
        const g = this.ctx.createGain();
        const dur = kind === 'snare' ? 0.11 : 0.045;
        g.gain.setValueAtTime(vol, startTime);
        g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
        src.connect(flt);
        flt.connect(g);
        g.connect(this.musicBusGain);
        src.start(startTime, Math.random() * 0.5, dur + 0.02);
    }

    _musicNote(freq, dur, type, vol, cutoff, startTime) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cutoff, startTime);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(vol, startTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicBusGain);
        osc.start(startTime);
        osc.stop(startTime + dur + 0.05);
    }

    // ============ LOW-LEVEL SFX HELPERS (currentTime-scheduled) ============

    tone(freqStart, freqEnd, dur = 0.08, type = 'square', vol = 0.08, delay = 0) {
        const ctx = this._ensure();
        if (!ctx) return;
        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(20, freqStart), start);
        if (freqEnd !== freqStart) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + dur);
        }
        gain.gain.setValueAtTime(Math.max(0.0001, vol), start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(start);
        osc.stop(start + dur + 0.02);
    }

    noise(dur = 0.08, freq = 900, q = 1.2, filterType = 'bandpass', vol = 0.12, delay = 0, usePink = false) {
        const ctx = this._ensure();
        if (!ctx) return;
        const buf = usePink ? this.pinkBuffer : this.noiseBuffer;
        if (!buf) return;
        const start = ctx.currentTime + delay;
        const src = ctx.createBufferSource();
        src.buffer = buf;

        const filter = ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(freq, start);
        filter.Q.setValueAtTime(q, start);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(Math.max(0.0001, vol), start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        const offset = Math.random() * Math.max(0, buf.duration - dur - 0.1);
        src.start(start, offset, dur + 0.02);
    }

    // ============ GAME SFX ============

    chop() {
        if (!this._playSample('chop', 0.58, 0.92, 1.08)) {
            const p = 0.92 + Math.random() * 0.16;
            this.tone(175 * p, 78 * p, 0.08, 'triangle', 0.16);
            this.noise(0.06, 650 * p, 1.4, 'bandpass', 0.14);
        }
    }

    mine() {
        if (!this._playSample('mine', 0.48, 0.92, 1.1)) {
            const p = 0.92 + Math.random() * 0.18;
            this.tone(920 * p, 540 * p, 0.06, 'triangle', 0.09);
            this.tone(1480 * p, 980 * p, 0.04, 'sine', 0.05);
            this.noise(0.05, 1900 * p, 2.2, 'bandpass', 0.1);
        }
    }

    place() {
        if (!this._playSample('woodPlace', 0.42, 0.92, 1.08)) {
            const p = 0.95 + Math.random() * 0.1;
            this.tone(190 * p, 260 * p, 0.07, 'triangle', 0.13);
            this.noise(0.04, 520, 1.0, 'lowpass', 0.09, 0, true);
        }
    }

    swing() {
        const p = 0.9 + Math.random() * 0.2;
        this.noise(0.11, 780 * p, 1.6, 'bandpass', 0.12);
        this.tone(310 * p, 120 * p, 0.09, 'triangle', 0.05);
    }

    bow() {
        this.tone(420, 160, 0.13, 'triangle', 0.12);
        this.noise(0.09, 1400, 1.8, 'highpass', 0.08, 0.02);
    }

    magic() {
        this.tone(520, 980, 0.18, 'sine', 0.09);
        this.tone(780, 1320, 0.2, 'triangle', 0.05, 0.04);
    }

    hit() {
        if (!this._playSample('hit', 0.56, 0.9, 1.12)) {
            const p = 0.92 + Math.random() * 0.16;
            this.tone(155 * p, 55 * p, 0.1, 'sawtooth', 0.12);
            this.noise(0.07, 460 * p, 1.0, 'lowpass', 0.15);
        }
    }

    hurt() {
        const usedReal = this._playSample('hurt', 0.52, 0.94, 1.06);
        this.tone(210, 72, 0.16, 'sawtooth', usedReal ? 0.05 : 0.12);
        if (!usedReal) this.noise(0.12, 360, 0.9, 'lowpass', 0.16);
    }

    pickup() {
        const p = 0.96 + Math.random() * 0.1;
        this.tone(587 * p, 659 * p, 0.07, 'sine', 0.08);
        this.tone(880 * p, 1046 * p, 0.09, 'sine', 0.07, 0.05);
    }

    craft() {
        this._playSample('hammer', 0.45, 0.95, 1.08);
        this.tone(440, 554, 0.09, 'triangle', 0.09, 0.02);
        this.tone(659, 880, 0.15, 'triangle', 0.09, 0.08);
    }

    levelUp() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
            this.tone(f, f * 1.01, 0.16, 'triangle', 0.11, i * 0.075);
            this.tone(f * 2, f * 2, 0.12, 'sine', 0.04, i * 0.075);
        });
    }

    bossRoar() {
        this.tone(138, 44, 0.56, 'sawtooth', 0.16, 0);
        this.tone(92, 38, 0.62, 'square', 0.1, 0.12);
        this.noise(0.65, 240, 0.7, 'lowpass', 0.22, 0.02, true);
    }

    eat() {
        if (!this._playSample('eat', 0.5, 0.92, 1.08)) {
            this.noise(0.06, 1100, 1.8, 'bandpass', 0.11, 0);
            this.tone(280, 380, 0.05, 'triangle', 0.06, 0);
            this.noise(0.06, 980, 1.8, 'bandpass', 0.11, 0.09);
            this.tone(320, 440, 0.06, 'triangle', 0.06, 0.09);
        }
    }

    door(opening = true) {
        if (!this._playSample(opening ? 'doorOpen' : 'doorClose', 0.44, 0.95, 1.05)) {
            this.tone(180, 235, 0.09, 'triangle', 0.09, 0);
            this.noise(0.04, 700, 1.4, 'bandpass', 0.09, 0.06);
        }
    }

    hitMaterial(mat = 'stone') {
        if (mat === 'wood' || mat === 'axe' || mat === 'crate') {
            this.chop();
        } else if (mat === 'grass' || mat === 'plant' || mat === 'decor') {
            if (!this._playSample('grassBreak', 0.28, 0.96, 1.14)) {
                this.noise(0.06, 1100, 1.1, 'bandpass', 0.08, 0, true);
            }
        } else if (mat === 'crystal' || mat === 'glass') {
            if (!this._playSample('bottle', 0.42, 0.94, 1.18)) {
                this.tone(1320, 980, 0.06, 'sine', 0.08);
            }
        } else if (mat === 'cloth') {
            if (!this._playSample('clothBreak', 0.3, 0.95, 1.12)) {
                this.noise(0.06, 680, 1.0, 'bandpass', 0.06, 0, true);
            }
        } else if (mat === 'metal') {
            if (!this._playSample('hammer', 0.44, 0.95, 1.1)) {
                this.mine();
            }
        } else {
            this.mine();
        }
    }

    breakTile(kind = 'stone') {
        const map = {
            wood: 'woodBreak',
            axe: 'woodBreak',
            grass: 'grassBreak',
            plant: 'grassBreak',
            decor: 'grassBreak',
            crystal: 'crystalBreak',
            glass: 'crystalBreak',
            cloth: 'clothBreak',
            crate: 'crateBreak',
            metal: 'metalBreak',
            stone: 'rockBreak'
        };
        const bank = map[kind] || 'rockBreak';
        if (!this._playSample(bank, kind === 'crystal' ? 0.46 : 0.52, 0.92, 1.08)) {
            this.tone(190, 62, 0.13, 'sawtooth', 0.1);
            this.noise(0.14, 520, 0.9, 'lowpass', 0.16, 0, true);
        }
    }

    // ============ NEW SFX ============

    footstep(surface = 'grass') {
        if (surface === 'stone' || surface === 'stone_brick') {
            if (this._playSample('stepStone', 0.24, 0.92, 1.08)) return;
        } else if (surface === 'wood' || surface === 'wood_floor' || surface === 'bridge') {
            if (this._playSample('woodPlace', 0.16, 0.88, 1.12)) return;
        } else if (surface === 'sand') {
            if (this._playSample('stepSand', 0.22, 0.92, 1.08)) return;
        } else if (surface === 'snow') {
            if (this._playSample('stepSnow', 0.24, 0.92, 1.08)) return;
        } else {
            if (this._playSample('stepGrass', 0.2, 0.9, 1.1)) return;
        }
        const p = 0.88 + Math.random() * 0.24;
        this.noise(0.045, 760 * p, 1.1, 'bandpass', 0.045, 0, true);
    }

    splash() {
        if (!this._playSample('splash', 0.36, 0.9, 1.12)) {
            const p = 0.9 + Math.random() * 0.22;
            this.noise(0.14, 920 * p, 1.4, 'bandpass', 0.08, 0, true);
            this.tone(240 * p, 480 * p, 0.06, 'sine', 0.03, 0.03);
        }
    }

    uiClick() {
        if (!this._playSample('switchOn', 0.28, 0.96, 1.04)) {
            this.tone(620, 740, 0.04, 'triangle', 0.06);
        }
    }

    lever(on = true) {
        if (!this._playSample(on ? 'switchOn' : 'switchOff', 0.48, 0.95, 1.05)) {
            this.tone(on ? 420 : 280, on ? 560 : 210, 0.05, 'square', 0.06);
        }
    }

    chestOpen() {
        if (!this._playSample('chest', 0.44, 0.95, 1.05)) {
            this.tone(240, 340, 0.1, 'triangle', 0.09, 0);
            this.tone(360, 520, 0.12, 'sine', 0.08, 0.06);
        }
    }

    sleep() {
        [392.00, 329.63, 261.63].forEach((f, i) => {
            this.tone(f, f * 0.98, 0.36, 'sine', 0.07, i * 0.18);
        });
    }

    reforge() {
        this._playSample('hammer', 0.5, 1.0, 1.12);
        this.tone(1180, 920, 0.12, 'triangle', 0.1, 0);
        this.tone(1760, 1320, 0.18, 'sine', 0.06, 0.04);
    }

    portal() {
        this.tone(180, 540, 0.42, 'sine', 0.11, 0);
        this.tone(270, 810, 0.48, 'triangle', 0.06, 0.08);
        this.noise(0.45, 620, 1.6, 'bandpass', 0.11, 0, true);
    }

    death() {
        [293.66, 261.63, 220.00, 146.83].forEach((f, i) => {
            this.tone(f, f * 0.94, 0.24, 'sawtooth', 0.08, i * 0.11);
        });
    }

    heartbeat() {
        this.tone(62, 48, 0.10, 'sine', 0.09, 0);
        this.tone(58, 44, 0.12, 'sine', 0.07, 0.16);
    }

    waypoint() {
        this.tone(523.25, 783.99, 0.09, 'sine', 0.08, 0);
        this.tone(1046.5, 1174.66, 0.12, 'sine', 0.06, 0.06);
    }
}

window.sfx = new SoundFX();
