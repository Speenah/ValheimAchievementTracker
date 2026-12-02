// Hand-maintained game knowledge the catalog doesn't carry.

// Where/how to find creatures. World spawns and LOCATION_SPAWNS win over 'b' here.
// Keyed by creature name token. 'b' = biomes, 'how' = short hint. Unsure ones are marked as such.
const SUMMON = 'Summoned (any biome)';
const KALL = 'Summoned during the Kall Fimbulbringer fight';
export const CREATURE_OVERRIDES: Record<string, { b: string[]; how: string }> = {
  '$enemy_eikthyr': { b: ['Meadows'], how: 'Boss altar' },
  '$enemy_gdking': { b: ['Black Forest'], how: 'Boss altar' },
  '$enemy_bonemass': { b: ['Swamp'], how: 'Boss altar' },
  '$enemy_dragon': { b: ['Mountains'], how: 'Boss altar' },
  '$enemy_goblinking': { b: ['Plains'], how: 'Boss altar' },
  '$enemy_seekerqueen': { b: ['Mistlands'], how: 'Boss altar' },
  '$enemy_fader': { b: ['Ashlands'], how: 'Boss altar' },
  '$enemy_frozenking': { b: ['Deep North'], how: 'Boss (Kall Fimbulbringer)' },
  '$enemy_frozenking_p3': { b: ['Deep North'], how: 'Boss, final phase' },
  '$enemy_aspect_eikthyr': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_gdking': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_bonemass': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_dragon': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_goblinking': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_seekerqueen': { b: ['Deep North'], how: KALL },
  '$enemy_aspect_fader': { b: ['Deep North'], how: KALL },
  '$enemy_root': { b: ['Black Forest'], how: 'Summoned by The Elder (also during the Kall fight)' },
  '$enemy_charred_melee_Fader': { b: ['Ashlands'], how: 'Summoned during the Fader fight' },
  '$enemy_charred_melee_Dyrnwyn': { b: ['Ashlands'], how: 'Miniboss (Lord Reto)' },
  '$enemy_goblin_hildir': { b: ['Plains'], how: "Hildir's quest: Sealed Tower" },
  '$enemy_goblinbrute_hildircombined': { b: ['Plains'], how: "Hildir's quest: Sealed Tower" },
  '$enemy_skeletonfire': { b: ['Black Forest'], how: "Hildir's quest: Smouldering Tomb" },
  '$enemy_fenringcultist_hildir': { b: ['Mountains'], how: "Hildir's quest: Howling Cavern" },
  '$enemy_fenringcultist': { b: ['Mountains'], how: 'Mountain caves' },
  '$enemy_skeletonpoison': { b: ['Black Forest', 'Swamp'], how: 'Burial chambers and sunken crypts' },
  '$enemy_charred_mage': { b: ['Ashlands'], how: 'Charred fortresses' },
  '$enemy_charred_twitcher_summoned': { b: ['Ashlands'], how: 'Summoned by Charred Warlocks' },
  '$enemy_dvergr_mage': { b: ['Mistlands'], how: 'Dvergr outposts' },
  '$enemy_blobtar': { b: ['Plains'], how: 'Tar pits' },
  '$enemy_ulv': { b: ['Mountains'], how: 'Mountain caves' },
  '$enemy_boarpiggy': { b: ['Meadows'], how: 'Bred from tamed boars' },
  '$enemy_wolfcub': { b: ['Mountains'], how: 'Bred from tamed wolves' },
  '$enemy_loxcalf': { b: ['Plains'], how: 'Bred from tamed lox' },
  '$enemy_moosecalf': { b: ['Deep North'], how: 'Bred from tamed moose (biome unconfirmed)' },
  '$enemy_asksvin_hatchling': { b: ['Ashlands'], how: 'Hatched from asksvin eggs' },
  '$enemy_hen': { b: [], how: 'Hatched from eggs (any biome)' },
  '$enemy_chicken': { b: [], how: 'Hatched from eggs (any biome)' },
  '$enemy_trollfrost': { b: ['Deep North'], how: 'Deep North (no regular spawn found)' },
  '$enemy_blobfrost': { b: ['Deep North'], how: 'Deep North (no regular spawn found)' },
  '$spiritcaller_bjorn': { b: [], how: SUMMON + ' with the Spirit Caller staff' },
  '$spiritcaller_boar': { b: [], how: SUMMON + ' with the Spirit Caller staff' },
  '$spiritcaller_moose': { b: [], how: SUMMON + ' with the Spirit Caller staff' },
  '$spiritcaller_wolf': { b: [], how: SUMMON + ' with the Spirit Caller staff' },
  '$enemy_skeleton_summoned': { b: [], how: SUMMON + ' with the Dead Raiser staff' },
  '$enemy_summonedtroll': { b: [], how: SUMMON + ' with the Staff of the Wild' },
  '$piece_trainingdummy': { b: [], how: 'Build a training dummy and break it' },
};

