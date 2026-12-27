/**
 * Infinite chunk-based 2.5D procedural world generator.
 * Features huge, domain-warped continental biomes, multi-tier terrain elevation
 * (lowland / upland terrace / highland plateau), recessed rivers & lakes,
 * clustered groves, scenic starter village, cottages, dungeon shrines & cliff mines!
 */
const CHUNK_SIZE = 16;

const OBJECT_DEFS = {
    tree_oak: { kind: 'tree', sprite: 'tree_oak', hp: 35, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [3, 5], leaveStump: true, bonus: { item: 'berries', chance: 0.35 } },
    tree_oak_yellow: { kind: 'tree', sprite: 'tree_oak_yellow', hp: 35, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [3, 5], leaveStump: true, bonus: { item: 'carrot_seed', chance: 0.25 } },
    tree_dead_oak: { kind: 'tree', sprite: 'tree_dead_oak', hp: 25, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [2, 4], leaveStump: true },
    tree_snow: { kind: 'tree', sprite: 'tree_snow', hp: 40, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [3, 5], leaveStump: true, bonus: { item: 'crystal', chance: 0.2 } },
    tree_autumn: { kind: 'tree', sprite: 'tree_autumn', hp: 38, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [3, 6], leaveStump: true, bonus: { item: 'mushroom', chance: 0.3 } },
    tree_autumn_gold: { kind: 'tree', sprite: 'tree_autumn_gold', hp: 38, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [3, 6], leaveStump: true },
    tree_pine_dark: { kind: 'tree', sprite: 'tree_pine_dark', hp: 40, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [4, 6], leaveStump: true },
    tree_pine: { kind: 'tree', sprite: 'tree_pine', hp: 40, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [4, 6], leaveStump: true },
    tree_pine_dead: { kind: 'tree', sprite: 'tree_pine_dead', hp: 28, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [2, 4], leaveStump: true },
    tree_pine_green: { kind: 'tree', sprite: 'tree_pine_green', hp: 42, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [4, 6], leaveStump: true },
    tree_tall_green: { kind: 'tree', sprite: 'tree_tall_green', hp: 55, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [5, 8], leaveStump: true, scale: 1.08 },
    tree_tall_autumn: { kind: 'tree', sprite: 'tree_tall_autumn', hp: 55, tool: 'axe', minPower: 0, solid: true, drop: 'wood', dropCount: [5, 8], leaveStump: true, scale: 1.08 },
    stump: { kind: 'stump', sprite: 'tree_stump', hp: 15, tool: 'axe', minPower: 0, solid: false, drop: 'wood', dropCount: [1, 2] },

    rock: { kind: 'rock', sprite: 'rock_stone_lg', overlay: null, hp: 40, tool: 'pickaxe', minPower: 0, requireToolForDrop: true, solid: true, drop: 'stone', dropCount: [2, 4], bonus: { item: 'coal', chance: 0.35 } },
    rock_sm: { kind: 'rock', sprite: 'rock_stone_md', overlay: null, hp: 26, tool: 'pickaxe', minPower: 0, requireToolForDrop: true, solid: true, drop: 'stone', dropCount: [1, 3] },
    coal_node: { kind: 'ore', sprite: 'coal_pile', overlay: null, hp: 42, tool: 'pickaxe', minPower: 0, requireToolForDrop: true, solid: true, drop: 'coal', dropCount: [2, 4], bonus: { item: 'stone', chance: 0.5 } },
    copper_node: { kind: 'ore', sprite: 'rock_dirt_lg', overlay: 'ore_copper_nugget', hp: 58, tool: 'pickaxe', minPower: 1, solid: true, drop: 'copper_ore', dropCount: [2, 4], bonus: { item: 'stone', chance: 0.6 } },
    iron_node: { kind: 'ore', sprite: 'rock_stone_lg', overlay: 'ore_iron_nugget', hp: 85, tool: 'pickaxe', minPower: 2, solid: true, drop: 'iron_ore', dropCount: [2, 4], bonus: { item: 'stone', chance: 0.55 } },
    gold_node: { kind: 'ore', sprite: 'rock_dark_lg', overlay: 'ore_gold_nugget', hp: 120, tool: 'pickaxe', minPower: 3, solid: true, drop: 'gold_ore', dropCount: [2, 3], bonus: { item: 'stone', chance: 0.5 } },
    crystal_node: { kind: 'ore', sprite: 'crystal_spire_lg', overlay: null, hp: 150, tool: 'pickaxe', minPower: 4, solid: true, drop: 'crystal', dropCount: [2, 3], lightRadius: 4.0, lightColor: '#38bdf8' },

    bush: { kind: 'plant', sprite: 'bush_green', hp: 12, tool: 'any', minPower: 0, solid: false, drop: 'fiber', dropCount: [1, 3], bonus: { item: 'berries', chance: 0.68 } },
    bush_autumn: { kind: 'plant', sprite: 'bush_autumn', hp: 12, tool: 'any', minPower: 0, solid: false, drop: 'fiber', dropCount: [1, 3], bonus: { item: 'carrot_seed', chance: 0.4 } },
    loose_stick: { kind: 'pickup', sprite: 'wood_log', hp: 4, tool: 'any', minPower: 0, solid: false, drop: 'wood', dropCount: [1, 2], quickGrab: true },
    loose_stone: { kind: 'pickup', sprite: 'rock_stone_sm', hp: 5, tool: 'any', minPower: 0, solid: false, drop: 'stone', dropCount: [1, 2], quickGrab: true },
    loose_coal: { kind: 'pickup', sprite: 'coal_item', hp: 6, tool: 'any', minPower: 0, solid: false, drop: 'coal', dropCount: [1, 2], quickGrab: true },
    grass_tuft: { kind: 'decor', sprite: 'fern_green', hp: 4, tool: 'any', minPower: 0, solid: false, drop: 'fiber', dropCount: [1, 1], sway: true },
    mushroom: { kind: 'plant', sprite: 'mushroom_brown', hp: 8, tool: 'any', minPower: 0, solid: false, drop: 'mushroom', dropCount: [1, 2] },
    mushroom_red: { kind: 'plant', sprite: 'mushroom_red', hp: 8, tool: 'any', minPower: 0, solid: false, drop: 'mushroom', dropCount: [1, 2] },
    flower_red: { kind: 'decor', sprite: 'flower_red', hp: 4, tool: 'any', minPower: 0, solid: false, drop: 'fiber', dropCount: [1, 1] },
    flower_white: { kind: 'decor', sprite: 'flower_white', hp: 4, tool: 'any', minPower: 0, solid: false, drop: 'fiber', dropCount: [1, 1] },
    flower_blue: { kind: 'decor', sprite: 'flower_blue', hp: 4, tool: 'any', minPower: 0, solid: false, drop: 'fiber', dropCount: [1, 1] },
    flower_yellow: { kind: 'decor', sprite: 'flower_yellow', hp: 4, tool: 'any', minPower: 0, solid: false, drop: 'fiber', dropCount: [1, 1] },
    fence: { kind: 'fence', sprite: 'wood_plank', hp: 25, tool: 'axe', minPower: 0, solid: true, drop: 'wood_plank', dropCount: [1, 1] },

    wood_wall: { kind: 'wall', sprite: 'tile_wall_dirt', front: 'tile_wall_front_dirt', hp: 45, tool: 'axe', minPower: 0, solid: true, drop: 'wood_wall', dropCount: [1, 1] },
    stone_wall: { kind: 'wall', sprite: 'tile_wall_stone', front: 'tile_wall_front_stone', hp: 80, tool: 'pickaxe', minPower: 0, solid: true, drop: 'stone_wall', dropCount: [1, 1] },
    dark_wall: { kind: 'wall', sprite: 'tile_wall_dark', front: 'tile_wall_front_dark', hp: 100, tool: 'pickaxe', minPower: 1, solid: true, drop: 'stone_wall', dropCount: [1, 1] },
    door_closed: { kind: 'door', sprite: 'station_door', hp: 40, tool: 'axe', minPower: 0, solid: true, drop: 'door', dropCount: [1, 1], interact: 'toggle_door' },
    door_open: { kind: 'door', sprite: 'station_door', hp: 40, tool: 'axe', minPower: 0, solid: false, drop: 'door', dropCount: [1, 1], interact: 'toggle_door' },

    torch: { kind: 'light', sprite: 'prop_torch', hp: 10, tool: 'any', minPower: 0, solid: false, drop: 'torch', dropCount: [1, 1], lightRadius: 5.8, lightColor: '#ffad4a', animatedFire: true },
    bonfire: { kind: 'station', sprite: 'station_bonfire', hp: 35, tool: 'any', minPower: 0, solid: true, drop: 'bonfire', dropCount: [1, 1], station: 'bonfire', lightRadius: 8.2, lightColor: '#ff9633', animatedFire: true },
    workbench: { kind: 'station', sprite: 'station_workbench', hp: 35, tool: 'axe', minPower: 0, solid: true, drop: 'workbench', dropCount: [1, 1], station: 'workbench' },
    furnace: { kind: 'station', sprite: 'station_furnace', hp: 50, tool: 'pickaxe', minPower: 0, solid: true, drop: 'furnace', dropCount: [1, 1], station: 'furnace', lightRadius: 5.2, lightColor: '#ff7b29' },
    anvil: { kind: 'station', sprite: 'station_anvil', hp: 65, tool: 'pickaxe', minPower: 0, solid: true, drop: 'anvil', dropCount: [1, 1], station: 'anvil' },
    chest: { kind: 'chest', sprite: 'station_chest', hp: 40, tool: 'axe', minPower: 0, solid: true, drop: 'chest', dropCount: [1, 1], interact: 'chest' },
    bed: { kind: 'bed', sprite: 'station_bed', hp: 40, tool: 'axe', minPower: 0, solid: true, drop: 'bed', dropCount: [1, 1], interact: 'bed' },
    altar: { kind: 'altar', sprite: 'prop_altar', hp: 180, tool: 'pickaxe', minPower: 3, solid: true, drop: 'crystal', dropCount: [2, 3], lightRadius: 4.8, lightColor: '#c084fc' },
    mine_arch_stone: { kind: 'arch', sprite: 'mine_arch_stone', hp: 220, tool: 'pickaxe', minPower: 2, solid: true, drop: 'iron_ore', dropCount: [3, 6], bonus: { item: 'gold_ore', chance: 0.45 }, interact: 'enter_cave' },
    mine_arch_dirt: { kind: 'arch', sprite: 'mine_arch_dirt', hp: 180, tool: 'pickaxe', minPower: 1, solid: true, drop: 'copper_ore', dropCount: [3, 6], bonus: { item: 'coal', chance: 0.6 }, interact: 'enter_cave' },

    gravestone: { kind: 'chest', sprite: 'prop_altar', hp: 60, tool: 'any', minPower: 0, solid: false, drop: 'stone', dropCount: [1, 1], interact: 'grave', lightRadius: 3.4, lightColor: '#f87171' },
    sprinkler: { kind: 'station', sprite: 'potion_mana', hp: 30, tool: 'pickaxe', minPower: 0, solid: true, drop: 'sprinkler', dropCount: [1, 1], lightRadius: 2.2, lightColor: '#38bdf8' },
    rope_ladder: { kind: 'portal', sprite: 'wood_plank', hp: 40, tool: 'axe', minPower: 0, solid: false, drop: 'rope_ladder', dropCount: [1, 1], interact: 'exit_cave', lightRadius: 3.8, lightColor: '#fde047' },
    cliff_ladder: { kind: 'ladder', sprite: 'wood_plank', hp: 25, tool: 'axe', minPower: 0, solid: false, drop: 'wood', dropCount: [2, 3] },
    sign: { kind: 'sign', sprite: 'wood_plank', hp: 15, tool: 'axe', minPower: 0, solid: false, drop: 'sign', dropCount: [1, 1], interact: 'edit_sign' },
    training_dummy: { kind: 'dummy', sprite: 'wood_plank', hp: 60, tool: 'axe', minPower: 0, solid: true, drop: 'training_dummy', dropCount: [1, 1] },
    spike_trap: { kind: 'trap', sprite: 'icon_anvil_sm', hp: 35, tool: 'pickaxe', minPower: 0, solid: false, drop: 'iron_ore', dropCount: [1, 2] },

    trophy_sentinel: { kind: 'trophy', sprite: 'prop_altar', hp: 60, tool: 'any', minPower: 0, solid: false, drop: 'trophy_sentinel', dropCount: [1, 1], lightRadius: 4.0, lightColor: '#4ade80', aura: 'speed' },
    trophy_warlord: { kind: 'trophy', sprite: 'prop_altar', hp: 60, tool: 'any', minPower: 0, solid: false, drop: 'trophy_warlord', dropCount: [1, 1], lightRadius: 4.0, lightColor: '#ef4444', aura: 'melee' },
    trophy_colossus: { kind: 'trophy', sprite: 'prop_altar', hp: 60, tool: 'any', minPower: 0, solid: false, drop: 'trophy_colossus', dropCount: [1, 1], lightRadius: 4.0, lightColor: '#f97316', aura: 'defense' },
    trophy_lich: { kind: 'trophy', sprite: 'prop_altar', hp: 60, tool: 'any', minPower: 0, solid: false, drop: 'trophy_lich', dropCount: [1, 1], lightRadius: 4.0, lightColor: '#38bdf8', aura: 'mana' },
    trophy_wyrm: { kind: 'trophy', sprite: 'prop_altar', hp: 60, tool: 'any', minPower: 0, solid: false, drop: 'trophy_wyrm', dropCount: [1, 1], lightRadius: 4.0, lightColor: '#c084fc', aura: 'hearts' },
    trophy_tempest: { kind: 'trophy', sprite: 'prop_altar', hp: 60, tool: 'any', minPower: 0, solid: false, drop: 'trophy_tempest', dropCount: [1, 1], lightRadius: 4.4, lightColor: '#facc15', aura: 'damage' },

    mythril_node: { kind: 'ore', sprite: 'crystal_spire_lg', overlay: 'ore_iron_nugget', hp: 165, tool: 'pickaxe', minPower: 4, solid: true, drop: 'mythril_ore', dropCount: [2, 4], lightRadius: 3.4, lightColor: '#2dd4bf' },
    inferno_node: { kind: 'ore', sprite: 'rock_dark_lg', overlay: 'ore_copper_nugget', hp: 140, tool: 'pickaxe', minPower: 3, solid: true, drop: 'inferno_ore', dropCount: [2, 4], lightRadius: 3.6, lightColor: '#f97316' },
    corrupt_node: { kind: 'ore', sprite: 'crystal_spire_md', overlay: null, hp: 130, tool: 'pickaxe', minPower: 3, solid: true, drop: 'corrupt_shard', dropCount: [2, 3], lightRadius: 3.2, lightColor: '#a855f7' },

    redstone_dust: { kind: 'redstone', sprite: 'ore_copper_nugget', hp: 5, tool: 'any', minPower: 0, solid: false, drop: 'redstone_dust', dropCount: [1, 1] },
    redstone_lever_off: { kind: 'redstone', sprite: 'prop_torch', hp: 12, tool: 'any', minPower: 0, solid: false, drop: 'redstone_lever', dropCount: [1, 1], interact: 'toggle_lever' },
    redstone_lever_on: { kind: 'redstone', sprite: 'prop_torch', hp: 12, tool: 'any', minPower: 0, solid: false, drop: 'redstone_lever', dropCount: [1, 1], interact: 'toggle_lever', lightRadius: 2.2, lightColor: '#ef4444' },
    redstone_lamp_off: { kind: 'redstone', sprite: 'station_bonfire', hp: 25, tool: 'any', minPower: 0, solid: true, drop: 'redstone_lamp', dropCount: [1, 1] },
    redstone_lamp_on: { kind: 'redstone', sprite: 'station_bonfire', hp: 25, tool: 'any', minPower: 0, solid: true, drop: 'redstone_lamp', dropCount: [1, 1], lightRadius: 9.0, lightColor: '#fde047' },
    redstone_piston_off: { kind: 'redstone', sprite: 'icon_anvil_sm', hp: 30, tool: 'pickaxe', minPower: 0, solid: true, drop: 'redstone_piston', dropCount: [1, 1] },
    redstone_piston_on: { kind: 'redstone', sprite: 'icon_anvil_sm', hp: 30, tool: 'pickaxe', minPower: 0, solid: true, drop: 'redstone_piston', dropCount: [1, 1] },

    wood_table: { kind: 'station', sprite: 'station_workbench', hp: 25, tool: 'axe', minPower: 0, solid: true, drop: 'wood_table', dropCount: [1, 1] },
    enchanting_table: { kind: 'station', sprite: 'prop_altar', hp: 80, tool: 'pickaxe', minPower: 1, solid: true, drop: 'enchanting_table', dropCount: [1, 1], interact: 'enchant', station: 'enchant', lightRadius: 4.5, lightColor: '#38bdf8' },
    nether_portal: { kind: 'portal', sprite: 'prop_altar', hp: 160, tool: 'pickaxe', minPower: 2, solid: false, drop: 'nether_portal', dropCount: [1, 1], interact: 'portal_nether', lightRadius: 6.5, lightColor: '#f97316' },
    end_portal: { kind: 'portal', sprite: 'prop_altar', hp: 180, tool: 'pickaxe', minPower: 3, solid: false, drop: 'end_portal', dropCount: [1, 1], interact: 'portal_end', lightRadius: 6.8, lightColor: '#c084fc' },

    village_square: { kind: 'station', sprite: 'prop_altar', hp: 90, tool: 'pickaxe', minPower: 0, solid: true, drop: 'village_square', dropCount: [1, 1], interact: 'village', station: 'village', lightRadius: 5.5, lightColor: '#facc15' },
    lumber_mill: { kind: 'station', sprite: 'station_workbench', hp: 50, tool: 'axe', minPower: 0, solid: true, drop: 'lumber_mill', dropCount: [1, 1], station: 'lumber_mill' },
    stone_breaker: { kind: 'station', sprite: 'station_anvil', hp: 65, tool: 'pickaxe', minPower: 0, solid: true, drop: 'stone_breaker', dropCount: [1, 1], station: 'stone_breaker' },
    gem_cutter: { kind: 'station', sprite: 'station_workbench', hp: 55, tool: 'pickaxe', minPower: 0, solid: true, drop: 'gem_cutter', dropCount: [1, 1], station: 'gem_cutter', lightRadius: 3.4, lightColor: '#38bdf8' },
    loom: { kind: 'station', sprite: 'station_workbench', hp: 45, tool: 'axe', minPower: 0, solid: true, drop: 'loom', dropCount: [1, 1], station: 'loom' },
    spinning_wheel: { kind: 'station', sprite: 'station_workbench', hp: 45, tool: 'axe', minPower: 0, solid: true, drop: 'spinning_wheel', dropCount: [1, 1], station: 'spinning_wheel' },
    grill: { kind: 'station', sprite: 'station_bonfire', hp: 40, tool: 'pickaxe', minPower: 0, solid: true, drop: 'grill', dropCount: [1, 1], station: 'grill', lightRadius: 5.5, lightColor: '#fb923c', animatedFire: true },
    grain_mill: { kind: 'station', sprite: 'station_workbench', hp: 50, tool: 'axe', minPower: 0, solid: true, drop: 'grain_mill', dropCount: [1, 1], station: 'grain_mill' },
    juicer: { kind: 'station', sprite: 'potion_mana', hp: 40, tool: 'axe', minPower: 0, solid: true, drop: 'juicer', dropCount: [1, 1], station: 'juicer' },
    metal_smelter: { kind: 'station', sprite: 'station_furnace_brick', hp: 75, tool: 'pickaxe', minPower: 1, solid: true, drop: 'metal_smelter', dropCount: [1, 1], station: 'metal_smelter', lightRadius: 6.4, lightColor: '#ef4444' },
    oven: { kind: 'station', sprite: 'station_furnace', hp: 65, tool: 'pickaxe', minPower: 1, solid: true, drop: 'oven', dropCount: [1, 1], station: 'oven', lightRadius: 5.8, lightColor: '#f59e0b' },
    essence_table: { kind: 'station', sprite: 'prop_altar', hp: 85, tool: 'pickaxe', minPower: 2, solid: true, drop: 'essence_table', dropCount: [1, 1], interact: 'enchant', station: 'essence', lightRadius: 5.2, lightColor: '#c084fc' },
    compost_bin: { kind: 'station', sprite: 'crate_empty', hp: 35, tool: 'axe', minPower: 0, solid: true, drop: 'compost_bin', dropCount: [1, 1], station: 'compost_bin' },
    food_processor: { kind: 'station', sprite: 'station_workbench', hp: 45, tool: 'axe', minPower: 0, solid: true, drop: 'food_processor', dropCount: [1, 1], station: 'food_processor' },

    marble_node: { kind: 'ore', sprite: 'rock_stone_lg', overlay: null, hp: 65, tool: 'pickaxe', minPower: 1, solid: true, drop: 'marble', dropCount: [2, 4] },
    obsidian_node: { kind: 'ore', sprite: 'rock_dark_lg', overlay: null, hp: 130, tool: 'pickaxe', minPower: 3, solid: true, drop: 'obsidian', dropCount: [2, 4] },
    brightcore_node: { kind: 'ore', sprite: 'rock_dirt_lg', overlay: 'ore_gold_nugget', hp: 90, tool: 'pickaxe', minPower: 2, solid: true, drop: 'brightcore', dropCount: [2, 3], lightRadius: 3.6, lightColor: '#fef08a' },
    amber_node: { kind: 'ore', sprite: 'crystal_spire_sm', overlay: null, hp: 105, tool: 'pickaxe', minPower: 2, solid: true, drop: 'rough_amber', dropCount: [2, 3], lightRadius: 3.0, lightColor: '#fbbf24' },
    sapphire_node: { kind: 'ore', sprite: 'crystal_spire_md', overlay: null, hp: 135, tool: 'pickaxe', minPower: 3, solid: true, drop: 'rough_sapphire', dropCount: [2, 3], lightRadius: 3.4, lightColor: '#3b82f6' },
    ruby_node: { kind: 'ore', sprite: 'crystal_spire_lg', overlay: null, hp: 150, tool: 'pickaxe', minPower: 4, solid: true, drop: 'rough_ruby', dropCount: [2, 3], lightRadius: 3.4, lightColor: '#f43f5e' },

    crop_carrot: { kind: 'crop', sprite: 'crop_carrot_1', hp: 6, tool: 'any', minPower: 0, solid: false, drop: 'carrot_seed', dropCount: [1, 1], isCrop: true }
};

