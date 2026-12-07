import type { PresentationEventQueue } from '../core/events';
import type { IAudioPort, IStoragePort, ITimePort } from '../core/ports';
import type { IRng } from '../core/rng';
import type { PlaneVisual } from '../pieces';
import type * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type {
  AiPersonality,
  CharKey,
  CameraMode,
  GamePhase,
  GiftQuestEvent,
  GraphicsQuality,
  HudEmoteEvent,
  ItemType,
  KillBannerEvent,
  LanternKind,
  LanternSpawnNotice,
  MapConfig,
  PlayerConfig,
  PlayerQuestState,
  Point2D,
  ProgressStage,
  RandomEventBannerSnapshot,
  RandomEventId,
  TimeOfDay,
  TimeOfDayPreset,
} from '../constants';
import type { CampfireRig, PlaneData, PlaneParts, buildDiceRig } from '../pieces';
import type { WorldRefs } from '../world';

export interface AnimTween {
  t0: number;
  dur: number;
  fn: (k: number) => void;
  res: () => void;
}

export interface PendingTask {
  at: number;
  fn: () => void;
}

export interface HoneyPotState {
  id: number;
  ringIdx: number;
  remainingRounds: number;
  actedPids: Set<number>;
  skipFirstTurnTick: boolean;
  placedByPid: number;
  spawnAtMs: number;
}

export interface HoneyPotMeshEntry {
  group: THREE.Group;
  potBody: THREE.Group;
  badgeSprite: THREE.Sprite;
  badgeMat: THREE.SpriteMaterial;
  ringMat: THREE.MeshBasicMaterial;
  lastRounds: number;
  phase: number;
  spawnAtMs: number;
}

export interface HoneyPotHintEntry {
  group: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  fill: THREE.Mesh;
  fillMat: THREE.MeshBasicMaterial;
  ringIdx: number;
}

export interface FireworksDiceEntry {
  mesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  shadow: THREE.Mesh;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  homeX: number;
  homeZ: number;
}

export interface FireworksDiceRig {
  group: THREE.Group;
  dice: FireworksDiceEntry[];
}

export interface FireworksState {
  targetSum: number;
  status: 'rolling' | 'success' | 'fail';
  seats: { pid: number; value: number | null; rolling: boolean; usedCake: boolean }[];
  onDone: () => void;
}

export interface ActiveGlobalEvent {
  id: RandomEventId;
  remainingRounds: number;
  isFallback: boolean;
  triggerSeq: number;
  actedPidsThisRound?: Set<number>;
  skipFirstTurnTick?: boolean;
  pendingEndInfo?: {
    actorName: string;
    actorCharKey: CharKey;
    actionLabel: string;
  };
}

export interface LanternBurstFx {
  group: THREE.Group;
  particles: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[];
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  startMs: number;
  durMs: number;
}

export interface EventFxEntry {
  group: THREE.Group;
  startMs: number;
  durMs: number;
  onUpdate: (k: number, dt: number) => void;
}

export interface BubbleSlot {
  root: HTMLDivElement;
  text: HTMLSpanElement;
  visible: boolean;
}

export interface TalentBubbleSlot {
  root: HTMLDivElement;
  text: HTMLSpanElement;
  plane: PlaneData | null;
  untilMs: number;
}

export interface Stage0RunState {
  bubuTh: number;
  yierPhase: 'climb' | 'steal' | 'climbDown' | 'run';
  yierPhaseT: number;
  yierTh: number;
  yierRunSpan: number;
  nextBubuShoutAt: number;
  bubuChatUntil: number;
  yierChatUntil: number;
  yierChatDelayAt: number;
  lastEncounterAt: number;
}

export interface Stage1FishState {
  cycleT: number;
  catchKind: 'normal' | 'giant' | 'boot';
  fishColorHex: number;
}

export interface Stage1SkipState {
  cycleT: number;
  bounces: number;
  angSpan: number;
  rFrac: number;
}

export interface DefenderMove {
  faction: PlaneData[];
  tx: number;
  tz: number;
  tyaw: number;
  stepY: number;
}

export interface ShieldHuddlePlan {
  defenderMoves: DefenderMove[];
  myX: number;
  myZ: number;
  myYaw: number;
  myStepY: number;
}

export type AiEmoteKind =
  | 'gotStomped'
  | 'gotMissiled'
  | 'stompedEnemy'
  | 'stompRevenge'
  | 'fireMissile'
  | 'useSpeedItem'
  | 'useShield'
  | 'shopPick'
  | 'goal'
  | 'reply'
  | 'preRoll'
  | 'preMove'
  | 'preStomp'
  | 'preFly'
  | 'preTakeoff'
  | 'preGoal'
  | 'watchHuman'
  | 'bystander';

