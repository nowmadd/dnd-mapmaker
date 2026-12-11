import type { NatureKind } from '../render/nature';
import type { TabletopKind } from '../render/tabletop';
import type { ExtraKind } from '../render/extras';
import type { WinterKind } from '../render/winter';

export type Terrain = 'floor' | 'grass' | 'dirt' | 'water' | 'stone' | 'wood' | 'snow' | 'ice';

export const TERRAINS: { id: Terrain; label: string; color: string }[] = [
  { id: 'floor', label: 'Dungeon floor', color: '#ffffff' },
  { id: 'grass', label: 'Grass', color: '#cfe0ae' },
  { id: 'dirt', label: 'Dirt', color: '#e0cba3' },
  { id: 'water', label: 'Water', color: '#aacfe6' },
  { id: 'stone', label: 'Stone', color: '#cfccc6' },
  { id: 'wood', label: 'Wood floor', color: '#dcb88c' },
  { id: 'snow', label: 'Snow', color: '#f1f5f9' },
  { id: 'ice', label: 'Ice', color: '#cfe7f2' },
];

/** Built-in vector symbols. */
export type StampKind =
  | 'door'
  | 'secretDoor'
  | 'doubleDoor'
  | 'stairs'
  | 'pillar'
  | 'trap'
  | 'chest'
  | 'statue'
  | 'rubble'
  | NatureKind
  | TabletopKind
  | ExtraKind
  | WinterKind;

export type ObjectKind = StampKind | 'asset';

/** Stamps that sit on a wall edge between two cells. */
export const EDGE_KINDS: ReadonlySet<ObjectKind> = new Set(['door', 'secretDoor', 'doubleDoor', 'portcullis']);

/**
 * Anything placed on the map: a built-in symbol or an uploaded image.
 * Position is the object's centre in grid units (1 = one square = 1 inch when printed).
 */
export interface MapObject {
  id: string;
  kind: ObjectKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Degrees, clockwise. */
  rot: number;
  flipX?: boolean;
  /** Layer options: hidden objects don't draw or print; locked ones can't be picked on the map. */
  hidden?: boolean;
  locked?: boolean;
  /** For kind === 'asset' */
  publicId?: string;
  url?: string;
  name?: string;
}

export interface MapStyle {
  hatching: boolean;
  /** 0–1 opacity of the 1-inch grid lines. */
  gridOpacity: number;
  /** 0–1 opacity of the dashed ½-square grid between the 1-inch lines (0 = off). */
  halfGridOpacity: number;
}

/**
 * Terrain is stored in half squares, so the brush can paint ½-square detail.
 * A cell "x,y" covers world (x·CELL, y·CELL) to ((x+1)·CELL, (y+1)·CELL); one 1-inch square = 2×2 cells.
 */
export const CELL = 0.5;
export const CELLS_PER_SQUARE = 2;

export interface MapDoc {
  /** 2 = half-square cells. Version 1 files (whole-square cells) are converted when opened. */
  version: 2;
  name: string;
  /** Painted half-square cells keyed "x,y" (see CELL). */
  cells: Record<string, Terrain>;
  /** Draw order: first = bottom. */
  objects: MapObject[];
  style: MapStyle;
  /**
   * Where the printed pages sit (top-left of a page, grid units) and their orientation.
   * Set when the page guide is turned on; kept still until the user moves or re-centres it.
   */
  pageFrame?: PageFrame;
}

export interface PageFrame {
  x: number;
  y: number;
  orientation: 'portrait' | 'landscape';
}

export type AssetCategory = 'nature' | 'buildings' | 'props' | 'dungeon' | 'winter';

/** Something that can be dragged from the panel onto the map. */
export interface ObjectTemplate {
  kind: ObjectKind;
  name: string;
  w: number;
  h: number;
  category: AssetCategory;
  publicId?: string;
  url?: string;
  thumbUrl?: string;
}