class World {
    constructor(seed = 1337, biomesData = {}) {
        this.noise = new window.SeededNoise(seed);
        this.seed = seed;
        this.biomes = biomesData;
        this.chunks = new Map();
        this.deltas = new Map();
        this.chests = new Map();
        this.spawnedCampChunks = new Set();
        this.activeCrops = new Map();
        this.tickCounter = 0;
        this.maxCachedChunks = 121; // 11x11 chunks cached for wide vistas
        this.onSpawnNPC = null;
        this.dimension = 'overworld'; // 'overworld' | 'nether' | 'end'
        this.hardmode = false;
        this.dimensionStore = {};
    }

    switchDimension(targetDim) {
        if (targetDim === this.dimension) return;
        // Save current dimension state
        this.dimensionStore[this.dimension] = this.exportState();
        this.dimension = targetDim;
        this.chunks.clear();
        this._lastChunk = null;
        const saved = this.dimensionStore[targetDim];
        if (saved) {
            this.importState(saved);
        } else {
            this.deltas.clear();
            this.chests.clear();
            this.activeCrops.clear();
            this.spawnedCampChunks.clear();
            if (targetDim === 'cave') {
                this.setTile(0, 0, {
                    ground: 'tile_dungeon_0',
                    groundType: 'stone_brick',
                    obj: 'rope_ladder'
                });
                this.setTile(2, 0, { ground: 'tile_dungeon_1', groundType: 'stone_brick', obj: 'torch' });
                this.setTile(-2, 0, { ground: 'tile_dungeon_1', groundType: 'stone_brick', obj: 'torch' });
            } else if (targetDim === 'nether' || targetDim === 'end') {
                // Guarantee a return portal at (0,0) in Nether / End!
                this.setTile(0, 0, {
                    ground: targetDim === 'nether' ? 'tile_brick_2' : 'tile_dungeon_0',
                    groundType: 'structure',
                    obj: targetDim === 'nether' ? 'nether_portal' : 'end_portal'
                });
            }
        }
    }