export type BearReactionKind =
  | 'luckyExtra'
  | 'honeyNap'
  | 'gardenBoxItem'
  | 'gardenBoxBoot'
  | 'beeBlocked'
  | 'beeHome';

export interface EngineCtx {
  // Core Three.js / DOM
  readonly container: HTMLElement;
  readonly mapConfig: MapConfig;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly clock: THREE.Clock;
  readonly hemiLight: THREE.HemisphereLight;
  readonly sunLight: THREE.DirectionalLight;
  readonly fillLight: THREE.DirectionalLight;
  readonly world: WorldRefs;
  readonly diceRig: ReturnType<typeof buildDiceRig>;
  readonly campfireRig: CampfireRig;
  readonly pickHints: THREE.Group[];
  readonly turnArrow: THREE.Mesh;
  readonly hlRings: THREE.Mesh[];
  readonly isSoftwareGl: boolean;
  readonly anisotropy: number;
  readonly quality: GraphicsQuality;
  frameCounter: number;
  readonly shadowInterval: number;
  readonly badgeTexCache: Map<string, THREE.CanvasTexture>;
  readonly honeyBadgeTexCache: Map<number, THREE.CanvasTexture>;
  zzzTexCache: THREE.CanvasTexture | null;
  impactRingGeo: THREE.RingGeometry | null;
  impactOuterRingGeo: THREE.RingGeometry | null;
  impactSparkGeo: THREE.SphereGeometry | null;

  // Portable core services & visual binding map (P0–P2)
  readonly rng: IRng;
  readonly audio: IAudioPort;
  readonly storage: IStoragePort;
  readonly time: ITimePort;
  readonly eventQueue: PresentationEventQueue;
  readonly planeVisuals: Map<string, PlaneVisual>;

  // Mutable core state
  readonly players: PlayerConfig[];
  readonly planes: PlaneData[];
  readonly anims: AnimTween[];
  readonly pending: PendingTask[];
  readonly disposed: boolean;
  timeMs: number;
  paused: boolean;
  phase: GamePhase;
  turn: number;
  die: number | null;
  readonly twinDice: [number, number] | null;
  readonly twinDiceUsedForRoll: boolean;
  movable: { plane: PlaneData }[];
  readonly targetChoices: { plane: PlaneData; stackCount: number }[];
  deadline: number | null;
  lastSec: number;
  gameSpeed: number;
  gmNextDie: number | null;
  gmAutoPlay: boolean;
  itemBusy: boolean;
  diceHovered: boolean;

  // Time of day
  timeOfDay: TimeOfDay;
  todFrom: TimeOfDayPreset;
  todTo: TimeOfDayPreset;
  todBlend: number;
  maxDoneStage: number;
  stage4CampfireActive: boolean;
  campfireBlend: number;
  nextGlobalCakeEatAt: number;
  nextWeatherAudioAt: number;

  // Camera
  camMode: CameraMode;
  camGoalActive: boolean;
  readonly camGoalTarget: THREE.Vector3;
  readonly camGoalSpherical: THREE.Spherical;
  camFollowPlane: PlaneData | null;
  camFollowObj: THREE.Object3D | null;
  camFollowCloseup: boolean;
  camDualFocusActive: boolean;
  camUserInteracting: boolean;

  // Items, Quests, AI
  readonly shopRingSet: Set<number>;
  readonly playerItems: Record<ItemType, number>[];
  readonly playerQuests: PlayerQuestState[];
  readonly talentCharges: number[];
  readonly offenseScores: number[][];
  readonly playerTurnCount: number[];
  readonly itemLastGainedTurn: Record<ItemType, number>[];
  readonly chillSpreeActive: boolean[];
  readonly lastAiEmoteAt: number[];
  turnUsedAtkDef: boolean;
  turnUsedDef: boolean;
  armedSixDie: boolean;
  armedTwinDice: boolean;
  armedRefuel: boolean;
  refuelCarriedOver: boolean;
  pendingLanternExtraRoll: boolean;
  lastCaptureRecoilTriggered: boolean;
  pendingItemTarget: 'shield' | 'missile' | null;
  shopOffer: ItemType[] | null;
  shopDeadline: number | null;
  shopPid: number | null;
  lastShopSec: number;
  turnStompKills: number;
  turnSeq: number;
  totalCompletedTurns: number;
  latestEmote: HudEmoteEvent | null;
  emoteKeySeq: number;
  giftQuestEvent: GiftQuestEvent | null;
  giftQuestKey: number;
  giftQuestTimer: number | null;
  killBanner: KillBannerEvent | null;
  killBannerKey: number;
  killBannerTimer: number | null;