export const BUILTIN_STAMPS: ObjectTemplate[] = [
  { kind: 'door', name: 'Door', w: 1, h: 0.5, category: 'dungeon' },
  { kind: 'doubleDoor', name: 'Double door', w: 2, h: 0.5, category: 'dungeon' },
  { kind: 'secretDoor', name: 'Secret door', w: 1, h: 0.5, category: 'dungeon' },
  { kind: 'portcullis', name: 'Portcullis', w: 1, h: 0.5, category: 'dungeon' },
  { kind: 'stairs', name: 'Stairs', w: 1, h: 2, category: 'dungeon' },
  { kind: 'pillar', name: 'Pillar', w: 1, h: 1, category: 'dungeon' },
  { kind: 'trap', name: 'Trap', w: 1, h: 1, category: 'dungeon' },
  { kind: 'chest', name: 'Chest', w: 1, h: 1, category: 'props' },
  { kind: 'statue', name: 'Statue', w: 1, h: 1, category: 'dungeon' },
  { kind: 'rubble', name: 'Rubble', w: 1, h: 1, category: 'dungeon' },
  { kind: 'altar', name: 'Altar', w: 2, h: 1, category: 'dungeon' },
  { kind: 'sarcophagus', name: 'Sarcophagus', w: 1, h: 2, category: 'dungeon' },
  { kind: 'throne', name: 'Throne', w: 1, h: 1, category: 'dungeon' },
  { kind: 'brazier', name: 'Brazier', w: 1, h: 1, category: 'dungeon' },
  { kind: 'pit', name: 'Pit', w: 1, h: 1, category: 'dungeon' },
  { kind: 'web', name: 'Spider web', w: 1, h: 1, category: 'dungeon' },
  { kind: 'bones', name: 'Bones', w: 1, h: 1, category: 'dungeon' },
  { kind: 'magicCircle', name: 'Magic circle', w: 2, h: 2, category: 'dungeon' },
  { kind: 'treasure', name: 'Treasure', w: 1, h: 1, category: 'dungeon' },
  { kind: 'ladder', name: 'Ladder', w: 1, h: 1, category: 'dungeon' },
  { kind: 'cage', name: 'Cage', w: 1, h: 1, category: 'dungeon' },
  { kind: 'fountain', name: 'Fountain', w: 2, h: 2, category: 'dungeon' },
  { kind: 'weaponRack', name: 'Weapon rack', w: 2, h: 0.5, category: 'dungeon' },
  { kind: 'lever', name: 'Lever', w: 1, h: 1, category: 'dungeon' },
  { kind: 'spikes', name: 'Spike trap', w: 1, h: 1, category: 'dungeon' },
  { kind: 'pressurePlate', name: 'Pressure plate', w: 1, h: 1, category: 'dungeon' },
  { kind: 'teleporter', name: 'Teleport rune', w: 1, h: 1, category: 'dungeon' },
  { kind: 'stalagmites', name: 'Stalagmites', w: 1, h: 1, category: 'dungeon' },
  { kind: 'chains', name: 'Chains', w: 1, h: 0.5, category: 'dungeon' },
  { kind: 'torch', name: 'Torch', w: 1, h: 1, category: 'dungeon' },
  { kind: 'grate', name: 'Sewer grate', w: 1, h: 1, category: 'dungeon' },
  { kind: 'chestOpen', name: 'Open chest', w: 1, h: 1, category: 'dungeon' },
  { kind: 'tombstone', name: 'Tombstone', w: 1, h: 1, category: 'dungeon' },
  { kind: 'grave', name: 'Grave', w: 1, h: 2, category: 'dungeon' },
  // Creature tokens (1 square = Medium creature; resize for Large/Huge)
  { kind: 'tokenHero', name: 'Hero token', w: 1, h: 1, category: 'props' },
  { kind: 'tokenMonster', name: 'Monster token', w: 1, h: 1, category: 'props' },
  { kind: 'tokenNpc', name: 'NPC token', w: 1, h: 1, category: 'props' },
  // Nature (drawn in code, each copy slightly different)
  { kind: 'tree', name: 'Tree', w: 2, h: 2, category: 'nature' },
  { kind: 'tree', name: 'Small tree', w: 1, h: 1, category: 'nature' },
  { kind: 'pine', name: 'Pine tree', w: 2, h: 2, category: 'nature' },
  { kind: 'bush', name: 'Bush', w: 1, h: 1, category: 'nature' },
  { kind: 'rock', name: 'Rock', w: 1, h: 1, category: 'nature' },
  { kind: 'rock', name: 'Boulder', w: 2, h: 2, category: 'nature' },
  { kind: 'stones', name: 'Stones', w: 1, h: 1, category: 'nature' },
  { kind: 'log', name: 'Log', w: 2, h: 1, category: 'nature' },
  { kind: 'stump', name: 'Stump', w: 1, h: 1, category: 'nature' },
  { kind: 'flowers', name: 'Flowers', w: 1, h: 1, category: 'nature' },
  { kind: 'reeds', name: 'Tall grass', w: 1, h: 1, category: 'nature' },
  { kind: 'deadTree', name: 'Dead tree', w: 2, h: 2, category: 'nature' },
  { kind: 'mushrooms', name: 'Mushrooms', w: 1, h: 1, category: 'nature' },
  { kind: 'crystals', name: 'Crystals', w: 1, h: 1, category: 'nature' },
  { kind: 'lilyPads', name: 'Lily pads', w: 1, h: 1, category: 'nature' },
  { kind: 'palm', name: 'Palm tree', w: 2, h: 2, category: 'nature' },
  { kind: 'cactus', name: 'Cactus', w: 1, h: 1, category: 'nature' },
  { kind: 'hedge', name: 'Hedge', w: 3, h: 1, category: 'nature' },
  { kind: 'crops', name: 'Crop field', w: 3, h: 2, category: 'nature' },
  { kind: 'caveEntrance', name: 'Cave entrance', w: 2, h: 2, category: 'nature' },
  { kind: 'standingStone', name: 'Standing stone', w: 1, h: 1, category: 'nature' },
  { kind: 'puddle', name: 'Puddle', w: 1, h: 1, category: 'nature' },
  // Buildings
  { kind: 'house', name: 'House', w: 4, h: 3, category: 'buildings' },
  { kind: 'hut', name: 'Hut', w: 2, h: 2, category: 'buildings' },
  { kind: 'tent', name: 'Tent', w: 2, h: 2, category: 'buildings' },
  { kind: 'well', name: 'Well', w: 1, h: 1, category: 'buildings' },
  { kind: 'fence', name: 'Fence', w: 3, h: 0.5, category: 'buildings' },
  { kind: 'bridge', name: 'Bridge', w: 3, h: 1, category: 'buildings' },
  { kind: 'tower', name: 'Tower', w: 3, h: 3, category: 'buildings' },
  { kind: 'windmill', name: 'Windmill', w: 3, h: 3, category: 'buildings' },
  { kind: 'marketStall', name: 'Market stall', w: 2, h: 1, category: 'buildings' },
  { kind: 'dock', name: 'Dock', w: 4, h: 1, category: 'buildings' },
  { kind: 'signpost', name: 'Signpost', w: 1, h: 1, category: 'buildings' },
  // Props
  { kind: 'barrel', name: 'Barrel', w: 1, h: 1, category: 'props' },
  { kind: 'crate', name: 'Crate', w: 1, h: 1, category: 'props' },
  { kind: 'campfire', name: 'Campfire', w: 1, h: 1, category: 'props' },
  { kind: 'table', name: 'Table', w: 2, h: 1, category: 'props' },
  { kind: 'chair', name: 'Chair', w: 1, h: 1, category: 'props' },
  { kind: 'bench', name: 'Bench', w: 2, h: 0.5, category: 'props' },
  { kind: 'bed', name: 'Bed', w: 1, h: 2, category: 'props' },
  { kind: 'bookshelf', name: 'Bookshelf', w: 2, h: 0.5, category: 'props' },
  { kind: 'rug', name: 'Rug', w: 2, h: 3, category: 'props' },
  { kind: 'cauldron', name: 'Cauldron', w: 1, h: 1, category: 'props' },
  { kind: 'anvil', name: 'Anvil', w: 1, h: 1, category: 'props' },
  { kind: 'sacks', name: 'Sacks', w: 1, h: 1, category: 'props' },
  { kind: 'candles', name: 'Candles', w: 1, h: 1, category: 'props' },
  { kind: 'hayBale', name: 'Hay bale', w: 1, h: 1, category: 'props' },
  { kind: 'cart', name: 'Cart', w: 2, h: 3, category: 'props' },
  { kind: 'boat', name: 'Rowboat', w: 1, h: 3, category: 'props' },
  { kind: 'desk', name: 'Desk', w: 2, h: 1, category: 'props' },
  { kind: 'wardrobe', name: 'Wardrobe', w: 2, h: 1, category: 'props' },
  { kind: 'potionShelf', name: 'Potion shelf', w: 2, h: 0.5, category: 'props' },
  { kind: 'lantern', name: 'Lantern', w: 1, h: 1, category: 'props' },
  // Winter & Christmas
  { kind: 'christmasTree', name: 'Christmas tree', w: 2, h: 2, category: 'winter' },
  { kind: 'christmasLights', name: 'Christmas lights', w: 3, h: 0.5, category: 'winter' },
  { kind: 'presents', name: 'Presents', w: 1, h: 1, category: 'winter' },
  { kind: 'wreath', name: 'Wreath', w: 1, h: 1, category: 'winter' },
  { kind: 'candyCane', name: 'Candy cane', w: 1, h: 1, category: 'winter' },
  { kind: 'snowman', name: 'Snowman', w: 1, h: 1, category: 'winter' },
  { kind: 'sleigh', name: 'Sleigh', w: 2, h: 3, category: 'winter' },
  { kind: 'fireplace', name: 'Fireplace & stockings', w: 2, h: 1, category: 'winter' },
  { kind: 'gingerbreadHouse', name: 'Gingerbread house', w: 2, h: 2, category: 'winter' },
  { kind: 'snowyTree', name: 'Snowy tree', w: 2, h: 2, category: 'winter' },
  { kind: 'snowyTree', name: 'Small snowy tree', w: 1, h: 1, category: 'winter' },
  { kind: 'snowyPine', name: 'Snowy pine', w: 2, h: 2, category: 'winter' },
  { kind: 'snowyBush', name: 'Snowy bush', w: 1, h: 1, category: 'winter' },
  { kind: 'snowyRock', name: 'Snowy rock', w: 1, h: 1, category: 'winter' },
  { kind: 'snowyRock', name: 'Snowy boulder', w: 2, h: 2, category: 'winter' },
  { kind: 'snowyHouse', name: 'Snowy house', w: 4, h: 3, category: 'winter' },
  { kind: 'snowdrift', name: 'Snowdrift', w: 2, h: 1, category: 'winter' },
  { kind: 'snowballs', name: 'Snowballs', w: 1, h: 1, category: 'winter' },
  { kind: 'frozenPond', name: 'Frozen pond', w: 3, h: 2, category: 'winter' },
  { kind: 'igloo', name: 'Igloo', w: 2, h: 2, category: 'winter' },
  { kind: 'snowflakes', name: 'Falling snow', w: 2, h: 2, category: 'winter' },
];

export const STAMP_KINDS: ReadonlySet<string> = new Set(BUILTIN_STAMPS.map((s) => s.kind));