    setSeed(seed) {
        this.seed = seed;
        this.noise.setSeed(seed);
        this.chunks.clear();
        this.deltas.clear();
        this.chests.clear();
        this.activeCrops.clear();
        this.spawnedCampChunks.clear();
    }

    /**
     * Domain-warped continental biome lookup.
     * Minecraft-style large distinct biomes with sharp borders and organic coastlines.
     */
    getBiomeAt(tx, ty) {
        if (this.dimension === 'nether') return 'nether';
        if (this.dimension === 'end') return 'end';

        // Organic domain warp to bend biome borders naturally
        const wx = tx + (this.noise.fbm(tx * 0.0055, ty * 0.0055, 2, 41) - 0.5) * 90;
        const wy = ty + (this.noise.fbm(tx * 0.0055, ty * 0.0055, 2, 79) - 0.5) * 90;

        const distOrigin = Math.hypot(tx, ty);
        // Always spawn in the safest Tier 1 biome (Emerald Meadow)
        if (distOrigin < 36) return 'meadow';

        const temp = this.noise.fbm(wx * 0.002, wy * 0.002, 3, 101);
        const moist = this.noise.fbm(wx * 0.002, wy * 0.002, 3, 211);
        const ridge = this.noise.fbm(wx * 0.004, wy * 0.004, 3, 307);

        // Calculate continent-spanning distance
        const warpDist = Math.hypot(wx, wy);

        // Minecraft-style large biomes with sharp borders
        // Volcanic Caldera: extreme heat & high ridge peaks far from spawn
        if (temp > 0.72 && ridge > 0.72 && warpDist > 135) return 'volcanic';

        // Highlands: peak ridges at continent edges
        if (ridge > 0.80 && warpDist > 100) return 'highlands';

        // Mountains: towering rocky mountain ranges with stepped cliffs & caves
        if (ridge > 0.68 && warpDist > 75) return 'mountains';

        // Snow: cold far-north/isolated highland regions
        if (temp < 0.35 && warpDist > 95) return 'snow';

        // Desert: hot dry regions typically in southern continents
        if (temp > 0.70 && moist < 0.40 && warpDist > 110) return 'desert';

        // Lost Isles: tropical warm/moist island regions
        if (temp > 0.60 && moist > 0.70 && warpDist > 80) return 'lost_isles';

        // Jungle: dense tropical forests in warm moist areas
        if (temp > 0.65 && moist > 0.65) return 'jungle';

        // Murky Bog (Swamp): high moisture temperate wetlands
        if (moist > 0.68 && temp > 0.44 && temp <= 0.62 && warpDist > 85) return 'swamp';

        // Sakura Grove: serene blossom pockets
        if (temp > 0.50 && temp <= 0.62 && moist > 0.52 && moist <= 0.65 && warpDist > 75 && this.noise.fbm(wx * 0.003, wy * 0.003, 2, 4401) > 0.62) return 'sakura';

        // Mushroom: rare high-moisture fungal islands (coherent fbm region so it never speckles/leaks)
        const fungal = this.noise.fbm(wx * 0.003, wy * 0.003, 3, 1337);
        if (moist > 0.72 && fungal > 0.60 && warpDist > 120) return 'mushroom';

        // Corruption: rare dangerous hardmode biome
        if (this.hardmode && warpDist > 130 && ridge > 0.75 && temp < 0.50 && moist < 0.50) return 'corruption';

        // Forest: temperate woodlands
        if (moist > 0.55 && temp > 0.45 && warpDist > 65) return 'forest';

        // Meadow: default temperate grasslands (fills gaps between biomes)
        if (temp > 0.38 && temp < 0.65 && moist > 0.35 && moist < 0.65) return 'meadow';

        // Fallback: meadow for any remaining areas
        return 'meadow';
    }

    /**
     * Smooth continental elevation field used for 2.5D cliff terraces & recessed lakes.
     * Returns raw 0..1 height and discrete tier (0=water, 1=lowland, 2=terrace, 3=mesa).
     */
    getElevationRaw(tx, ty) {
        const distOrigin = Math.hypot(tx, ty);
        const base = this.noise.fbm(tx * 0.011, ty * 0.011, 4, 17);
        const detail = this.noise.fbm(tx * 0.032, ty * 0.032, 2, 53) * 0.14;
        // Blend sanctuary cleanly into surrounding terrain
        const raw = base * 0.88 + detail;
        if (distOrigin < 14) return 0.50;
        const t = Math.min(1, (distOrigin - 14) / 14);
        return 0.50 * (1 - t) + raw * t;
    }

    getElevationTier(tx, ty) {
        const distOrigin = Math.hypot(tx, ty);
        if (distOrigin < 11) return 1;
        const e = this.getElevationRaw(tx, ty);
        // Winding rivers carved cleanly into terrain
        const riverWarp = (this.noise.fbm(tx * 0.012, ty * 0.012, 2, 601) - 0.5) * 18;
        const river = Math.abs(this.noise.fbm((tx + riverWarp) * 0.0095, (ty + riverWarp) * 0.0095, 3, 887) - 0.5);
        if (e < 0.30 || (distOrigin > 18 && river < 0.015)) return 0;
        if (e < 0.57) return 1;
        if (e < 0.71) return 2;
        if (e < 0.81) return 3;
        return 4; // High alpine mountain summit!
    }

