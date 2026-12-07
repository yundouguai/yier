/**
 * 统一配置入口：
 * - Web 原型（Vite）：直接静态导入同目录 JSON；
 * - Cocos Creator 3.8.8：通过 resources.load('config/...', JsonAsset) 加载后调用 setActiveGameConfig() 注入，
 *   或由构建脚本生成纯 TS 桥接模块同步注入。
 */

import boardJson from './board.json';
import charactersJson from './characters.json';
import itemsJson from './items.json';
import lanternsJson from './lanterns.json';

import type {
  AiPersonality,
  AiPersonalityDef,
  CharKey,
  CharTalentDef,
  CharacterDef,
  ItemDef,
  ItemType,
  Point2D,
  ProgressStage,
  RandomEventDef,
  RandomEventId,
  SeatConfig,
} from '../constants';

export interface BoardConfigData {
  HOME_END: number;
  FLIGHT_FROM: number;
  FLIGHT_STEP: number;
  SEAT_ORDER: Record<number, number[]>;
  SEAT_NAMES: readonly string[];
  STACK_OFF: Point2D[];
  ORIENT: Record<number, [number, number, number]>;
  HUD_PIPS: Record<number, number[]>;
  NEUTRAL_CELL: number;
}

export interface ItemsConfigData {
  ITEM_ORDER: ItemType[];
  ITEM_DEFS: Record<ItemType, ItemDef>;
  GIFT_QUEST_ITEM_WEIGHTS: Record<ProgressStage, Record<ItemType, number>>;
  SHOP_ITEM_WEIGHTS: Record<ProgressStage, Record<ItemType, number>>;
}

export interface CharactersConfigData {
  CHARS: Record<CharKey, CharacterDef>;
  CHAR_TALENTS: Record<CharKey, CharTalentDef>;
  AI_PERSONALITY_ORDER: AiPersonality[];
  AI_PERSONALITIES: Record<AiPersonality, AiPersonalityDef>;
  DEFAULT_SEATS: SeatConfig[];
}

export interface LanternsConfigData {
  STAGE_ROUND_BUDGETS: readonly [number, number, number, number];
  STAGE_CUM_TARGETS: readonly [number, number, number, number];
  RANDOM_EVENT_ORDER: RandomEventId[];
  RANDOM_EVENT_DEFS: Record<RandomEventId, RandomEventDef>;
  STEP_EXCLUSIVE_GLOBAL_EVENTS: RandomEventId[];
}

export interface GameConfig {
  board: BoardConfigData;
  items: ItemsConfigData;
  characters: CharactersConfigData;
  lanterns: LanternsConfigData;
}

export function createDefaultGameConfig(): GameConfig {
  return {
    board: boardJson as unknown as BoardConfigData,
    items: itemsJson as unknown as ItemsConfigData,
    characters: charactersJson as unknown as CharactersConfigData,
    lanterns: lanternsJson as unknown as LanternsConfigData,
  };
}

let activeConfig: GameConfig = createDefaultGameConfig();

export function getActiveGameConfig(): GameConfig {
  return activeConfig;
}

export function setActiveGameConfig(next: GameConfig): void {
  activeConfig = next;
}

export const DEFAULT_GAME_CONFIG: GameConfig = activeConfig;

export { CONFIG_HASH, GAME_TABLES } from './generated-tables';
export type { GameTablesBundle } from './generated-tables';
