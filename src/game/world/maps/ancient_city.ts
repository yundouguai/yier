import * as THREE from 'three';
import { PlayerConfig } from '../../constants';
import { buildAtmosphereAndLighting } from '../atmosphere';
import { buildBoardRingAndPaths } from '../board-ring';
import { buildMoatBoats } from '../boats';
import {
  buildBoardNightStrips,
  buildCastleAndGates,
  buildCenterAltarAndGoal,
  buildCourtyardsAndStartPads,
} from '../buildings';
import { WATER_Y, hillH, moatChannelR, moatInnerR, moatMid, moatOuterR } from '../contract';
import { buildCrittersAndAquatic } from '../critters';
import { buildForestAndFlora, buildHeartBanyanTree } from '../decorations';
import { buildMysteryLanterns, buildRideToy, buildStage0And1Eggs } from '../props';
import { buildTerrainAndMoat } from '../terrain';
import type { CourtFenceHighlight, RideToyAnim, WorldBuildContext, WorldRefs } from '../types';

export function buildAncientWorld(
  scene: THREE.Scene,
  players: PlayerConfig[],
  anisotropy: number,
): WorldRefs {
  const slotPlayer = (j: number) => players.find((p) => p.slotId === j);
  const lanternMats: THREE.MeshStandardMaterial[] = [];
  const rideToys: RideToyAnim[] = [];
  const courtFences: CourtFenceHighlight[] = [];
  const waterUniforms = { uTime: { value: 0 }, uWaveAmp: { value: 1.0 } };

  const ctx: WorldBuildContext = {
    scene,
    players,
    anisotropy,
    slotPlayer,
    lanternMats,
    rideToys,
    courtFences,
    waterUniforms,
  };

  const { waterMesh, moatTex, waterNormalTex, lotusList } = buildTerrainAndMoat(ctx);
  const { willowDrapeList, petals } = buildForestAndFlora(ctx);
  const { skipStairGate, trimGold } = buildCastleAndGates(ctx);
  const heartTreeNight = buildHeartBanyanTree(ctx, skipStairGate, trimGold);
  const {
    kit,
    shopRingIndices,
    shopSignSways,
    flightHoverPlanes,
    flightRouteLines,
    planeMarks,
  } = buildBoardRingAndPaths(ctx, trimGold);

  buildCourtyardsAndStartPads(ctx, kit, (P, slotId) => buildRideToy(ctx, P, slotId));
  buildCenterAltarAndGoal(ctx, kit);
  const boardNightStrips = buildBoardNightStrips(ctx);

  const { critters, moatDucks, swimKois, spawnCritter } = buildCrittersAndAquatic(ctx);
  const boats = buildMoatBoats(ctx);
  const atmosphere = buildAtmosphereAndLighting(ctx);
  const { stage0RunEgg, stage1FishEgg } = buildStage0And1Eggs(ctx);
  const mysteryLanterns = buildMysteryLanterns(ctx);

  return {
    waterMesh,
    moatTex,
    waterNormalTex,
    waterUniforms,
    lanternMats,
    ...atmosphere,
    heartTreeNight,
    boardNightStrips,
    waterY: WATER_Y,
    rideToys,
    planeMarks,
    courtFences,
    shopRingIndices,
    shopSignSways,
    flightHoverPlanes,
    flightRouteLines,
    mysteryLanterns,
    lotusList,
    willowDrapeList,
    petals,
    moatDucks,
    swimKois,
    boats,
    critters,
    stage0RunEgg,
    stage1FishEgg,
    moatInnerR,
    moatMid,
    moatOuterR,
    moatChannelR,
    hillH,
    spawnCritter,
  };
}
