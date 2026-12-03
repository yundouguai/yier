import * as THREE from 'three';
import type { PlayerConfig, Species } from '../constants';

export interface RideToyCakeEatRig {
  restArmGroup: THREE.Group;
  eatArmPivot: THREE.Group;
  cakeGroup: THREE.Group;
  cakeSlice1: THREE.Group;
  cakeSlice2: THREE.Group;
  mouthClosed: THREE.Mesh;
  mouthOpen: THREE.Group;
  jawPivot: THREE.Group;
  blushMeshes: THREE.Mesh[];
  normalEyes: THREE.Mesh[];
  happyEyes: THREE.Mesh[];
  eatStart: number;
  eatDur: number;
}

export interface RideToyAnim {
  root: THREE.Group;
  rockerPivot: THREE.Group;
  riderPivot: THREE.Group;
  headPivot: THREE.Group;
  phase: number;
  species: Species;
  charKey: string;
  cakeEat?: RideToyCakeEatRig;
}

export interface PetalAnim {
  m: THREE.Mesh;
  speed: number;
  sway: number;
  baseR: number;
  ang: number;
}

export interface LotusAnim {
  g: THREE.Group;
  phase: number;
}

export interface WillowAnim {
  g: THREE.Group;
  phase: number;
}

export interface MoatDuckAnim {
  g: THREE.Group;
  th: number;
  speed: number;
  rOff: number;
  bob: number;
}

export type FishSwimStyle = 'cruise' | 'burst' | 'dart' | 'hover';

export interface SwimKoiAnim {
  g: THREE.Group;
  th: number;
  speed: number;
  rOff: number;
  baseROff: number;
  phase: number;
  swimPhase: number;
  style: FishSwimStyle;
}

export interface BoatPetalParticle {
  mesh: THREE.Mesh;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotSpd: number;
  life: number;
  maxLife: number;
}

export interface BoatAnim {
  g: THREE.Group;
  th: number;
  rOff: number;
  speed: number;
  speedFactor: number;
  bob: number;
  role: 'scholar' | 'maiden';
  targetLookYaw: number;
  currentLookYaw: number;
  rowPhase: number;
  hitMesh: THREE.Mesh;
  bowLanternGrp: THREE.Group;
  bowLightMat: THREE.MeshStandardMaterial;
  lanternWaterGlow: THREE.Mesh;
  curtains: THREE.Object3D[];
  teaSteam: THREE.Mesh[];
  jadePendant?: THREE.Object3D;
  piboL?: THREE.Object3D;
  piboR?: THREE.Object3D;
  fanArm?: THREE.Object3D;
  passengerBody?: THREE.Group;
  passengerBlush?: THREE.Mesh[];
  passengerMouthW?: THREE.Object3D;
  passengerMouthOpen?: THREE.Object3D;
  interactRipple: THREE.Mesh;
  interactRippleT: number;
  petals: BoatPetalParticle[];
  hovered: boolean;
  interactUntil: number;
  interactBubbleUntil: number;
  interactText: string;
}

export type BirdFlightMode = 'soar' | 'swoop' | 'bound' | 'circle';

export type BirdSpecies = 'egret' | 'swallow' | 'kingfisher' | 'oriole' | 'robin' | 'seagull';

export type BirdPerchPhase = 'approach' | 'perch' | 'depart';

export type RabbitState =
  | 'rest'
  | 'hop'
  | 'graze'
  | 'eatCarrot'
  | 'dig'
  | 'burrow'
  | 'emerge';

export type CritterAnim =
  | {
      kind: 'rabbit';
      g: THREE.Group;
      ttl: number;
      state: RabbitState;
      rest: number;
      stateT: number;
      stateDur: number;
      hopT: number;
      hopDur: number;
      dir: number;
      phase: number;
      hopH: number;
      baseScale: number;
    }
  | {
      kind: 'bird';
      g: THREE.Group;
      ttl: number;
      from: THREE.Vector3;
      to: THREE.Vector3;
      ctrl: THREE.Vector3;
      prog: number;
      dur: number;
      flap: number;
      mode: BirdFlightMode;
      phase: number;
      circleR: number;
      circleSpeed: number;
      species?: BirdSpecies;
      perchTarget?: RideToyAnim;
      perchPhase?: BirdPerchPhase;
      perchT?: number;
      perchDur?: number;
      perchYaw?: number;
      departCtrl?: THREE.Vector3;
      departTo?: THREE.Vector3;
    }
  | {
      kind: 'fly';
      g: THREE.Group;
      ttl: number;
      seed: number;
      flap: number;
      cx: number;
      cz: number;
    }
  | {
      kind: 'fish';
      g: THREE.Group;
      ttl: number;
      prog: number;
      h: number;
    };