  // Lantern / Honey / Fireworks
  megaStackMissileBoostTurns: number;
  megaStackOwnerPid: number | null;
  eventStage: number;
  stageRounds: number;
  globalEventTriggerSeq: number;
  activeGlobalEvents: ActiveGlobalEvent[];
  randomEventBanner: RandomEventBannerSnapshot | null;
  randomEventBannerKey: number;
  randomEventBannerTimer: number | null;
  lanternSpawnNotice: LanternSpawnNotice | null;
  lanternSpawnNoticeKey: number;
  honeyNapSkip: Record<number, boolean>;
  honeyPots: HoneyPotState[];
  honeyPotIdSeq: number;
  readonly honeyPotMeshes: HoneyPotMeshEntry[];
  readonly honeyPotHintMeshes: HoneyPotHintEntry[];
  honeyPotDeadline: number | null;
  lastHoneyPotSec: number;
  honeyPotPlacerPid: number | null;
  honeyPotFromGm: boolean;
  honeyPotPrevPhase: GamePhase;
  honeyPotPlaceResolver: ((ringIdx: number) => void) | null;
  readonly validHoneyPotRingSet: Set<number>;
  hoveredHoneyPotRingIdx: number;
  boardLanterns: { ringIdx: number; kind: LanternKind }[];
  lanternsUnlocked: boolean;
  lastEventRoundTicked: number;
  fireworksDiceRig: FireworksDiceRig | null;
  fireworksDeadline: number | null;
  lastFireworksSec: number;
  fireworksState: FireworksState | null;
  lanternBurstFx: LanternBurstFx[];
  eventFxList: EventFxEntry[];

  // Bubbles & Story Eggs
  poemState: 'cruising' | 'slowing' | 'verse1' | 'verse2' | 'departing';
  poemTimer: number;
  poemCooldown: number;
  activePoemIdx: number;
  lastPoemIdx: number;
  readonly poemBubbles: {
    scholar: BubbleSlot;
    maiden: BubbleSlot;
  };
  readonly stage0Bubbles: {
    bubu: BubbleSlot;
    yier: BubbleSlot;
  };
  readonly talentBubbles: TalentBubbleSlot[];
  readonly openingTalentItems: Record<number, ItemType[]>;
  openingTalentsAnnounced: boolean;
  readonly stage1YierBubble: BubbleSlot | null;
  readonly photoReviewBubble: BubbleSlot | null;
  readonly stage0RunState: Stage0RunState;
  readonly stage1FishState: Stage1FishState;
  readonly stage1SkipState: Stage1SkipState;
  actionSpeechUntilMs: number;

  // Bound helpers / cross-module bridges (strictly avoiding sibling imports)
  cur(): PlayerConfig;
  isAI(): boolean;
  planesOf(pid: number): PlaneData[];
  slotPlayer(j: number): PlayerConfig | undefined;
  getAnchorPlayer(): PlayerConfig;
  posToCell(P: PlayerConfig, pos: number): Point2D;
  ringIndexOf(plane: PlaneData): number;
  cellKey(plane: PlaneData): string;
  faceTravelDir(plane: PlaneData): number;
  compareArrivalOrder(a: PlaneData, b: PlaneData): number;
  stampArrival(plane: PlaneData): void;
  getPlaneBoardScale(plane: PlaneData, stackOverride?: PlaneData[]): number;
  getStackStepY(meshScale: number): number;
  relayout(): void;
  syncShieldVisuals(): void;
  emitSnapshot(): void;
  setMsg(t: string, color?: string | null, duration?: number): void;
  after(ms: number, fn: () => void): void;
  sleep(ms: number): Promise<void>;
  tween(dur: number, fn: (k: number) => void): Promise<void>;
  getEventAnimSpeed(): number;
  sleepEvent(ms: number): Promise<void>;
  tweenEvent(dur: number, fn: (k: number) => void): Promise<void>;
  waitForActionSpeech(extraTailMs?: number): Promise<void>;
  highlight(list: { plane: PlaneData }[], ringHex?: number): void;
  clearHL(): void;
  cancelItemTarget(): void;
  doRoll(): Promise<void>;
  performMove(rawPlane: PlaneData, die: number): Promise<void>;
  pickShopItem(item: ItemType): void;
  buildTargetChoices(kind: 'shield' | 'missile', actorPid: number): { plane: PlaneData; stackCount: number }[];
  fireMissile(attackerPid: number, rawTarget: PlaneData): Promise<void>;
  captureAt(plane: PlaneData, creditPidOverride?: number): Promise<number>;
  runSameColorAndFlightForStack(plane: PlaneData, stack: PlaneData[], includeCaomeiTalent?: boolean): Promise<void>;
  disposeGeometryOnly(root: THREE.Object3D): void;
  disposeObject3D(root: THREE.Object3D): void;