// Wiki pages for things the wiki names differently or covers on another page: creatures without a page of their own
// (young animals, summons, the Aspects of the Kall fight), names the mod makes up, Hildir's clothes, which the wiki
// names style first, and build pieces the wiki only covers on a list page (67° pieces, saplings, crops, furniture).
// Keyed by name token. Checked against the wiki's titles 2026-12-02.
const KALL_PAGE = 'Kall Fimbulbringer';
const WOOD_PAGE = 'Wood Structures', THATCH_PAGE = 'Thatch Roofs', SHINGLE_PAGE = 'Shingle Roofs', ASHWOOD_PAGE = 'Ashwood Structures';
export const WIKI_PAGES: Record<string, string> = {
  '$enemy_asksvin_hatchling': 'Asksvin',
  '$enemy_boarpiggy': 'Boar',
  '$enemy_loxcalf': 'Lox',
  '$enemy_wolfcub': 'Wolf',
  '$enemy_charred_melee_Fader': 'Charred Warrior',
  '$enemy_aspect_eikthyr': KALL_PAGE,
  '$enemy_aspect_gdking': KALL_PAGE,
  '$enemy_aspect_bonemass': KALL_PAGE,
  '$enemy_aspect_dragon': KALL_PAGE,
  '$enemy_aspect_goblinking': KALL_PAGE,
  '$enemy_aspect_seekerqueen': KALL_PAGE,
  '$enemy_aspect_fader': KALL_PAGE,
  '$spiritcaller_bjorn': 'Spirit Caller',
  '$spiritcaller_boar': 'Spirit Caller',
  '$spiritcaller_moose': 'Spirit Caller',
  '$spiritcaller_wolf': 'Spirit Caller',
  '$item_chest_dress1': 'Simple dress brown',
  '$item_chest_dress2': 'Shawl dress brown',
  '$item_chest_dress3': 'Beaded dress brown',
  '$item_chest_dress4': 'Simple dress blue',
  '$item_chest_dress5': 'Shawl dress blue',
  '$item_chest_dress6': 'Beaded dress blue',
  '$item_chest_dress7': 'Simple dress yellow',
  '$item_chest_dress8': 'Shawl dress yellow',
  '$item_chest_dress9': 'Beaded dress yellow',
  '$item_chest_dress10': 'Simple dress natural',
  '$item_chest_tunic1': 'Simple tunic blue',
  '$item_chest_tunic2': 'Cape tunic blue',
  '$item_chest_tunic3': 'Beaded tunic blue',
  '$item_chest_tunic4': 'Simple tunic red',
  '$item_chest_tunic5': 'Cape tunic red',
  '$item_chest_tunic6': 'Beaded tunic red',
  '$item_chest_tunic7': 'Simple tunic yellow',
  '$item_chest_tunic8': 'Cape tunic yellow',
  '$item_chest_tunic9': 'Beaded tunic yellow',
  '$item_chest_tunic10': 'Simple tunic natural',
  '$item_helmet_hat2': 'Twisted headscarf green',
  '$item_helmet_hat3': 'Fur cap brown',
  '$item_helmet_hat4': 'Extravagant cap green',
  '$item_helmet_hat5': 'Simple cap red',
  '$item_helmet_hat6': 'Tied headscarf yellow',
  '$item_helmet_hat7': 'Twisted headscarf red',
  '$item_helmet_hat8': 'Fur cap grey',
  '$item_helmet_hat9': 'Extravagant cap orange',
  '$item_helmet_hat10': 'Simple cap purple',
  '$piece_cultivate': 'Cultivator',
  '$piece_replant': 'Cultivator',
  '$piece_sapling_seedcarrot': 'Carrot Seeds',
  '$piece_sapling_seedturnip': 'Turnip Seeds',
  '$piece_sapling_seedonion': 'Onion Seeds',
  '$piece_sapling_seedkale': 'Kale Seeds',
  '$piece_sapling_oat': 'Oat Seeds',
  '$prop_beech_sapling': 'Beech',
  '$prop_birch_sapling': 'Birch',
  '$prop_oak_sapling': 'Oak',
  '$prop_fir_sapling': 'Fir',
  '$prop_pine_sapling': 'Pine',
  '$prop_fir_big_sapling': 'Timberwood',
  '$piece_woodwallroof67': WOOD_PAGE,
  '$piece_woodwallroof67upsidedown': WOOD_PAGE,
  '$piece_woodbeam67': WOOD_PAGE,
  '$piece_woodwallrooftop67': WOOD_PAGE,
  '$piece_woodstair': WOOD_PAGE,
  '$piece_woodlog67': 'Log Structures',
  '$piece_woodroof67': THATCH_PAGE,
  '$piece_woodrooficorner67': THATCH_PAGE,
  '$piece_woodroofocorner67': THATCH_PAGE,
  '$piece_woodrooftop67': THATCH_PAGE,
  '$piece_darkwoodbeam_67': 'Darkwood Structures',
  '$piece_darkwoodroof67': SHINGLE_PAGE,
  '$piece_darkwoodrooficorner67': SHINGLE_PAGE,
  '$piece_darkwoodroofocorner67': SHINGLE_PAGE,
  '$piece_darkwoodrooftop67': SHINGLE_PAGE,
  '$piece_ironwoodbeam67': 'Wood Iron Structures',
  '$piece_ashwood_archedwall': ASHWOOD_PAGE,
  '$piece_ashwoodwallroof67': ASHWOOD_PAGE,
  '$piece_ashwoodwallroof67upsidedown': ASHWOOD_PAGE,
  '$piece_ashwoodbeam67': ASHWOOD_PAGE,
  '$piece_ashwoodwallrooftop67': ASHWOOD_PAGE,
  '$piece_chair': 'Chairs',
  '$piece_bench01': 'Chairs',
};