    _generateTile(tx, ty) {
        const key = `${tx},${ty}`;
        const distOrigin = Math.hypot(tx, ty);
        const r = this.noise.hash2(tx, ty, 509);
        const r2 = this.noise.hash2(tx, ty, 733);
        const v = Math.floor(this.noise.hash2(tx, ty, 991) * 3);

        // Dedicated subterranean Cave Interior dimension (winding tunnels, 2.5D ledges, glowing pools, crystal grottoes & dungeon vaults!)
        if (this.dimension === 'cave') {
            const warpX = tx + (this.noise.fbm(tx * 0.04, ty * 0.04, 2, 173) - 0.5) * 10;
            const warpY = ty + (this.noise.fbm(tx * 0.04, ty * 0.04, 2, 277) - 0.5) * 10;
            const tunnel = Math.abs(this.noise.fbm(warpX * 0.052, warpY * 0.052, 3, 419) - 0.5);
            const chamber = this.noise.fbm(tx * 0.032, ty * 0.032, 3, 811);
            const oreVein = this.noise.fbm(tx * 0.11, ty * 0.11, 2, 953);
            let ground = v === 0 ? 'tile_dungeon_0' : (v === 1 ? 'tile_dungeon_1' : 'tile_stone_2');
            let groundType = 'stone_brick';
            let elev = 1;
            let obj = null;

            // #7 Deterministic Dungeon Rooms with Spike Traps & Rare Loot Chests every 48x48 sector!
            const cellX = ((tx % 48) + 48) % 48;
            const cellY = ((ty % 48) + 48) % 48;
            const inRoomSector = Math.abs(tx) > 14 || Math.abs(ty) > 14;
            if (inRoomSector && cellX >= 18 && cellX <= 26 && cellY >= 18 && cellY <= 26) {
                ground = 'tile_brick_2';
                const isBorder = cellX === 18 || cellX === 26 || cellY === 18 || cellY === 26;
                const isDoor = (cellX === 22 && cellY === 26) || (cellX === 22 && cellY === 18);
                if (isBorder && !isDoor) {
                    obj = 'stone_wall';
                } else if (cellX === 22 && cellY === 22) {
                    obj = 'chest';
                } else if ((cellX === 20 || cellX === 24) && (cellY === 20 || cellY === 24)) {
                    obj = 'torch';
                } else if ((cellX === 21 || cellX === 23) && cellY === 24) {
                    obj = 'spike_trap';
                }
            } else if (distOrigin > 5.0 && tunnel > 0.14 && chamber < 0.64) {
                // 2.5D raised cavern rock walls framing winding tunnels & open grottoes
                elev = 2;
                ground = 'tile_stone_0';
                groundType = 'stone_mountain';
                obj = chamber < 0.42 ? 'dark_wall' : 'stone_wall';
            } else if (distOrigin > 7.0 && chamber > 0.72 && tunnel < 0.11) {
                // Subterranean underground lakes inside large crystal grottoes
                elev = 0;
                ground = `tile_water_${v}`;
                groundType = 'water';
            } else if (distOrigin > 4.0) {
                if (oreVein > 0.63 && r < 0.22) {
                    const ores = distOrigin > 28
                        ? ['iron_node', 'gold_node', 'crystal_node', 'sapphire_node', 'obsidian_node', 'amber_node', 'ruby_node']
                        : ['coal_node', 'copper_node', 'iron_node', 'crystal_node'];
                    obj = ores[Math.floor(r2 * ores.length)];
                } else if (r < 0.025) {
                    obj = r2 < 0.5 ? 'mushroom' : 'mushroom_red';
                } else if (r < 0.042) {
                    obj = 'rock';
                } else if (r < 0.0435) {
                    obj = 'chest';
                } else if (r < 0.055) {
                    obj = 'loose_coal';
                }
            }
            const deltaC = this.deltas.get(key);
            if (deltaC) {
                if (deltaC.ground !== undefined) ground = deltaC.ground;
                if (deltaC.groundType !== undefined) groundType = deltaC.groundType;
                if (deltaC.elev !== undefined) elev = deltaC.elev;
                if (deltaC.obj !== undefined) obj = deltaC.obj;
            }
            return { tx, ty, ground, groundType, biome: 'mushroom', elev, obj };
        }

        const biomeId = this.getBiomeAt(tx, ty);
        const biome = this.biomes[biomeId] || this.biomes.meadow;

        const rawElev = this.getElevationRaw(tx, ty);
        let elev = this.getElevationTier(tx, ty);
        if (biomeId === 'mountains' && elev > 0) {
            // Sweeping organic mountain ranges + sharp ridged peaks (elev 1..5)
            const massif = this.noise.fbm(tx * 0.018, ty * 0.018, 4, 991);
            const ridgePeak = 1 - Math.abs(this.noise.fbm(tx * 0.032, ty * 0.032, 3, 733) * 2 - 1);
            const mtnH = massif * 0.60 + ridgePeak * 0.40;
            if (mtnH > 0.76) elev = 5;
            else if (mtnH > 0.66) elev = 4;
            else if (mtnH > 0.56) elev = 3;
            else if (mtnH > 0.46) elev = 2;
            else elev = 1;
        }

        let ground = biome ? biome.groundSprites[v % biome.groundSprites.length] : 'tile_grass_0';
        let groundType = biomeId;
        let obj = null;

        // Wild untamed spawn meadow — start with NOTHING, forage sticks, stones, berries & punch trees!
        if (distOrigin < 10.5) {
            ground = v === 0 ? 'tile_grass_0' : (v === 1 ? 'tile_grass_1' : 'tile_grass_2');
            groundType = 'meadow';
            if (distOrigin > 2.2) {
                if (r < 0.07) obj = 'loose_stick';
                else if (r < 0.13) obj = 'loose_stone';
                else if (r < 0.17) obj = 'bush';
                else if (r < 0.21) obj = 'loose_coal';
                else if (r < 0.28) obj = r2 < 0.55 ? 'grass_tuft' : (r2 < 0.8 ? 'flower_yellow' : 'flower_white');
                else if (distOrigin > 5.8 && r < 0.25) obj = r2 < 0.5 ? 'tree_oak' : 'rock_sm';
            }
            const delta0 = this.deltas.get(key);
            if (delta0) {
                if (delta0.ground !== undefined) ground = delta0.ground;
                if (delta0.groundType !== undefined) groundType = delta0.groundType;
                if (delta0.obj !== undefined) obj = delta0.obj;
            }
            return { tx, ty, ground, groundType, biome: 'meadow', elev: 1, obj };
        }

        // Recessed lakes & meandering rivers
        if (elev === 0) {
            const riverWarp = (this.noise.fbm(tx * 0.012, ty * 0.012, 2, 601) - 0.5) * 18;
            const river = Math.abs(this.noise.fbm((tx + riverWarp) * 0.0095, (ty + riverWarp) * 0.0095, 3, 887) - 0.5);
            const deep = rawElev < 0.23 || river < 0.007;
            ground = deep ? `tile_deep_water_${v}` : `tile_water_${v}`;
            groundType = deep ? 'deep_water' : 'water';
            return { tx, ty, ground, groundType, biome: biomeId, elev: 0, obj: null };
        }

        // Natural sandy beaches next to low water
        const riverWarp = (this.noise.fbm(tx * 0.012, ty * 0.012, 2, 601) - 0.5) * 18;
        const river = Math.abs(this.noise.fbm((tx + riverWarp) * 0.0095, (ty + riverWarp) * 0.0095, 3, 887) - 0.5);
        if (rawElev < 0.345 || river < 0.024) {
            ground = `tile_sand_${v}`;
            groundType = 'sand';
        }

        // High alpine summits (elev >= 5 in mountains, >= 4 elsewhere) get snowy caps
        if ((biomeId === 'mountains' ? elev >= 5 : elev >= 4) && biomeId !== 'desert') {
            ground = `tile_snow_${v}`;
            groundType = 'snow';
        }
        // Mountain slopes & valleys: lush green terraces, warm dirt clearings, and rocky stone outcrops
        if (biomeId === 'mountains' && groundType !== 'sand' && elev < 5) {
            const pathNoise = this.noise.fbm(tx * 0.042, ty * 0.042, 3, 11111);
            const rockNoise = this.noise.fbm(tx * 0.055, ty * 0.055, 2, 22223);
            if (rockNoise > 0.64) {
                ground = `tile_stone_${v}`;
                groundType = 'stone_mountain';
            } else if (pathNoise > 0.56) {
                ground = `tile_dirt_${v}`;
                groundType = 'dirt';
            } else {
                ground = `tile_grass_${v}`;
                groundType = 'meadow';
            }
        }
        // Mountain peaks & alpine ridges: brown layered-earth terraces, lush grass pockets, cave pits & snowy summits!
        if (elev === 3 && biomeId !== 'desert' && biomeId !== 'mountains') {
            if (biomeId === 'snow') {
                ground = `tile_snow_${v}`;
                groundType = 'snow';
            } else if (biomeId === 'mountains') {
                ground = `tile_stone_${v}`;
                groundType = 'stone_mountain';
            } else if (this.noise.hash2(tx, ty, 4517) < 0.055) {
                // Dark cave pit cratered into the ridge
                ground = 'tile_dungeon_0';
                groundType = 'cave_pit';
            } else {
                // Organic grass pockets nestling into the brown earth layers
                const pocket = this.noise.fbm(tx * 0.035, ty * 0.035, 3, 11111);
                if (pocket > 0.50) {
                    ground = `tile_grass_${v}`;
                    groundType = biomeId;
                } else {
                    ground = `tile_dirt_${v}`;
                    groundType = 'stone_mountain';
                }
            }
        }

        // Natural organic groves & clearings via density noise!
        const grove = this.noise.fbm(tx * 0.055, ty * 0.055, 2, 353);
        const oreVein = this.noise.fbm(tx * 0.08, ty * 0.08, 2, 709);

        if (groundType !== 'sand' && groundType !== 'cave_pit' && biome) {
            const lush = biomeId === 'highlands' ? 1.25 : 1; // Clean terraces without clutter
            const treeChance = (biome.treeChance || 0.05) * lush * (0.20 + grove * 1.0);
            const rockChance = (biome.rockChance || 0.03) * (0.65 + oreVein * 0.8);
            const bushChance = (biome.bushChance || 0.03) * lush;
            const flowerChance = ((biome.flowerChance || 0.04) * (grove < 0.48 ? 1.15 : 0.55)) * lush;

            if (r < treeChance) {
                const trees = elev >= 4 && biomeId !== 'desert' && biomeId !== 'highlands' ? ['tree_pine_dark', 'tree_pine_dead', 'tree_snow'] : (biome.trees || ['tree_oak']);
                obj = trees[Math.floor(r2 * trees.length)];
            } else if (r < treeChance + rockChance) {
                const oreRoll = this.noise.hash2(tx, ty, 1217);
                if (this.hardmode && biome.tier >= 3 && oreRoll < 0.22) {
                    obj = 'mythril_node';
                } else if (elev === 3 && biomeId !== 'meadow' && oreRoll < 0.34) {
                    // Mountains hold extra rocky boulders, marble, iron, and obsidian ridges!
                    const mtnOres = ['rock', 'marble_node', 'iron_node', 'obsidian_node', 'gold_node'];
                    obj = mtnOres[Math.floor(r2 * mtnOres.length)];
                } else if (biome.ores && biome.ores.length > 0) {
                    // Strictly spawn biome-appropriate ore tier (stronger ores only in harder biomes!)
                    obj = biome.ores[Math.floor(oreRoll * biome.ores.length)];
                } else {
                    obj = 'rock_sm';
                }
            } else if (r < treeChance + rockChance + bushChance) {
                obj = biomeId === 'autumn' ? 'bush_autumn' : 'bush';
            } else if (r < treeChance + rockChance + bushChance + flowerChance) {
                const picks = biomeId === 'forest'
                    ? ['grass_tuft', 'mushroom', 'mushroom_red', 'flower_blue', 'flower_white', 'loose_stick']
                    : biomeId === 'highlands'
                        ? ['grass_tuft', 'flower_blue', 'flower_yellow', 'flower_red', 'mushroom', 'mushroom_red', 'bush', 'loose_stone']
                        : ['grass_tuft', 'flower_red', 'flower_white', 'flower_blue', 'flower_yellow', 'mushroom', 'loose_stick', 'loose_stone'];
                obj = picks[Math.floor(r2 * picks.length)];
            }
        } else if (groundType === 'sand' && r < 0.04) {
            obj = r2 < 0.45 ? 'loose_stone' : (r2 < 0.78 ? 'rock_sm' : 'coal_node');
        }

        const delta = this.deltas.get(key);
        if (delta) {
            if (delta.ground !== undefined) ground = delta.ground;
            if (delta.groundType !== undefined) groundType = delta.groundType;
            if (delta.elev !== undefined) elev = delta.elev;
            if (delta.obj !== undefined) obj = delta.obj;
        }

        return { tx, ty, ground, groundType, biome: biomeId, elev, obj };
    }

