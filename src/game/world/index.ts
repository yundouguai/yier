import * as THREE from 'three';
import { MapId, PlayerConfig } from '../constants';
import { buildAncientWorld } from './maps/ancient_city';
import type { WorldBuilder, WorldRefs } from './types';

export * from './types';
export { buildAncientWorld } from './maps/ancient_city';

/** 多地图场景构建注册表：新增地图时只需在此登记对应 builder */
export const MAP_WORLD_BUILDERS: Record<MapId, WorldBuilder> = {
  ancient_city: buildAncientWorld,
};

export function buildWorldByMapId(
  mapId: MapId,
  scene: THREE.Scene,
  players: PlayerConfig[],
  anisotropy: number,
): WorldRefs {
  const builder = MAP_WORLD_BUILDERS[mapId] ?? buildAncientWorld;
  return builder(scene, players, anisotropy);
}