// Wiki pages that list a whole family of items, matched on the item's English name.
export const WIKI_FAMILIES: [RegExp, string][] = [[/^(Cast|Mould): /, 'Moulds'], [/ Fireworks$/, 'Fireworks']];

// Biomes of creatures that spawn in locations and dungeons (Bog Witch's hut, Winding Tunnels, crypts, boss
// altars, ...), which the catalog's zone spawn lists miss. Only biomes the world spawns don't already give.
// Read from the CreatureSpawner, SpawnArea and OfferingBowl components of every location and dungeon room in
// Valheim 1.0.15. Add new ones by hand. Keyed by creature name token; the comments name the prefabs.
export const LOCATION_SPAWNS: Record<string, string[]> = {
  '$enemy_bat': ['Mountains'], // Bat
  '$enemy_blobmork': ['Deep North'], // BlobMork
  '$enemy_blobtar': ['Plains'], // BlobTar
  '$enemy_bonemass': ['Swamp'], // Bonemass
  '$enemy_charred_mage': ['Ashlands'], // Charred_Mage
  '$enemy_charred_melee_Dyrnwyn': ['Ashlands'], // Charred_Melee_Dyrnwyn
  '$enemy_dragon': ['Mountains'], // Dragon
  '$enemy_draugr': ['Meadows', 'Swamp'], // Draugr, Draugr_Ranged
  '$enemy_draugrelite': ['Meadows', 'Swamp'], // Draugr_Elite
  '$enemy_dvergr_deepnorth': ['Deep North'], // DvergerDeepNorth
  '$enemy_dvergr_mage': ['Mistlands'], // DvergerMage
  '$enemy_eikthyr': ['Meadows'], // Eikthyr
  '$enemy_elakingmole': ['Deep North'], // ElakingMole
  '$enemy_fader': ['Ashlands'], // Fader
  '$enemy_fenringcultist': ['Mountains'], // Fenring_Cultist
  '$enemy_fenringcultist_hildir': ['Mountains'], // Fenring_Cultist_Hildir
  '$enemy_frozenking': ['Deep North'], // FrozenKing
  '$enemy_gdking': ['Black Forest'], // gd_king
  '$enemy_ghost': ['Black Forest'], // Ghost
  '$enemy_goblin_deepnorth': ['Deep North'], // GoblinDeepNorth
  '$enemy_goblinbrute_hildircombined': ['Plains'], // GoblinBruteBros
  '$enemy_goblinking': ['Plains'], // GoblinKing
  '$enemy_goblinshaman': ['Plains'], // GoblinShaman
  '$enemy_greydwarf': ['Meadows', 'Black Forest'], // Greydwarf
  '$enemy_kvastur': ['Swamp'], // BogWitchKvastur
  '$enemy_seekerqueen': ['Mistlands'], // SeekerQueen
  '$enemy_skeletonfire': ['Black Forest'], // Skeleton_Hildir
  '$enemy_skeletonpoison': ['Black Forest'], // Skeleton_Poison
  '$enemy_surtling': ['Swamp'], // Surtling
  '$enemy_ulv': ['Mountains'], // Ulv
};

// Stats tied to biomes (By-biome view). [] = not biome-specific. Tree stats not listed here come from the
// game's vegetation data (catalog.treeBiomes).
export const STAT_BIOMES: Record<string, string[]> = {
  DeathByAshlandsOcean: ['Ashlands'], DeathByAshlandsLava: ['Ashlands'],
  DeathByDrawBridge: ['Ashlands'],            // Charred fortress drawbridges
  DeathByFreezing: ['Mountains', 'Deep North'],
  DeathByStalagtite: ['Mountains'],           // frost caves
  DeathByPoisoned: ['Black Forest', 'Swamp'],
  DeathByEdgeOfWorld: ['Ocean'],
  LeviathanSink: ['Ocean'],
  Tree: [],
};
// Fish with no world spawn in the game data (the page uses catalog.fishBiomes first).
export const FISH_FALLBACK: Record<string, string[]> = { '$animal_fish4': ['Mountains'] }; // Tetra: frost caves

export const EVENT_NAMES: Record<string, string> = {
  hildirboss1: "Hildir's quest: Smouldering Tomb",
  hildirboss2: "Hildir's quest: Howling Cavern",
  hildirboss3: "Hildir's quest: Sealed Tower",
};