  // Cross-subsystem bridges
  getHomeCameraPose(): { tx: number; ty: number; tz: number; radius: number; phi: number; theta: number };
  setCamGoal(tx: number, ty: number, tz: number, radius: number, phi: number, theta: number): void;
  syncCameraGoalPreserveAzimuth(tx: number, ty: number, tz: number, radius: number, phi: number): void;
  focusDualSwapView(a: Point2D, b: Point2D): void;
  focusTurn(): void;
  onEnterTimeOfDay(tod: TimeOfDay): void;
  syncTimeOfDay(): void;
  applyTimeOfDayLerp(k: number): void;
  showItemSplash(P: PlayerConfig, item: ItemType, detail?: string, durationMs?: number, targetPlayer?: PlayerConfig): void;
  showPieceSpeech(plane: PlaneData, text: string, durationMs?: number, waitBeforeFinish?: boolean): void;
  emitAiEmote(
    pid: number,
    kind: AiEmoteKind,
    cooldownMs?: number,
    targetName?: string,
    opts?: {
      probMult?: number;
      delayMinMs?: number;
      delayMaxMs?: number;
      requireTurnSeq?: number;
      allowFollowUp?: boolean;
      allowBystander?: boolean;
    },
  ): void;
  getProgressStage(): ProgressStage;
  pickWeightedItem(weights: Record<ItemType, number>, exclude?: Set<ItemType>): ItemType;
  isMegaStackMissileBoostActiveFor(pid: number): boolean;
  grantRandomItem(pid: number): ItemType;
  getZzzTexture(): THREE.CanvasTexture;
  getValidHoneyPotRingIndices(): number[];
  pickAiHoneyPotTile(placerPid: number, validRings: number[]): number;
  placeHoneyPotAt(ringIdx: number, placerPid: number, skipFirstTurnTick: boolean): void;
  waitForHoneyPotPlacement(placerPid: number, validRings: number[], fromGm: boolean): Promise<number>;
  resolveHoneyPotPlacement(ringIdx: number, timedOut: boolean): void;
  checkHoneyPotLanding(actorPlane: PlaneData): Promise<boolean>;
  syncHoneyPotMeshes(): void;
  syncFlightRouteVisuals(): void;
  syncBoardLanternMeshes(): void;
  addLanternBatch(kinds: LanternKind[], opts?: { fx?: boolean; notice?: boolean }): void;
  endCityFireworks(actorName: string, actorCharKey: CharKey, actionLabel?: string): void;
  showRandomEventBanner(
    id: RandomEventId,
    lanternKind: LanternKind,
    actorName: string,
    actorCharKey: CharKey,
    detailText: string,
    overrides?: { labelOverride?: string; badgeOverride?: string; actionLabel?: string; titleOverride?: string },
  ): void;
  triggerMysteryEvent(
    eventId: RandomEventId,
    lanternKind: LanternKind,
    actorPlane: PlaneData,
    actorStack: PlaneData[],
    fromGm?: boolean,
    chainDepth?: number,
  ): Promise<void>;
  spawnShieldBreak(x: number, z: number): void;
  spawnLanternBurst(x: number, z: number, kind: LanternKind): void;
  spawnBeeSwarmFx(x: number, z: number, blockedByShield: boolean): void;
  spawnBeeChaseFx(pts: Point2D[], durMs?: number): void;
  spawnHoneySplashFx(x: number, z: number): void;
  spawnGardenBoxFx(x: number, z: number, gotItem: boolean): void;
  spawnSwapArcFx(x1: number, z1: number, x2: number, z2: number): void;
  spawnWindVortexFx(x: number, z: number, hexColor: number, isBoardWide?: boolean): void;
  spawnLuckyStarFx(x: number, z: number): void;
  spawnBoardBlessingWaveFx(hexColor: number): void;
  spawnFireworksVolleyFx(): void;
  spawnBoatBlossomBurst(boatIdx: number, count: number): void;
  setBearFace(plane: PlaneData, opts: { squint?: boolean; mouthOpen?: boolean }): void;
  resetBearRig(plane: PlaneData, yaw?: number): void;
  applyGoalCheerIdle(p: PlaneData, pt: PlaneParts, t: number, baseScale: number): void;
  animateSilkRibbon(pivot: THREE.Group | undefined, phase: number, sideSign: number): void;
  applyCheekSquishDeform(
    plane: PlaneData,
    contactPlanesLocal: { nx: number; nz: number; maxProj: number }[],
    mouthVariant?: 'w' | 'open',
  ): void;
  simulateMoveOutcome(
    p: PlaneData,
    die: number,
  ): { pos: number; ringStops: number[]; jump: boolean; fly: boolean; bounced: boolean };
  aiChooseShopItem(offer: ItemType[], pid: number): ItemType;
  aiTryUseItems(): Promise<boolean>;
  aiPick(cands: { plane: PlaneData }[]): { plane: PlaneData };
  pickNextPoem(): number;
  getPoem(idx: number): { a: string; b: string };
  updatePoemBubbles(): void;
  hasGlobalEvent(id: RandomEventId): boolean;
}