    _generateChunkStructures(cx, cy) {
        const chunkKey = `${cx},${cy}`;
        if (this.spawnedCampChunks.has(chunkKey)) return;
        this.spawnedCampChunks.add(chunkKey);

        const baseTX = cx * CHUNK_SIZE;
        const baseTY = cy * CHUNK_SIZE;
        const ox = cx * CHUNK_SIZE + 4;
        const oy = cy * CHUNK_SIZE + 4;
        const roll = this.noise.hash2(cx, cy, 4099);

        // Special Biome-Specific Scenic Formations (Alpine Snow Pass & Mountain Quarry Grotto)
        if (Math.hypot(baseTX, baseTY) > 30 && this.dimension === 'overworld' && roll > 0.72) {
            const sampleBiome = this.getBiomeAt(baseTX + 8, baseTY + 8);

            // 1. Alpine Snow Pass (Snow Biome / Frostpeak Tundra) — open valley corridor, sparse pines on slopes (NO tree rings!)
            if (sampleBiome === 'snow') {
                const corridorVertical = this.noise.hash2(cx, cy, 7777) > 0.5; // N-S or E-W valley
                for (let ly = 0; ly < 16; ly++) {
                    for (let lx = 0; lx < 16; lx++) {
                        const tx = baseTX + lx;
                        const ty = baseTY + ly;
                        const inCorridor = corridorVertical ? (lx >= 4 && lx <= 11) : (ly >= 4 && ly <= 11);
                        if (inCorridor) {
                            // Wide open valley floor
                            this.setTile(tx, ty, { ground: 'tile_snow_1', groundType: 'snow', obj: null });
                            if (this.noise.hash2(tx, ty, 7111) > 0.9) {
                                const decs = ['rock_sm', 'flower_blue', 'crystal_node', 'loose_stone'];
                                this.setTile(tx, ty, { obj: decs[Math.floor(this.noise.hash2(tx, ty, 7222) * decs.length)] });
                            }
                        } else {
                            // Mountain slopes: very sparse pines + rocks (never dense circles)
                            if (this.noise.hash2(tx, ty, 7333) > 0.94) {
                                this.setTile(tx, ty, { ground: 'tile_snow_0', groundType: 'snow', obj: 'tree_snow' });
                            } else if (this.noise.hash2(tx, ty, 7444) > 0.92) {
                                this.setTile(tx, ty, { ground: 'tile_snow_0', groundType: 'snow', obj: 'rock_sm' });
                            }
                        }
                    }
                }
                // Crystal markers at the two corridor mouths
                const mouthA = corridorVertical ? [baseTX + 7, baseTY + 1] : [baseTX + 1, baseTY + 7];
                const mouthB = corridorVertical ? [baseTX + 8, baseTY + 14] : [baseTX + 14, baseTY + 8];
                this.setTile(mouthA[0], mouthA[1], { obj: 'crystal_node' });
                this.setTile(mouthB[0], mouthB[1], { obj: 'crystal_node' });
                return;
            }

            // 2. Mountain Cave Quarry Grotto (Stone Highlands)
            if (sampleBiome === 'highlands') {
                for (let ly = 0; ly < 16; ly++) {
                    for (let lx = 0; lx < 16; lx++) {
                        const tx = baseTX + lx;
                        const ty = baseTY + ly;
                        const distC = Math.hypot(lx - 8, ly - 8);
                        if (distC <= 5.5) {
                            this.setTile(tx, ty, { ground: 'tile_stone_0', groundType: 'stone_mountain', obj: null });
                            if (distC > 3.5 && this.noise.hash2(tx, ty, 8111) > 0.5) {
                                this.setTile(tx, ty, { obj: 'rock' });
                            }
                        }
                    }
                }
                // Single recessed quarry cave entrance backed by stone wall
                for (let dx = -1; dx <= 1; dx++) {
                    this.setTile(baseTX + 8 + dx, baseTY + 5, { ground: 'tile_stone_1', groundType: 'structure', obj: dx === 0 ? 'mine_arch_stone' : 'stone_wall' });
                }
                this.setTile(baseTX + 7, baseTY + 6, { obj: 'torch' });
                this.setTile(baseTX + 9, baseTY + 6, { obj: 'torch' });
                this.setTile(baseTX + 6, baseTY + 8, { obj: 'crystal_node' });
                this.setTile(baseTX + 10, baseTY + 8, { obj: 'chest' });
                this.chests.set(`${baseTX + 10},${baseTY + 8}`, {
                    coin: 75,
                    gold_ore: 4,
                    rough_ruby: 2,
                    health_potion: 2
                });
                return;
            }
        }

        // Natural Mountain Cliff Ladders, Cliffside Caves & Summit Treasures (organic, never stamped grids!)
        if (Math.hypot(baseTX, baseTY) > 20 && this.dimension === 'overworld') {
            const hx = baseTX + 8;
            const hy = baseTY + 8;
            const hBiome = this.getBiomeAt(hx, hy);
            if (hBiome === 'mountains') {
                let laddersPlaced = 0;
                let cavePlaced = false;
                let summitPlaced = false;
                for (let ly = 1; ly < 15; ly++) {
                    for (let lx = 1; lx < 15; lx++) {
                        const tx = baseTX + lx;
                        const ty = baseTY + ly;
                        const t = this.getTile(tx, ty);
                        const s = this.getTile(tx, ty + 1);
                        if (!t || !s) continue;
                        if (t.elev >= 2 && s.elev > 0 && t.elev - s.elev === 1 && !t.obj && !s.obj) {
                            const h = this.noise.hash2(tx, ty, 6131);
                            if (laddersPlaced < 2 && h > 0.88) {
                                this.setTile(tx, ty, { obj: 'cliff_ladder', ground: 'tile_stone_0', groundType: 'stone_road' });
                                laddersPlaced++;
                            } else if (!cavePlaced && t.elev >= 3 && h < 0.025 && this.noise.hash2(cx, cy, 4421) > 0.65) {
                                this.setTile(tx, ty, { obj: 'mine_arch_stone' });
                                this.setTile(tx, ty + 1, { obj: 'torch', ground: 'tile_stone_0', groundType: 'stone_road' });
                                cavePlaced = true;
                            }
                        } else if (!summitPlaced && t.elev >= 4 && !t.obj && this.noise.hash2(tx, ty, 6199) > 0.94) {
                            this.setTile(tx, ty, { obj: 'chest' });
                            this.chests.set(`${tx},${ty}`, { coin: 55, iron_ore: 5, gold_ore: 3, crystal: 2, health_potion: 1 });
                            summitPlaced = true;
                        }
                    }
                }
                return;
            }
            const hillRoll = this.noise.hash2(cx, cy, 5581);
            if (hillRoll > 0.78) {
                const isMtn = ['highlands', 'snow', 'desert', 'lost_isles'].includes(hBiome);
                const R = isMtn ? 6 : 5;
                for (let dy = -R; dy <= R; dy++) {
                    for (let dx = -R; dx <= R; dx++) {
                        // Organic warped radial distance so hills look natural, never square
                        const wDist = Math.hypot(dx * 0.92, dy * 1.08) + (this.noise.hash2(hx + dx, hy + dy, 661) - 0.5) * 0.9;
                        if (wDist > R) continue;
                        const tx = hx + dx;
                        const ty = hy + dy;
                        let targetElev = 2;
                        let ground = isMtn ? 'tile_stone_0' : 'tile_grass_0';
                        let gt = isMtn ? 'stone_mountain' : hBiome;
                        if (wDist <= R * 0.72) {
                            targetElev = 3;
                            if (isMtn) { ground = 'tile_stone_1'; gt = 'stone_mountain'; }
                        }
                        if (isMtn && wDist <= R * 0.42) {
                            targetElev = 4;
                            ground = hBiome === 'desert' ? 'tile_sand_1' : 'tile_snow_0';
                            gt = hBiome === 'desert' ? 'sand' : 'snow';
                        }
                        if (hBiome === 'mountains' && wDist <= R * 0.20) {
                            targetElev = 5;
                            ground = 'tile_snow_1';
                            gt = 'snow';
                        }
                        const cur = this.getTile(tx, ty);
                        if (cur && cur.elev > 0 && targetElev > cur.elev) {
                            this.setTile(tx, ty, { elev: targetElev, ground, groundType: gt, obj: null });
                        }
                    }
                }
                // Summit lookout: stone path up south face, switchback slope, cliff ladders, bonfire/chest, ores & cliffside cave!
                for (let sy = 1; sy <= R; sy++) {
                    this.setTile(hx, hy + sy, { ground: 'tile_stone_0', groundType: 'stone_road', obj: null });
                }
                for (let lx = -3; lx <= 0; lx++) {
                    this.setTile(hx + lx, hy + 2, { ground: 'tile_stone_1', groundType: 'stone_road', obj: null });
                }
                this.setTile(hx - 2, hy + Math.ceil(R * 0.65), { ground: 'tile_stone_0', groundType: 'stone_road', obj: 'cliff_ladder' });
                this.setTile(hx + 2, hy + Math.ceil(R * 0.45), { ground: 'tile_stone_0', groundType: 'stone_road', obj: 'cliff_ladder' });
                this.setTile(hx, hy, { obj: isMtn ? 'chest' : 'bonfire' });
                if (isMtn) {
                    this.chests.set(`${hx},${hy}`, { coin: 45, iron_ore: 4, gold_ore: 2, crystal: 1, health_potion: 1 });
                }
                this.setTile(hx - 1, hy, { obj: isMtn ? 'iron_node' : 'flower_yellow' });
                this.setTile(hx + 1, hy, { obj: isMtn ? 'crystal_node' : 'tree_oak' });
                if (this.noise.hash2(cx, cy, 9001) > 0.72) {
                    this.setTile(hx + 2, hy + 2, { obj: isMtn ? 'mine_arch_stone' : 'mine_arch_dirt' });
                    this.setTile(hx + 2, hy + 3, { obj: 'torch' });
                }
                return;
            }
        }

        // Mountain-Base Cave Entrances: max 1 cave per mountain cliff drop!
        if (Math.hypot(baseTX, baseTY) > 22 && this.dimension === 'overworld') {
            let placedMtnCave = false;
            for (let ly = 2; ly < 14 && !placedMtnCave; ly += 4) {
                for (let lx = 2; lx < 14 && !placedMtnCave; lx += 4) {
                    const mx = baseTX + lx;
                    const my = baseTY + ly;
                    if (this.getElevationTier(mx, my) === 3 && this.getElevationTier(mx, my + 1) <= 2 && this.noise.hash2(cx, cy, 4421) > 0.82) {
                        const mBiome = this.getBiomeAt(mx, my);
                        const mArch = mBiome === 'meadow' || mBiome === 'forest' || mBiome === 'highlands' ? 'mine_arch_dirt' : 'mine_arch_stone';
                        for (let dx = -1; dx <= 1; dx++) {
                            this.setTile(mx + dx, my, { ground: 'tile_stone_0', groundType: 'structure', obj: dx === 0 ? mArch : 'stone_wall' });
                            this.setTile(mx + dx, my + 1, { ground: 'tile_stone_1', groundType: 'stone_road', obj: dx === -1 ? 'torch' : (dx === 1 ? 'torch' : null) });
                        }
                        this.setTile(mx - 2, my + 1, { obj: 'rock' });
                        this.setTile(mx + 2, my + 1, { obj: mBiome === 'meadow' ? 'coal_node' : 'iron_node' });
                        this.setTile(mx, my + 2, { ground: 'tile_stone_0', groundType: 'stone_road', obj: null });
                        placedMtnCave = true;
                    }
                }
            }
        }

        // True survival start: NO pre-built workshop, NO free chest gear, NO bed, NO furnace!
        // Only a friendly wandering Guide nearby to offer tips & later trading once you earn coins!
        if (cx === 0 && cy === 0) {
            if (this.onSpawnNPC) {
                this.onSpawnNPC(3.5, -2.5, 'citizen', 'Maya the Guide');
            }
            return;
        }

        // Additional Scenic Landmark Formations (Farmstead, Inn, Riverside)
        if (roll >= 0.78 && roll < 0.89) {
            const landmarkX = baseTX + 8;
            const landmarkY = baseTY + 8;
            const landmarkBiome = this.getBiomeAt(landmarkX, landmarkY);
            const isNearWater = this.getTile(landmarkX, landmarkY + 10)?.groundType === 'water' ||
                this.getTile(landmarkX, landmarkY - 10)?.groundType === 'water' ||
                this.getTile(landmarkX + 10, landmarkY)?.groundType === 'water' ||
                this.getTile(landmarkX - 10, landmarkY)?.groundType === 'water';

            // Farmstead Formation (meadow/forest) - greenhouse + crop rows
            if (['meadow', 'forest'].includes(landmarkBiome) && roll < 0.83) {
                // Clear central farm area
                for (let fy = -3; fy <= 5; fy++) {
                    for (let fx = -4; fx <= 4; fx++) {
                        const tx = ox + fx;
                        const ty = oy + fy;
                        const dist = Math.hypot(fx, fy);
                        if (dist <= 4.5) {
                            // Greenhouse-like glass structure (using stone bricks for now)
                            if (fy < 0 && Math.abs(fx) <= 1.5) {
                                this.setTile(tx, ty, { ground: 'tile_brick_1', groundType: 'structure', obj: null });
                            } else if (fy === -4 || Math.abs(fx) > 2) {
                                continue; // Border
                            } else {
                                this.setTile(tx, ty, { ground: 'tile_dirt_0', groundType: 'farm', obj: null });
                                // Real fenced crop rows (carrots!) matching the Pixel Crawler farmstead screenshots
                                const isFenceEdge = fy === 5 || fx === -2 || fx === 2;
                                if (isFenceEdge && !(fx === 0 && fy === 5)) {
                                    this.setTile(tx, ty, { ground: 'tile_grass_0', groundType: 'meadow', obj: 'fence' });
                                } else if (fx % 2 !== 0 && fy >= 0 && fy <= 3) {
                                    this.setTile(tx, ty, { ground: 'tile_dirt_0', groundType: 'farm', obj: 'crop_carrot' });
                                }
                            }
                        }
                    }
                }
                // Farm entrance path
                for (let px = -2; px <= 3; px++) {
                    this.setTile(ox + px, oy + 6, { ground: 'tile_stone_0', groundType: 'stone_road', obj: null });
                }
                // Farm storage chest
                this.setTile(ox + 5, oy + 4, { obj: 'chest' });
                this.chests.set(`${ox + 5},${oy + 4}`, {
                    carrot_seed: 8,
                    bread: 4,
                    berries: 4
                });
                return;
            }

            // Cliffside Forest Mine Clearing (matches reference image!)
            if (['meadow', 'forest', 'autumn'].includes(landmarkBiome) && roll >= 0.83 && roll < 0.87) {
                // Lush grassy clearing with organic central dirt patch
                for (let dy = -3; dy <= 5; dy++) {
                    for (let dx = -4; dx <= 5; dx++) {
                        const tx = ox + dx;
                        const ty = oy + dy;
                        const dCenter = Math.hypot(dx - 0.5, dy - 2.0);
                        if (dy <= -1) {
                            // Earthen cliff wall along the north edge
                            const isCaveMouth = (dx === -1 || dx === 3) && dy === -1;
                            this.setTile(tx, ty, {
                                ground: 'tile_dirt_dark',
                                groundType: 'stone_mountain',
                                obj: isCaveMouth ? 'mine_arch_dirt' : (dy === -1 ? 'dark_wall' : null)
                            });
                        } else if (dCenter < 2.4 && dy >= 1 && dy <= 3) {
                            this.setTile(tx, ty, { ground: 'tile_dirt_0', groundType: 'meadow', obj: null });
                        } else {
                            this.setTile(tx, ty, { ground: 'tile_grass_0', groundType: 'meadow', obj: null });
                        }
                    }
                }
                // Wooden mine track / bridge extending out from the right mine entrance
                for (let py = 0; py <= 3; py++) {
                    this.setTile(ox + 3, oy + py, { ground: 'tile_wood_bridge', groundType: 'bridge', obj: null });
                }
                // Mushrooms, wildflowers, ferns & boulders framing the cave mouths
                this.setTile(ox - 2, oy, { obj: 'mushroom' });
                this.setTile(ox, oy, { obj: 'torch' });
                this.setTile(ox + 2, oy, { obj: 'torch' });
                this.setTile(ox + 4, oy, { obj: 'mushroom_red' });
                this.setTile(ox - 3, oy + 2, { obj: 'rock' });
                this.setTile(ox - 2, oy + 4, { obj: 'flower_blue' });
                this.setTile(ox - 1, oy + 4, { obj: 'flower_red' });
                this.setTile(ox + 1, oy + 4, { obj: 'grass_tuft' });
                this.setTile(ox + 2, oy + 4, { obj: 'grass_tuft' });
                this.setTile(ox + 4, oy + 2, { obj: landmarkBiome === 'meadow' ? 'coal_node' : 'iron_node' });
                // Framing pine & oak trees around the outer ring
                this.setTile(ox - 4, oy + 3, { obj: 'tree_pine_green' });
                this.setTile(ox + 5, oy + 3, { obj: 'tree_oak' });
                this.setTile(ox - 4, oy - 3, { obj: 'tree_pine_dark' });
                this.setTile(ox + 5, oy - 3, { obj: 'tree_tall_green' });
                return;
            }

            // Riverside Cabin + Dock Formation
            if (isNearWater && roll < 0.87) {
                // Determine which side is water (west, east, or south)
                const waterSide = this.getTile(landmarkX, landmarkY + 10)?.groundType === 'water' ? 'south' :
                    (this.getTile(landmarkX, landmarkY - 10)?.groundType === 'water' ? 'north' :
                        (this.getTile(landmarkX + 10, landmarkY)?.groundType === 'water' ? 'east' : 'west'));

                const dockStart = waterSide === 'west' ? 0 : (waterSide === 'east' ? 8 : 8);
                const dockEnd = waterSide === 'west' ? 0 : (waterSide === 'east' ? 15 : 8);

                // Build cabin (6x5)
                for (let cy = 0; cy < 5; cy++) {
                    for (let cx = 0; cx < 6; cx++) {
                        const tx = ox + cx;
                        const ty = oy + cy;
                        if (cx === 0 || cx === 5 || cy === 0 || cy === 4) {
                            this.setTile(tx, ty, { ground: 'tile_wood_floor', groundType: 'structure', obj: cx === 0 || cx === 5 ? 'stone_wall' : (cy === 0 || cy === 4 ? 'wood_wall' : null) });
                        } else {
                            this.setTile(tx, ty, { ground: 'tile_wood_floor', groundType: 'wood_floor', obj: null });
                        }
                    }
                }

                // Build dock on water side
                for (let dx = 0; dx <= 3; dx++) {
                    const dockX = ox - 4 + dx;
                    const dockY = oy + 4;
                    this.setTile(dockX, dockY, { ground: 'tile_wood_bridge', groundType: 'bridge', obj: null });
                }

                // Door and entrance
                this.setTile(ox + 3, oy + 4, { ground: 'tile_wood_floor', groundType: 'wood_floor', obj: 'door_closed' });

                // Interior furniture
                this.setTile(ox + 1, oy + 2, { obj: 'wood_table' });
                this.setTile(ox + 4, oy + 2, { obj: 'bonfire' });
                this.setTile(ox + 1, oy + 3, { obj: 'wood_table' });
                this.setTile(ox + 4, oy + 3, { obj: 'torch' });

                return;
            }

            // Grand Inn/Tavern Formation (any biome, higher roll) - full interior dining hall
            if (roll >= 0.85) {
                // Build a 7x6 tavern interior
                for (let iy = 0; iy < 6; iy++) {
                    for (let ix = 0; ix < 7; ix++) {
                        const tx = ox + ix;
                        const ty = oy + iy;
                        if (ix === 0 || ix === 6 || iy === 0 || iy === 5) {
                            // Walls
                            this.setTile(tx, ty, { ground: 'tile_stone_0', groundType: 'structure', obj: ix === 0 || ix === 6 ? 'stone_wall' : (iy === 0 || iy === 5 ? 'wood_wall' : null) });
                        } else {
                            // Interior - stone floor for tavern feel
                            this.setTile(tx, ty, { ground: 'tile_stone_1', groundType: 'stone_brick', obj: null });
                        }
                    }
                }

                // Bar counter (south wall)
                for (let bx = 1; bx <= 5; bx++) {
                    this.setTile(ox + bx, oy + 5, { ground: 'tile_brick_1', groundType: 'structure', obj: 'wood_table' });
                }

                // Dining tables
                for (let tx = 1; tx <= 4; tx += 2) {
                    this.setTile(ox + tx, oy + 2, { obj: 'wood_table' });
                    this.setTile(ox + tx, oy + 3, { obj: 'wood_table' });
                }

                // Entry way and path
                for (let px = 2; px <= 5; px++) {
                    this.setTile(ox + px, oy - 1, { ground: 'tile_stone_0', groundType: 'stone_road', obj: null });
                }

                // Fireplace/forge in corner
                this.setTile(ox + 1, oy + 1, { obj: 'furnace' });
                this.setTile(ox + 1, oy + 2, { obj: 'torch' });

                // Storage chest
                this.setTile(ox + 5, oy + 4, { obj: 'chest' });
                this.chests.set(`${ox + 5},${oy + 4}`, {
                    bread: 6,
                    health_potion: 2,
                    copper_ore: 4
                });

                // Lighting
                this.setTile(ox + 3, oy + 2, { obj: 'torch' });
                this.setTile(ox + 4, oy + 2, { obj: 'torch' });

                return;
            }
        }

        // Enhanced Mountain Quarry / Mine Shaft Formation (highlands/desert/snow)
        const quarryBiome = this.getBiomeAt(baseTX + 8, baseTY + 8);
        if (roll >= 0.89 && ['mountains', 'highlands', 'desert', 'snow'].includes(quarryBiome)) {
            // Extended quarry with multiple cave entrances
            const quarryCenterX = ox + 8;
            const quarryCenterY = oy + 8;

            // Quarry pit floor
            for (let qy = 0; qy < 8; qy++) {
                for (let qx = 0; qx < 8; qx++) {
                    const tx = ox + qx;
                    const ty = oy + qy;
                    if (qy >= 4) {
                        this.setTile(tx, ty, { ground: 'tile_stone_0', groundType: 'structure', obj: null });
                    }
                }
            }

            // Single recessed mine entrance backed by stone wall & wooden mine track
            for (let dx = 4; dx <= 8; dx++) {
                this.setTile(ox + dx, oy + 3, { ground: 'tile_stone_1', groundType: 'structure', obj: dx === 6 ? 'mine_arch_stone' : 'stone_wall' });
            }
            this.setTile(ox + 5, oy + 4, { obj: 'torch' });
            this.setTile(ox + 7, oy + 4, { obj: 'torch' });
            this.setTile(ox + 6, oy + 4, { ground: 'tile_wood_bridge', groundType: 'bridge', obj: null });
            this.setTile(ox + 6, oy + 5, { ground: 'tile_wood_bridge', groundType: 'bridge', obj: null });

            // Crystal nodes scattered
            if (this.noise.hash2(cx, cy, 9111) > 0.3) {
                this.setTile(ox + 5, oy + 5, { obj: 'crystal_node' });
            }
            if (this.noise.hash2(cx, cy, 9222) > 0.4) {
                this.setTile(ox + 9, oy + 3, { obj: 'crystal_node' });
            }

            // Ore veins
            this.setTile(ox + 1, oy + 5, { obj: 'iron_node' });
            this.setTile(ox + 7, oy + 5, { obj: 'gold_node' });

            // Mining camp
            this.setTile(ox + 4, oy + 2, { obj: 'workbench' });
            this.setTile(ox + 8, oy + 2, { obj: 'chest' });
            this.chests.set(`${ox + 8},${oy + 2}`, {
                copper_ore: 6,
                coal: 8,
                torch: 6
            });

            return;
        }

        if (Math.hypot(cx, cy) < 2) return;
        if (roll < 0.78) return; // Rich landmark density (~22% of chunks!)

        const centerTile = this._generateTile(ox + 2, oy + 2);
        if (centerTile.elev === 0) return;

        const biomeId = centerTile.biome || 'meadow';
        const isDark = ['corruption', 'mushroom', 'nether', 'end'].includes(biomeId);
        const isStone = ['mountains', 'snow', 'highlands', 'lost_isles', 'desert'].includes(biomeId);
        const biomeCfg = this.biomes[biomeId] || {};
        const caveOres = biomeCfg.ores || ['copper_node', 'iron_node'];
        const floorSpr = isDark ? 'tile_dungeon_0' : (biomeId === 'desert' ? 'tile_sand_1' : (biomeId === 'snow' ? 'tile_snow_1' : 'tile_wood_floor'));
        const pathSpr = biomeId === 'desert' ? 'tile_sand_2' : (isDark ? 'tile_dungeon_1' : 'tile_stone_0');
        const wallObj = isDark ? 'dark_wall' : (isStone ? 'stone_wall' : 'wood_wall');
        const archObj = isStone ? 'mine_arch_stone' : 'mine_arch_dirt';

        // 1. Sculpt scenic clearing + winding path + tranquil pond beside EVERY landmark!
        for (let dy = -2; dy <= 6; dy++) {
            for (let dx = -2; dx <= 7; dx++) {
                const tx = ox + dx;
                const ty = oy + dy;
                const k = `${tx},${ty}`;
                if (this.deltas.has(k)) continue;
                const distC = Math.hypot(dx - 2, dy - 2);
                if (distC <= 4.3) {
                    // Clear dense trees inside the scenic landmark overlook
                    this.setTile(tx, ty, { obj: null });
                }
                // Scenic flower / mushroom ring framing the clearing
                if (distC > 3.6 && distC < 4.5 && this.noise.hash2(tx, ty, 6101) > 0.52) {
                    const dec = isDark ? 'mushroom_red' : (biomeId === 'snow' ? 'flower_blue' : (biomeId === 'meadow' ? 'flower_yellow' : 'flower_white'));
                    this.setTile(tx, ty, { obj: dec });
                }
            }
        }
        // Scenic reflecting pond / oasis pool to the east of the landmark!
        for (let py = 1; py <= 3; py++) {
            for (let px = 6; px <= 7; px++) {
                const k = `${ox + px},${oy + py}`;
                if (!this.deltas.has(k)) {
                    this.setTile(ox + px, oy + py, { ground: 'tile_water_0', groundType: 'water', obj: null });
                }
            }
        }
        // Welcoming stone/sandstone path southward from entrance
        for (let py = 4; py <= 6; py++) {
            this.setTile(ox + 2, oy + py, { ground: pathSpr, groundType: 'stone_road', obj: null });
        }

        // 2. Biome-Specific Cave Entrance (50% of landmarks!)
        if (roll > 0.89) {
            for (let dx = 0; dx < 5; dx++) {
                this.setTile(ox + dx, oy, { ground: pathSpr, groundType: 'structure', obj: dx === 2 ? archObj : wallObj });
                this.setTile(ox + dx, oy + 1, { ground: isDark ? 'tile_dungeon_1' : 'tile_dirt_0', groundType: 'structure', obj: null });
                this.setTile(ox + dx, oy + 2, { ground: isDark ? 'tile_dungeon_0' : 'tile_dirt_1', groundType: 'structure', obj: null });
            }
            // Entrance torches & scenic bonfire campsite
            this.setTile(ox + 1, oy + 1, { obj: 'torch' });
            this.setTile(ox + 3, oy + 1, { obj: 'torch' });
            this.setTile(ox + 4, oy + 4, { obj: 'bonfire' });
            // Biome-tiered rich mineral veins right at the cave mouth!
            const oreA = caveOres[caveOres.length - 1] || 'iron_node';
            const oreB = caveOres[Math.max(0, caveOres.length - 2)] || 'copper_node';
            this.setTile(ox, oy + 2, { obj: oreA });
            this.setTile(ox + 4, oy + 2, { obj: oreB });
            this.setTile(ox + 2, oy + 2, { obj: 'chest' });
            const tier = biomeCfg.tier || 1;
            this.chests.set(`${ox + 2},${oy + 2}`, {
                coin: 18 + tier * 14,
                coal: 4 + tier,
                torch: 8,
                health_potion: 1 + (tier >= 5 ? 1 : 0),
                ...(tier >= 7 ? { rough_amber: 2, brightcore: 3, obsidian: 2 } : tier >= 4 ? { gold_ore: 3, iron_ore: 4 } : { copper_ore: 4, iron_ore: 2 })
            });
            return;
        }

        // 3. Complete Furnished Biome Houses (intact cottages/manors in habitable biomes, ruins in dark biomes!)
        const isRuinedBiome = isDark;
        const houseW = isRuinedBiome ? 5 : 6;
        const houseH = isRuinedBiome ? 5 : 5;
        const doorX = Math.floor(houseW / 2);
        const hFloor = isRuinedBiome ? floorSpr : (biomeId === 'mountains' || biomeId === 'highlands' || biomeId === 'snow' ? 'tile_brick_0' : 'tile_wood_floor');
        const hFloorGt = isRuinedBiome ? 'structure' : (hFloor === 'tile_wood_floor' ? 'wood_floor' : 'stone_brick');
        const hWall = isRuinedBiome ? wallObj : (biomeId === 'mountains' || biomeId === 'highlands' || biomeId === 'snow' ? 'stone_wall' : (biomeId === 'desert' ? 'dark_wall' : 'wood_wall'));

        // Clear small grassy/cobble apron right around the house
        for (let dy = -1; dy <= houseH + 1; dy++) {
            for (let dx = -1; dx <= houseW; dx++) {
                const tx = ox + dx;
                const ty = oy + dy;
                const isFrontPath = dy >= houseH && Math.abs(dx - doorX) <= 1;
                if (isFrontPath) {
                    this.setTile(tx, ty, { ground: 'tile_stone_0', groundType: 'structure', obj: null });
                } else if (dx < 0 || dx >= houseW || dy < 0 || dy >= houseH) {
                    this.setTile(tx, ty, { obj: null });
                }
            }
        }
        for (let dy = 0; dy < houseH; dy++) {
            for (let dx = 0; dx < houseW; dx++) {
                const tx = ox + dx;
                const ty = oy + dy;
                const edge = dx === 0 || dx === houseW - 1 || dy === 0 || dy === houseH - 1;
                const doorway = dy === houseH - 1 && dx === doorX;
                const broken = isRuinedBiome && this.noise.hash2(tx, ty, 8191) > 0.78;
                if (edge && doorway) {
                    this.setTile(tx, ty, { ground: hFloor, groundType: hFloorGt, obj: isRuinedBiome ? null : 'door_closed' });
                } else if (edge && !broken) {
                    this.setTile(tx, ty, { ground: hFloor, groundType: hFloorGt, obj: hWall });
                } else {
                    this.setTile(tx, ty, { ground: hFloor, groundType: hFloorGt, obj: null });
                }
            }
        }
        const chestKey = `${ox + 2},${oy + 1}`;
        const tier = biomeCfg.tier || 1;
        this.setTile(ox + 2, oy + 1, { obj: 'chest' });
        this.chests.set(chestKey, {
            coin: 16 + tier * 14,
            bread: 3,
            carrot_seed: 4,
            arrow: 18,
            ...(tier >= 8 ? { mythril_ore: 3, rough_sapphire: 2, crystal: 3 } : tier >= 4 ? { gold_ore: 3, iron_ore: 4 } : { copper_ore: 4, wood_plank: 10 })
        });
        if (isRuinedBiome) {
            this.setTile(ox + 1, oy + 2, { obj: 'altar' });
            this.setTile(ox + 3, oy + 2, { obj: 'torch' });
        } else {
            this.setTile(ox + 1, oy + 1, { obj: 'bed' });
            this.setTile(ox + 3, oy + 1, { obj: 'workbench' });
            this.setTile(ox + 4, oy + 1, { obj: 'wood_table' });
            this.setTile(ox + 1, oy + 3, { obj: 'torch' });
            this.setTile(ox + 4, oy + 3, { obj: 'torch' });
            this.setTile(ox + doorX - 1, oy + houseH, { obj: 'torch' });
            this.setTile(ox + doorX + 1, oy + houseH, { obj: 'bonfire' });
        }
        if (!isDark && this.onSpawnNPC && roll < 0.84) {
            this.onSpawnNPC(ox + 2.5, oy + 3.4, 'citizen', 'Wandering Trader');
        }
    }