export interface CourtFenceHighlight {
  woodMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  active: boolean;
  pulse: boolean;
  accentHex: number;
}

export interface SpawnBirdOptions {
  species?: BirdSpecies;
  perch?: boolean;
}

export interface WorldRefs {
  waterMesh?: THREE.Mesh;
  moatTex?: THREE.CanvasTexture;
  waterNormalTex?: THREE.DataTexture;
  waterUniforms?: { uTime: { value: number }; uWaveAmp: { value: number } };
  lanternMats?: THREE.MeshStandardMaterial[];
  nightLights?: { light: THREE.PointLight; baseIntensity: number }[];
  fireflyPoints?: THREE.Points;
  fireflyMat?: THREE.PointsMaterial;
  fireflyBase?: { x: number; y: number; z: number; phase: number; speed: number; radius: number }[];
  mistGroup?: THREE.Group;
  mistMat?: THREE.MeshBasicMaterial;
  mistData?: { mesh: THREE.Mesh; ang: number; rad: number; speed: number; yBase: number; phase: number }[];
  cloudGroup?: THREE.Group;
  cloudMat?: THREE.MeshStandardMaterial;
  cloudData?: { g: THREE.Group; xBase: number; zBase: number; yBase: number; speed: number; phase: number }[];
  leafPoints?: THREE.Points;
  leafMat?: THREE.PointsMaterial;
  leafData?: { x: number; y: number; z: number; vx: number; vy: number; vz: number; phase: number }[];
  nightSkyGroup?: THREE.Group;
  starMat?: THREE.PointsMaterial;
  moonMat?: THREE.MeshBasicMaterial;
  sunriseGroup?: THREE.Group;
  sunriseDiscMat?: THREE.MeshBasicMaterial;
  sunriseHaloMesh?: THREE.Mesh;
  sunriseHaloMat?: THREE.MeshBasicMaterial;
  skyDomeMat?: THREE.ShaderMaterial;
  stage0RunEgg?: {
    group: THREE.Group;
    bubu: THREE.Group;
    yier: THREE.Group;
    honeyPot: THREE.Group;
    sweatDrops: THREE.Mesh[];
    bees: { g: THREE.Group; lw: THREE.Mesh; rw: THREE.Mesh; phase: number }[];
    hiveWorldPos: THREE.Vector3;
    treeClimbBase: THREE.Vector3;
    treeClimbTop: THREE.Vector3;
    treeTrunkWorld: THREE.Vector3;
    treeAng: number;
  };
  stage1FishEgg?: {
    group: THREE.Group;
    bubu: THREE.Group;
    bubuSeatPos: THREE.Vector3;
    bubuBankStandPos: THREE.Vector3;
    bubuFaceYaw: number;
    rodPivot: THREE.Group;
    bobber: THREE.Group;
    line: THREE.Mesh;
    linePosAttr: THREE.BufferAttribute;
    caughtFish: THREE.Group;
    caughtFishBodyMat: THREE.MeshStandardMaterial;
    giantFish: THREE.Group;
    oldBoot: THREE.Group;
    wetDrops: THREE.Mesh[];
    bubuRipple: THREE.Mesh;
    bucketPos: THREE.Vector3;
    waterSpot: THREE.Vector3;
    yier: THREE.Group;
    honeyGlob: THREE.Mesh;
    yierRipple: THREE.Mesh;
    yierAng: number;
    yierSitPos: THREE.Vector3;
    yierFaceYaw: number;
    skipStone: THREE.Mesh;
    skipRipples: THREE.Mesh[];
  };
  heartTreeNight?: {
    waveMats: THREE.MeshStandardMaterial[];
    waveHaloMats: THREE.MeshBasicMaterial[];
    baseStripMesh: THREE.Mesh;
    baseStripMat: THREE.MeshBasicMaterial;
    baseStripGlowMesh: THREE.Mesh;
    baseStripGlowMat: THREE.MeshBasicMaterial;
    plaqueMat: THREE.MeshStandardMaterial;
    wishingPlaques: { group: THREE.Group; phase: number; baseRotZ: number }[];
    heartPoints: THREE.Points;
    heartMat: THREE.PointsMaterial;
    heartBase: { x: number; y: number; z: number; phase: number; speed: number }[];
    groundHalo: THREE.Mesh;
    groundHaloMat: THREE.MeshBasicMaterial;
    spotLight: THREE.SpotLight;
    projCanvas: HTMLCanvasElement;
    projTex: THREE.CanvasTexture;
    lastProjDraw: number;
    dioramaGroup: THREE.Group;
    yierMesh: THREE.Group;
    bubuMesh: THREE.Group;
    flashLight: THREE.PointLight;
    flashHalo: THREE.Mesh;
    flashHaloMat: THREE.MeshBasicMaterial;
    timerLedMat: THREE.MeshBasicMaterial;
    camScreenMat: THREE.MeshBasicMaterial;
  };
  boardNightStrips?: {
    coreMesh: THREE.Mesh;
    coreMat: THREE.MeshBasicMaterial;
    glowMesh: THREE.Mesh;
    glowMat: THREE.MeshBasicMaterial;
  };
  waterY: number;
  rideToys: RideToyAnim[];
  planeMarks: THREE.Group[];
  courtFences: CourtFenceHighlight[];
  shopRingIndices: number[];
  shopSignSways?: { pivot: THREE.Group; phase: number }[];
  flightHoverPlanes?: {
    group: THREE.Group;
    model: THREE.Group;
    ringMat: THREE.MeshBasicMaterial;
    ringIdx: number;
    baseY: number;
    phase: number;
    curScale: number;
  }[];
  flightRouteLines?: {
    line: THREE.Line;
    mat: THREE.LineDashedMaterial;
    baseColor: number;
  }[];
  mysteryLanterns?: {
    group: THREE.Group;
    lanternBody: THREE.Group;
    shellMat: THREE.MeshStandardMaterial;
    coreMat: THREE.MeshBasicMaterial;
    qMat: THREE.MeshBasicMaterial;
    ringMat: THREE.MeshBasicMaterial;
    outerRingMat: THREE.MeshBasicMaterial;
    haloRing: THREE.Mesh;
    haloRingMat: THREE.MeshBasicMaterial;
    groundRing: THREE.Mesh;
    kind: 'good' | 'random';
    spawnAtMs: number;
    setKind: (kind: 'good' | 'random') => void;
    phase: number;
  }[];
  lotusList: LotusAnim[];
  willowDrapeList: WillowAnim[];
  petals: PetalAnim[];
  moatDucks: MoatDuckAnim[];
  swimKois: SwimKoiAnim[];
  boats: BoatAnim[];
  critters: CritterAnim[];
  moatInnerR: (th: number) => number;
  moatMid: (th: number) => number;
  moatOuterR: (th: number) => number;
  moatChannelR: (th: number, rOff: number, margin?: number) => number;
  hillH: (x: number, z: number) => number;
  spawnCritter?: (
    kind: 'rabbit' | 'bird' | 'fly' | 'fish',
    opts?: SpawnBirdOptions,
  ) => void;
  /** 新地图可挂载自定义每帧环境动画，无需修改主引擎 */
  onUpdate?: (t: number, dt: number) => void;
  /** 新地图可挂载自定义资源销毁逻辑 */
  onDispose?: () => void;
}

export type WorldBuilder = (
  scene: THREE.Scene,
  players: PlayerConfig[],
  anisotropy: number,
) => WorldRefs;

export interface BoardTileKit {
  hardwoodTex: THREE.CanvasTexture;
  tileCurbMat: THREE.MeshStandardMaterial;
  slateTrimMat: THREE.MeshStandardMaterial;
  darkenToWoodHex: (hex: number, ratio: number) => number;
  getTileTopMat: (P: PlayerConfig | null | undefined) => THREE.MeshStandardMaterial;
}

export interface WorldBuildContext {
  scene: THREE.Scene;
  players: PlayerConfig[];
  anisotropy: number;
  slotPlayer: (j: number) => PlayerConfig | undefined;
  lanternMats: THREE.MeshStandardMaterial[];
  rideToys: RideToyAnim[];
  courtFences: CourtFenceHighlight[];
  waterUniforms: { uTime: { value: number }; uWaveAmp: { value: number } };
}
