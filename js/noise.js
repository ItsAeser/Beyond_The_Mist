/**
 * Deterministic seeded 2D value noise + FBM + coordinate hash helpers
 * for true infinite procedural world generation.
 */
class SeededNoise {
    constructor(seed = 1337) {
        this.setSeed(seed);
    }

    setSeed(seed) {
        if (typeof seed === 'string') {
            let h = 2166136261 >>> 0;
            for (let i = 0; i < seed.length; i++) {
                h ^= seed.charCodeAt(i);
                h = Math.imul(h, 16777619);
            }
            this.seed = h >>> 0;
        } else {
            this.seed = (Number(seed) || 1337) >>> 0;
        }
    }

    hash2(x, y, salt = 0) {
        let h = Math.imul(x | 0, 374761393)
              ^ Math.imul(y | 0, 668265263)
              ^ Math.imul((this.seed + salt) | 0, 1442695041);
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        h = h ^ (h >>> 16);
        return (h >>> 0) / 4294967296;
    }

    _smooth(t) {
        return t * t * (3 - 2 * t);
    }

    value2D(x, y, salt = 0) {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = this._smooth(x - ix);
        const fy = this._smooth(y - iy);

        const a = this.hash2(ix, iy, salt);
        const b = this.hash2(ix + 1, iy, salt);
        const c = this.hash2(ix, iy + 1, salt);
        const d = this.hash2(ix + 1, iy + 1, salt);

        return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    }

    fbm(x, y, octaves = 4, salt = 0) {
        let val = 0;
        let amp = 0.5;
        let freq = 1;
        let norm = 0;
        for (let i = 0; i < octaves; i++) {
            val += this.value2D(x * freq, y * freq, salt + i * 97) * amp;
            norm += amp;
            amp *= 0.5;
            freq *= 2.02;
        }
        return val / norm;
    }
}

window.SeededNoise = SeededNoise;
