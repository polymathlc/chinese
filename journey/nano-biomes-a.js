/* High-resolution top-down painterly arena backgrounds for early & mid
   Journey to the West campaign biomes (indices 1..12, excluding 0, 6, 8).
   Registers WebP arenas in NanoAssets and exposes NanoAssets.hooks.biomesA. */
(function (root) {
  'use strict';

  const Nano = root.NanoAssets;
  if (!Nano) return;

  const BIOME_SPECS = {
    1:  { key: 'biome_01', src: 'nano_assets/biome_01.webp', name: 'Kunlun Immortal Stairs' },
    2:  { key: 'biome_02', src: 'nano_assets/biome_02.webp', name: 'Yuxu Palace Courtyard' },
    3:  { key: 'biome_03', src: 'nano_assets/biome_03.webp', name: 'East Sea Dragon Palace' },
    4:  { key: 'biome_04', src: 'nano_assets/biome_04.webp', name: 'Dragon Palace Treasure Vault' },
    5:  { key: 'biome_05', src: 'nano_assets/biome_05.webp', name: 'Nine Heavens Lingxiao Palace' },
    7:  { key: 'biome_07', src: 'nano_assets/biome_07.webp', name: 'Five-Finger Mountain Valley' },
    9:  { key: 'biome_09', src: 'nano_assets/biome_09.webp', name: 'Gao Village Bamboo Courtyard' },
    10: { key: 'biome_10', src: 'nano_assets/biome_10.webp', name: 'Flowing Sand River' },
    11: { key: 'biome_11', src: 'nano_assets/biome_11.webp', name: 'White Bone Ridge' },
    12: { key: 'biome_12', src: 'nano_assets/biome_12.webp', name: 'Webbed Hollow Spider Cave' }
  };

  for (const idx of Object.keys(BIOME_SPECS)) {
    const spec = BIOME_SPECS[idx];
    Nano.register(spec.key, spec.src, { cols: 1, rows: 1 });
  }

  function getBiome(idx) {
    const spec = BIOME_SPECS[idx];
    if (!spec) return null;
    const entry = Nano.get(spec.key);
    return entry ? entry.img : null;
  }

  function hasBiome(idx) {
    return Object.prototype.hasOwnProperty.call(BIOME_SPECS, idx);
  }

  Nano.hooks.biomesA = {
    getBiome,
    hasBiome,
    biomes: Object.freeze(Object.keys(BIOME_SPECS).map(Number))
  };
})(globalThis);
