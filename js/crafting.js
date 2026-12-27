/**
 * Station-aware crafting system driven by data/recipes.json and data/items.json.
 */
class CraftingSystem {
    constructor() {
        this.recipes = [];
    }

    async loadRecipes(url = 'data/recipes.json') {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        this.recipes = await res.json();
    }

    getRecipes(category = 'all', stationFilter = 'all') {
        return this.recipes.filter(r => {
            if (category && category !== 'all' && r.category !== category) return false;
            if (stationFilter && stationFilter !== 'all' && (r.station || 'hand') !== stationFilter) return false;
            return true;
        });
    }

    canCraft(recipe, player, nearbyStations) {
        if (!recipe) return { ok: false, reason: 'missing', missingStation: false };
        const reqSt = recipe.station || 'hand';
        if (reqSt !== 'hand' && nearbyStations && !nearbyStations.has(reqSt)) {
            return { ok: false, reason: `Only at ${this.formatStation(reqSt)}`, missingStation: true, station: reqSt };
        }
        for (const [ing, count] of Object.entries(recipe.ingredients)) {
            if ((player.inventory[ing] || 0) < count) {
                return { ok: false, reason: 'ingredients', missingStation: false };
            }
        }
        return { ok: true, reason: '', missingStation: false };
    }

    formatStation(id) {
        const names = {
            hand: 'Hand',
            workbench: 'Crafting Bench',
            furnace: 'Furnace',
            metal_smelter: 'Metal Smelter',
            anvil: 'Anvil',
            bonfire: 'Bonfire',
            lumber_mill: 'Lumber Mill',
            stone_breaker: 'Stone Breaker',
            spinning_wheel: 'Spinning Wheel',
            loom: 'Loom',
            grill: 'Grill',
            juicer: 'Juicer',
            oven: 'Oven',
            grain_mill: 'Grain Mill',
            gem_cutter: 'Gem Cutter',
            essence: 'Essence Table',
            compost_bin: 'Compost Bin',
            food_processor: 'Food Processor',
            village: 'Village Square'
        };
        return names[id] || id.replace(/_/g, ' ');
    }

    craft(recipeId, player, nearbyStations) {
        const recipe = this.recipes.find(r => r.id === recipeId);
        const check = this.canCraft(recipe, player, nearbyStations);
        if (!check.ok) return { ok: false, reason: check.reason };

        if (!player.consumeItems(recipe.ingredients)) {
            return { ok: false, reason: 'ingredients' };
        }
        player.addItem(recipe.result, recipe.count || 1);
        return { ok: true, recipe };
    }
}

window.craftingSystem = new CraftingSystem();