    _getChunk(cx, cy) {
        if (this._lastChunk && this._lastCx === cx && this._lastCy === cy) {
            return this._lastChunk;
        }
        const key = `${cx},${cy}`;
        let chunk = this.chunks.get(key);
        if (chunk) {
            chunk.lastUsed = this.tickCounter;
            this._lastCx = cx;
            this._lastCy = cy;
            this._lastChunk = chunk;
            return chunk;
        }

        const tiles = new Array(CHUNK_SIZE * CHUNK_SIZE);
        const startX = cx * CHUNK_SIZE;
        const startY = cy * CHUNK_SIZE;
        for (let ly = 0; ly < CHUNK_SIZE; ly++) {
            for (let lx = 0; lx < CHUNK_SIZE; lx++) {
                tiles[ly * CHUNK_SIZE + lx] = this._generateTile(startX + lx, startY + ly);
            }
        }
        chunk = { cx, cy, tiles, lastUsed: this.tickCounter };
        this.chunks.set(key, chunk);
        this._generateChunkStructures(cx, cy);

        if (this.chunks.size > this.maxCachedChunks) {
            let oldestKey = null;
            let oldestTick = Infinity;
            for (const [k, c] of this.chunks.entries()) {
                if (c.lastUsed < oldestTick) {
                    oldestTick = c.lastUsed;
                    oldestKey = k;
                }
            }
            if (oldestKey) this.chunks.delete(oldestKey);
        }
        return chunk;
    }

    getTile(tx, ty) {
        const ix = Math.floor(tx);
        const iy = Math.floor(ty);
        const cx = ix >> 4;
        const cy = iy >> 4;
        let chunk = this._lastChunk;
        if (!chunk || this._lastCx !== cx || this._lastCy !== cy) {
            chunk = this._getChunk(cx, cy);
            this._lastCx = cx;
            this._lastCy = cy;
            this._lastChunk = chunk;
        }
        const tile = chunk.tiles[((iy & 15) << 4) | (ix & 15)];

        if (this.deltas.size > 0) {
            const d = this.deltas.get(`${ix},${iy}`);
            if (d) {
                if (d.ground !== undefined) tile.ground = d.ground;
                if (d.groundType !== undefined) tile.groundType = d.groundType;
                if (d.elev !== undefined) tile.elev = d.elev;
                if (d.obj !== undefined) tile.obj = d.obj;
            }
        }
        return tile;
    }

    setTile(tx, ty, patch) {
        const ix = Math.floor(tx);
        const iy = Math.floor(ty);
        const key = `${ix},${iy}`;
        const prev = this.deltas.get(key) || {};
        const next = { ...prev, ...patch };
        this.deltas.set(key, next);

        const cx = Math.floor(ix / CHUNK_SIZE);
        const cy = Math.floor(iy / CHUNK_SIZE);
        const chunk = this.chunks.get(`${cx},${cy}`);
        if (chunk) {
            const lx = ((ix % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
            const ly = ((iy % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
            const tile = chunk.tiles[ly * CHUNK_SIZE + lx];
            if (patch.ground !== undefined) tile.ground = patch.ground;
            if (patch.groundType !== undefined) tile.groundType = patch.groundType;
            if (patch.elev !== undefined) tile.elev = patch.elev;
            if (patch.obj !== undefined) tile.obj = patch.obj;
        }

        if (patch.obj === 'crop_carrot') {
            this.activeCrops.set(key, { tx: ix, ty: iy, stage: 1, timer: 0 });
        } else if (patch.obj !== undefined && patch.obj !== 'crop_carrot') {
            this.activeCrops.delete(key);
        }
    }

    isSolid(tx, ty) {
        const tile = this.getTile(tx, ty);
        if (!tile) return true;
        // Water is now swimmable! Only solid objects block movement.
        if (tile.obj) {
            const def = OBJECT_DEFS[tile.obj];
            if (def && def.solid) return true;
        }
        return false;
    }

    getNearbyStations(px, py, radius = 3.5) {
        const stations = new Set(['hand']);
        const r = Math.ceil(radius);
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                if (dx * dx + dy * dy > radius * radius) continue;
                const tile = this.getTile(Math.floor(px) + dx, Math.floor(py) + dy);
                if (tile && tile.obj) {
                    const def = OBJECT_DEFS[tile.obj];
                    if (def && def.station) stations.add(def.station);
                }
            }
        }
        return stations;
    }

    getCropStage(tx, ty) {
        const c = this.activeCrops.get(`${Math.floor(tx)},${Math.floor(ty)}`);
        return c ? c.stage : 1;
    }

    isCropIrrigated(tx, ty) {
        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                if (dx === 0 && dy === 0) continue;
                const d = this.getTile(tx + dx, ty + dy);
                if (!d) continue;
                if (d.groundType === 'water' || d.groundType === 'deep_water') return true;
                if (d.obj === 'sprinkler' && Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return true;
            }
        }
        return false;
    }

    updateCrops(dt, rainBoost = 1.0) {
        this.tickCounter++;
        for (const [key, crop] of this.activeCrops.entries()) {
            if (crop.stage >= 3) continue;
            const wetMult = this.isCropIrrigated(crop.tx, crop.ty) ? 2.0 : 1.0;
            crop.timer += dt * wetMult * rainBoost;
            if (crop.timer >= 18) {
                crop.timer = 0;
                crop.stage++;
                const d = this.deltas.get(key) || {};
                d.cropStage = crop.stage;
                this.deltas.set(key, d);
            }
        }
    }

    exportState() {
        const deltasObj = {};
        for (const [k, v] of this.deltas.entries()) deltasObj[k] = v;
        const chestsObj = {};
        for (const [k, v] of this.chests.entries()) chestsObj[k] = v;
        return {
            deltas: deltasObj,
            chests: chestsObj,
            spawnedCampChunks: Array.from(this.spawnedCampChunks),
            dimension: this.dimension,
            hardmode: this.hardmode,
            dimensionStore: this.dimensionStore
        };
    }

    importState(state) {
        this.deltas.clear();
        this.chests.clear();
        this.activeCrops.clear();
        this.spawnedCampChunks.clear();
        this.chunks.clear();

        if (!state) return;
        if (state.dimension) this.dimension = state.dimension;
        if (state.hardmode !== undefined) this.hardmode = !!state.hardmode;
        if (state.dimensionStore) this.dimensionStore = state.dimensionStore;
        if (state.deltas) {
            for (const [k, v] of Object.entries(state.deltas)) {
                this.deltas.set(k, v);
                if (v.obj === 'crop_carrot') {
                    const [tx, ty] = k.split(',').map(Number);
                    this.activeCrops.set(k, { tx, ty, stage: v.cropStage || 1, timer: 0 });
                }
            }
        }
        if (state.chests) {
            for (const [k, v] of Object.entries(state.chests)) {
                this.chests.set(k, { ...v });
            }
        }
        if (Array.isArray(state.spawnedCampChunks)) {
            state.spawnedCampChunks.forEach(c => this.spawnedCampChunks.add(c));
        }
    }
}

window.CHUNK_SIZE = CHUNK_SIZE;
window.OBJECT_DEFS = OBJECT_DEFS;
window.World = World;
