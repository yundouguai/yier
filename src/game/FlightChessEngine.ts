import { createWebAudioPort, createWebStoragePort, createWebTimePort } from './adapters';
import {
  PresentationEventQueue,
  ReplayRecorder,
  assertNever,
  compareArrivalOrder as coreCompareArrivalOrder,
  computePlanesStateHash,
  computeProgressStage as coreComputeProgressStage,
  createRng,
  planeKey,
} from './core';
import type { GameCommand, IAudioPort, IRng, IStoragePort, ITimePort, ReplayLog } from './core';
import { toPlaneState } from './pieces';
import type { PlaneVisual } from './pieces';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FONT_STACKS } from './fonts';
import {createPlayerBoardSkin,type PlayerBoardStyle} from './world/player-board-skins';
import {
  ensureAudio,
  beep,
  announceKillStreak,
  playWeatherAmbientPulse,
  setBgmStage,
  sndCap,
  sndHop,
  sndLanternEvent,
  sndRoll,
  sndWin,
  sndYourTurn,
} from './audio';
import {
  AI_PERSONALITIES,
  AI_PERSONALITY_ORDER,
  AiPersonality,
  CHARS,
  CHAR_TALENTS,
  CharKey,
  CameraMode,
  FLIGHT_FROM,
  FLIGHT_STEP,
  FireworksDiceSeatSnapshot,
  FireworksGameSnapshot,
  GiftQuestEvent,
  GameHudSnapshot,
  GamePhase,
  GraphicsQuality,
  HOME_END,
  HudEmoteEvent,
  KillBannerEvent,
  ITEM_DEFS,
  ITEM_ORDER,
  ItemTargetChoice,
  ItemType,
  LanternSpawnNotice,
  MAPS,
  MapConfig,
  MapId,
  ORIENT,
  PlayerConfig,
  PlayerKdaStats,
  PlayerQuestState,
  ProgressStage,
  Point2D,
  RING,
  RING_TILES,
  SEAT_ORDER,
  RANDOM_EVENT_DEFS,
  type ActiveGlobalEventSnapshot,
  type LanternKind,
  type RandomEventId,
  type RandomEventBannerSnapshot,
  SLOTS,
  SeatConfig,
  TimeOfDay,
  TimeOfDayPreset,
  lineOf,
  toColorHex,
} from './constants';
import {
  CampfireRig,
  DICE_REST_Y,
  HeadFaceParts,
  PlaneData,
  PlaneParts,
  buildCampfireRig,
  buildDiceRig,
  buildPickHints,
  buildPlaneMesh,
  buildToyMissileMesh,
  buildTurnArrow,
  createChibiDiceGeometry,
  makePilotPlaneModel,
  makePlaneModel,
} from './pieces';
import { WorldRefs, buildWorldByMapId } from './world';
import * as aiBrain from './engine/ai-brain';
import * as bearRig from './engine/bear-rig';
import * as cameraRig from './engine/camera-rig';
import * as effects from './engine/effects';
import * as emotes from './engine/emotes';
import * as fireworks from './engine/fireworks';
import * as gmCommands from './engine/gm-commands';
import * as honeyPot from './engine/honey-pot';
import * as huddle from './engine/huddle';
import * as lanternEvents from './engine/lantern-events';
import * as quests from './engine/quests';
import * as timeofday from './engine/timeofday';
import * as boardPieces from './engine/anim/board-pieces';
import * as crittersBoats from './engine/anim/critters-boats';
import * as fxParticles from './engine/anim/fx-particles';
import * as stage0Story from './engine/anim/stage0-story';
import * as worldLife from './engine/anim/world-life';
import type {
  ActiveGlobalEvent,
  AiEmoteKind,
  AnimTween,
  BubbleSlot,
  EngineCtx,
  EventFxEntry,
  FireworksDiceRig,
  FireworksState,
  HoneyPotHintEntry,
  HoneyPotMeshEntry,
  HoneyPotState,
  LanternBurstFx,
  PendingTask,
  ShieldHuddlePlan,
  Stage0RunState,
  Stage1FishState,
  Stage1SkipState,
  TalentBubbleSlot,
} from './engine/types';

const TIMEOUT = 30000;
const STACK_STEP_Y = 0.625;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const lerpAngle = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

const _scratchFenceColor = new THREE.Color();
const _boardHitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.12);
const _scratchBoardHit = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class FlightChessEngine {
  private readonly visualReview=import.meta.env.DEV&&new URLSearchParams(location.search).has('visualTime');
  private readonly visualReviewPhase = (() => {
    const query=new URLSearchParams(location.search),value=Number(query.get('visualFrame'));
    return this.visualReview&&query.has('visualFrame')&&Number.isFinite(value)&&value>=0?value:null;
  })();
  private reviewWorldRoots:THREE.Object3D[]=[];
  private container: HTMLElement;
  private readonly mapId: MapId;
  private readonly mapConfig: MapConfig;
  private onSnapshot: (snap: GameHudSnapshot) => void;
  private onContextLostCb?: (lost: boolean) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envRT: THREE.WebGLRenderTarget;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private timeOfDay: TimeOfDay = 'morning';
  private maxDoneStage = 0;
  private todFrom: TimeOfDayPreset;
  private todTo: TimeOfDayPreset;
  private todBlend = 1;
  private readonly ctx: EngineCtx;
  private isSoftwareGl: boolean;
  private quality: GraphicsQuality = 'high';
  private frameCounter = 0;
  private shadowInterval = 1;
  private anisotropy: number;

  // P0–P2 Portable Core Services & Visual Registry
  private readonly rng: IRng = createRng();
  private readonly audio: IAudioPort = createWebAudioPort();
  private readonly storage: IStoragePort = createWebStoragePort();
  private readonly time: ITimePort = createWebTimePort();
  private readonly eventQueue: PresentationEventQueue = new PresentationEventQueue();
  private readonly planeVisuals: Map<string, PlaneVisual> = new Map();
  private readonly replayRecorder: ReplayRecorder = new ReplayRecorder(this.rng.getSeed());

  private players: PlayerConfig[];
  private planes: PlaneData[] = [];
  private world: WorldRefs;
  private diceRig: ReturnType<typeof buildDiceRig>;
  private campfireRig: CampfireRig;
  private campfireBlend = 0;
  private stage4CampfireActive = false;
  private pickHints: THREE.Group[];
  private badgeTexCache = new Map<string, THREE.CanvasTexture>();
  private turnArrow: THREE.Mesh;
  private hlRings: THREE.Mesh[] = [];

  private phase: GamePhase = 'idle';
  private turn = 0;
  private die: number | null = null;
  private twinDice: [number, number] | null = null;
  private twinDiceUsedForRoll = false;
  private hudDieFace = 6;
  private hudDieRolling = false;
  private hudDiePopKey = 0;
  private sixChain = 0;
  private movable: { plane: PlaneData }[] = [];
  private timeMs = 0;
  private paused = false;
  private deadline: number | null = null;
  private camMode: CameraMode = 'follow';
  private camGoalActive = false;
  private camGoalTarget = new THREE.Vector3(0, 0.06, 1.15);
  private camGoalSpherical = new THREE.Spherical(16.4, 0.96, 0.18);
  private camFollowPlane: PlaneData | null = null;
  private camFollowObj: THREE.Object3D | null = null;
  private camFollowCloseup = false;
  private camDualFocusActive = false;
  private camUserInteracting = false;
  private actionSpeechUntilMs = 0;
  private winnerPid: number | null = null;
  private finishedOrder: number[] = [];
  private finishedRound: (number | null)[] = [];
  private gmNextDie: number | null = null;
  private gmAutoPlay = false;
  private gameSpeed = 1.0;
  private lastSec = -1;

  // 道具与任务系统状态
  private shopRingSet = new Set<number>();
  private playerItems: Record<ItemType, number>[] = [];
  private playerQuests: PlayerQuestState[] = [];
  private talentCharges: number[] = [];
  private lastCaptureRecoilTriggered = false;
  private playerKda: PlayerKdaStats[] = [];
  private turnUsedAtkDef = false;
  private turnUsedDef = false;
  private armedSixDie = false;
  private armedTwinDice = false;
  private armedRefuel = false;
  private refuelCarriedOver = false;
  private pendingExtraRoll = false;
  private pendingLanternExtraRoll = false;
  private lanternExtraRollActive = false;
  private suppressSixBonusThisRoll = false;
  private pendingItemTarget: 'shield' | 'missile' | null = null;
  private targetChoices: { plane: PlaneData; stackCount: number }[] = [];
  private shopOffer: ItemType[] | null = null;
  private shopDeadline: number | null = null;
  private shopPid: number | null = null;
  private shopPendingAgain = false;
  private shopPostAction: (() => Promise<void>) | null = null;
  private lastShopSec = -1;
  private itemBusy = false;

  // AI 性格、威胁/记仇系数与拟人化发言状态
  private offenseScores: number[][] = [];
  private playerTurnCount: number[] = [];
  private isBonusRollThisTurn = false;
  private itemLastGainedTurn: Record<ItemType, number>[] = [];
  private chillSpreeActive: boolean[] = [];
  private latestEmote: HudEmoteEvent | null = null;
  private giftQuestEvent: GiftQuestEvent | null = null;
  private giftQuestKey = 0;
  private giftQuestTimer: number | null = null;
  private killBanner: KillBannerEvent | null = null;
  private killBannerKey = 0;
  private killBannerTimer: number | null = null;
  private turnStompKills = 0;
  private emoteKeySeq = 0;
  private lastAiEmoteAt: number[] = [];
  private turnSeq = 0;
  private totalCompletedTurns = 0;
  private cellEnterCounter = 10;
  // 0/1 阶段早期出现 3~4 只叠叠乐过半格子时，未来 3 个回合内把其余玩家的奶油派炸弹获取率临时调高到 50%
  private megaStackMissileBoostTurns = 0;
  private megaStackOwnerPid: number | null = null;
  // 熊熊坊「问号奇遇灯笼」双维控时与状态
  private eventStage = 0;
  private stageRounds = 0;
  private globalEventTriggerSeq = 0;
  private activeGlobalEvents: {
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
  }[] = [];
  private randomEventBanner: RandomEventBannerSnapshot | null = null;
  private randomEventBannerKey = 0;
  private randomEventBannerTimer: number | null = null;
  private lanternSpawnNotice: LanternSpawnNotice | null = null;
  private lanternSpawnNoticeKey = 0;
  private honeyNapSkip: Record<number, boolean> = {};
  private honeyPots: {
    id: number;
    ringIdx: number;
    remainingRounds: number;
    actedPids: Set<number>;
    skipFirstTurnTick: boolean;
    placedByPid: number;
    spawnAtMs: number;
  }[] = [];
  private honeyPotIdSeq = 0;
  private honeyPotMeshes: {
    group: THREE.Group;
    potBody: THREE.Group;
    badgeSprite: THREE.Sprite;
    badgeMat: THREE.SpriteMaterial;
    ringMat: THREE.MeshBasicMaterial;
    lastRounds: number;
    phase: number;
    spawnAtMs: number;
  }[] = [];
  private honeyPotHintMeshes: {
    group: THREE.Group;
    ring: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    fill: THREE.Mesh;
    fillMat: THREE.MeshBasicMaterial;
    ringIdx: number;
  }[] = [];
  private honeyBadgeTexCache = new Map<number, THREE.CanvasTexture>();
  private honeyPotDeadline: number | null = null;
  private lastHoneyPotSec = -1;
  private honeyPotPlacerPid: number | null = null;
  private honeyPotFromGm = false;
  private honeyPotPrevPhase: GamePhase = 'moving';
  private honeyPotPlaceResolver: ((ringIdx: number) => void) | null = null;
  private validHoneyPotRingSet = new Set<number>();
  private hoveredHoneyPotRingIdx = -1;
  private boardLanterns: { ringIdx: number; kind: LanternKind }[] = [];
  private lanternsUnlocked = false;
  private lastEventRoundTicked = 0;
  private zzzTexCache: THREE.CanvasTexture | null = null;
  private fireworksDiceRig: {
    group: THREE.Group;
    dice: {
      mesh: THREE.Mesh;
      hitMesh: THREE.Mesh;
      shadow: THREE.Mesh;
      ring: THREE.Mesh;
      ringMat: THREE.MeshBasicMaterial;
      homeX: number;
      homeZ: number;
    }[];
  } | null = null;
  private fireworksDeadline: number | null = null;
  private lastFireworksSec = -1;
  private fireworksState: {
    targetSum: number;
    status: 'rolling' | 'success' | 'fail';
    seats: { pid: number; value: number | null; rolling: boolean; usedCake: boolean }[];
    onDone: () => void;
  } | null = null;
  private lanternBurstFx: {
    group: THREE.Group;
    particles: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[];
    ring: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    startMs: number;
    durMs: number;
  }[] = [];
  private eventFxList: {
    group: THREE.Group;
    startMs: number;
    durMs: number;
    onUpdate: (k: number, dt: number) => void;
  }[] = [];

  private message: string | null = null;
  private messageColor: string | null = null;
  private messageKey = 0;
  private msgTimer: number | null = null;
  private splashText: string | null = null;
  private splashAvatar = '🐼';
  private splashCharKey: CharKey = 'yier';
  private splashColor = '#3aa66b';
  private splashVisible = false;
  private splashItem: ItemType | null = null;
  private splashKey = 0;
  private splashIsHuman = true;
  private splashActorName: string | null = null;
  private splashDetail: string | null = null;
  private splashTargetCharKey: CharKey | null = null;
  private splashTargetName: string | null = null;
  private splashTimer: number | null = null;
  private splashRaf = 0;
  private shakeKey = 0;

  private anims: AnimTween[] = [];
  private pending: PendingTask[] = [];
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private poemState: 'cruising' | 'slowing' | 'verse1' | 'verse2' | 'departing' = 'cruising';
  private poemTimer = 0;
  private poemCooldown = 2.0;
  private activePoemIdx = 0;
  private lastPoemIdx = -1;
  private poemLayer: HTMLDivElement;
  private poemBubbles: {
    scholar: { root: HTMLDivElement; text: HTMLSpanElement; visible: boolean };
    maiden: { root: HTMLDivElement; text: HTMLSpanElement; visible: boolean };
  };
  private stage0Bubbles: {
    bubu: { root: HTMLDivElement; text: HTMLSpanElement; visible: boolean };
    yier: { root: HTMLDivElement; text: HTMLSpanElement; visible: boolean };
  };
  private talentBubbles: {
    root: HTMLDivElement;
    text: HTMLSpanElement;
    plane: PlaneData | null;
    untilMs: number;
  }[] = [];
  private openingTalentItems: Record<number, ItemType[]> = {};
  private openingTalentsAnnounced = false;
  private stage1YierBubble: { root: HTMLDivElement; text: HTMLSpanElement; visible: boolean } | null = null;
  private photoReviewBubble: { root: HTMLDivElement; text: HTMLSpanElement; visible: boolean } | null = null;
  private stage0RunState = {
    bubuTh: 0.72 + Math.PI,
    yierPhase: 'climb' as 'climb' | 'steal' | 'climbDown' | 'run',
    yierPhaseT: 0,
    yierTh: 0.72,
    yierRunSpan: 0,
    nextBubuShoutAt: 2.5,
    bubuChatUntil: 0,
    yierChatUntil: 0,
    yierChatDelayAt: -1,
    lastEncounterAt: -99,
  };
  private stage1FishState = {
    cycleT: 20.0,
    catchKind: 'normal' as 'normal' | 'giant' | 'boot',
    fishColorHex: 0xf97316,
  };
  private stage1SkipState = {
    cycleT: 28.0,
    bounces: 4,
    angSpan: -0.22,
    rFrac: 0.42,
  };

  private ray = new THREE.Raycaster();
  private ptr = new THREE.Vector2();
  private downXY: [number, number] | null = null;
  private diceHovered = false;
  private lastHoverRaycast = 0;
  private nextGlobalCakeEatAt = 24 + this.rng.next() * 18;
  private nextWeatherAudioAt = 4.5;

  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundContextLost: (e: Event) => void;
  private isContextLost = false;
  private boundContextRestored: () => void;
  private boundVisibilityChange: () => void;
  private boundControlsStart: () => void;
  private boundControlsEnd: () => void;

  constructor(
    container: HTMLElement,
    seats: SeatConfig[],
    autoStart: boolean,
    onSnapshot: (snap: GameHudSnapshot) => void,
    onContextLost?: (lost: boolean) => void,
    onReady?: () => void,
    mapId: MapId = 'ancient_city',
    quality: GraphicsQuality = 'high',
  ) {
    this.ctx = this.createEngineCtx();
    this.container = container;
    this.mapId = mapId;
    this.mapConfig = MAPS[mapId] ?? MAPS.ancient_city;
    this.todFrom = this.mapConfig.timePresets.morning;
    this.todTo = this.mapConfig.timePresets.morning;
    this.onSnapshot = onSnapshot;
    this.onContextLostCb = onContextLost;

    const chosen: SeatConfig[] = seats.filter((seat) => seat.on).slice(0, 4);
    if (!chosen.length) chosen.push({ on: true, char: 'yier', type: 'human' });
    const characters = ['yier', 'bubu', 'mocha', 'haiyan'] as const;
    while (chosen.length < 4) chosen.push({ on: true, char: characters[chosen.length], type: 'ai' });

    const slotIndices = SEAT_ORDER[chosen.length];
    const aiSeatsCount = chosen.filter((c) => c.type === 'ai').length;
    const hasExplicitTactician = chosen.some(
      (c) => c.type === 'ai' && c.personality === 'tactician',
    );
    const otherPersonalities = AI_PERSONALITY_ORDER.filter((p) => p !== 'tactician');
    for (let i = otherPersonalities.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      [otherPersonalities[i], otherPersonalities[j]] = [
        otherPersonalities[j],
        otherPersonalities[i],
      ];
    }
    const fallbackPersonalities: AiPersonality[] =
      aiSeatsCount > 0 && !hasExplicitTactician
        ? (['tactician', ...otherPersonalities.slice(0, Math.max(0, aiSeatsCount - 1))] as AiPersonality[])
        : ([...otherPersonalities, 'tactician'] as AiPersonality[]).slice(0, Math.max(1, aiSeatsCount));
    for (let i = fallbackPersonalities.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng.next() * (i + 1));
      [fallbackPersonalities[i], fallbackPersonalities[j]] = [
        fallbackPersonalities[j],
        fallbackPersonalities[i],
      ];
    }

    let aiSlotCounter = 0;
    this.players = chosen.map((c, i) => ({
      ...CHARS[c.char],
      type: c.type,
      personality:
        c.type === 'ai'
          ? (c.personality ?? fallbackPersonalities[aiSlotCounter++ % fallbackPersonalities.length])
          : undefined,
      ...this.getSlot(slotIndices[i]),
    }));
    // 兜底保证至少 1 位 AI 为精算型
    const aiPlayers = this.players.filter((pl) => pl.type === 'ai');
    if (aiPlayers.length > 0 && !aiPlayers.some((pl) => pl.personality === 'tactician')) {
      aiPlayers[Math.floor(this.rng.next() * aiPlayers.length)].personality = 'tactician';
    }
    this.offenseScores = this.players.map(() => this.players.map(() => 0));
    this.playerTurnCount = this.players.map(() => 0);
    this.finishedRound = this.players.map(() => null);
    this.itemLastGainedTurn = this.players.map(() => ({
      sixDie: -99,
      twinDice: -99,
      refuel: -99,
      shield: -99,
      missile: -99,
    }));
    this.chillSpreeActive = this.players.map(() => false);
    this.lastAiEmoteAt = this.players.map(() => -9999);

    this.isSoftwareGl = detectSoftwareGl();
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    const maxDpr = this.isSoftwareGl ? 1 : this.quality === 'low' ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.mapConfig.timePresets.morning.exposure;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type =
      this.quality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowInterval = this.quality === 'low' ? 4 : this.quality === 'medium' ? 2 : 1;
    }
    this.container.appendChild(this.renderer.domElement);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.anisotropy = this.quality === 'high' ? maxAniso : this.quality === 'medium' ? Math.min(8, maxAniso) : Math.min(4, maxAniso);

    this.scene = new THREE.Scene();
    const initTod = this.mapConfig.timePresets.morning;
    this.scene.background = new THREE.Color(initTod.skyBgHex);
    this.scene.fog = new THREE.Fog(initTod.fogHex, initTod.fogNear, initTod.fogFar);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = initTod.envIntensity;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const portrait = () => window.innerHeight > window.innerWidth;
    this.camera = new THREE.PerspectiveCamera(
      portrait() ? 54 : 47,
      window.innerWidth / window.innerHeight,
      0.1,
      140,
    );
    this.fitOrientation();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    cameraRig.initCameraPose(this.ctx);

    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = false;
    this.controls.rotateSpeed = 0.78;
    this.controls.zoomSpeed = 0.9;
    this.controls.panSpeed = 0.75;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 38;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = 1.24;

    if (new URLSearchParams(window.location.search).has('closeup')) {
      this.camera.position.set(14.6, 1.5, 14.6);
      this.controls.target.set(11.5, 0.5, 11.5);
      this.controls.minDistance = 2;
    }

    // Lighting rig (driven by Time-of-Day presets: morning -> noon -> afternoon -> evening)
    this.hemiLight = new THREE.HemisphereLight(
      initTod.hemiSkyHex,
      initTod.hemiGroundHex,
      initTod.hemiIntensity,
    );
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight(
      initTod.sunColorHex,
      initTod.sunIntensity,
    );
    this.sunLight.position.set(...initTod.sunPosition);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowDim = this.quality === 'high' ? 2048 : this.quality === 'medium' ? 1024 : 512;
    this.sunLight.shadow.mapSize.set(shadowDim, shadowDim);
    this.sunLight.shadow.camera.left = -13;
    this.sunLight.shadow.camera.right = 13;
    this.sunLight.shadow.camera.top = 13;
    this.sunLight.shadow.camera.bottom = -13;
    this.sunLight.shadow.bias = -0.0004;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(initTod.fillColorHex, initTod.fillIntensity);
    this.fillLight.position.set(-9, 8, -6);
    this.scene.add(this.fillLight);

    // World & Pieces
    const randomBeforeReview=Math.random;
    const beforeReviewRoots=new Set(this.scene.children);
    const reviewLayout=import.meta.env.DEV&&new URLSearchParams(window.location.search).has('visualTime');
    if(reviewLayout){let seed=123456789;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);}
    try {this.world = buildWorldByMapId(this.mapId, this.scene, this.players, this.anisotropy);}
    finally {Math.random=randomBeforeReview;}
    if(reviewLayout)this.reviewWorldRoots=this.scene.children.filter(root=>!beforeReviewRoots.has(root));
    this.applyQualitySettings();
    this.applyTimeOfDayLerp(1);
    if (this.world.boats[1]) this.world.boats[1].g.visible = false;
    this.shopRingSet = new Set(this.world.shopRingIndices);
    this.playerItems = this.players.map(() => ({
      sixDie: 0,
      twinDice: 0,
      refuel: 0,
      shield: 0,
      missile: 0,
    }));
    this.talentCharges = this.players.map((P) => CHAR_TALENTS[P.key].maxCharges);
    this.players.forEach((P, pid) => {
      if (P.key === 'xiangyu') {
        const granted: ItemType[] = [];
        for (let k = 0; k < 2; k++) {
          const it = ITEM_ORDER[Math.floor(this.rng.next() * ITEM_ORDER.length)];
          this.playerItems[pid][it] = (this.playerItems[pid][it] ?? 0) + 1;
          granted.push(it);
        }
        this.openingTalentItems[pid] = granted;
      }
    });
    this.playerQuests = this.players.map(() => ({
      roll1: 0,
      roll2: 0,
      stomped: 0,
    }));
    this.playerKda = this.players.map(() => ({
      stomps: 0,
      stomped: 0,
      shieldBreaks: 0,
    }));
    this.diceRig = buildDiceRig(this.scene, this.anisotropy);
    this.campfireRig = buildCampfireRig(this.scene);
    this.pickHints = buildPickHints(this.scene, this.anisotropy);
    this.turnArrow = buildTurnArrow(this.scene);
    honeyPot.initHoneyPotMeshes(this.ctx);
    fireworks.initFireworksDiceRig(this.ctx);

    // 游船对诗浮层气泡
    this.poemLayer = document.createElement('div');
    this.poemLayer.style.position = 'absolute';
    this.poemLayer.style.inset = '0';
    this.poemLayer.style.pointerEvents = 'none';
    this.poemLayer.style.overflow = 'hidden';
    this.poemLayer.style.zIndex = '6';
    this.container.appendChild(this.poemLayer);

    const makePoemBubble = (label: string, accent: string) => {
      const root = document.createElement('div');
      root.style.position = 'absolute';
      root.style.left = '0px';
      root.style.top = '0px';
      root.style.transform = 'translate3d(-9999px, -9999px, 0)';
      root.style.opacity = '0';
      root.style.transition = 'opacity 0.42s ease';
      root.style.pointerEvents = 'none';
      root.style.display = 'flex';
      root.style.flexDirection = 'column';
      root.style.alignItems = 'center';
      root.style.willChange = 'transform, opacity';

      const card = document.createElement('div');
      card.style.background = 'rgba(253, 249, 240, 0.94)';
      card.style.border = `1.5px solid ${accent}`;
      card.style.borderRadius = '10px';
      card.style.padding = '5px 11px';
      card.style.boxShadow = '0 6px 18px rgba(34, 24, 16, 0.16)';
      card.style.backdropFilter = 'blur(4px)';
      card.style.whiteSpace = 'nowrap';
      card.style.display = 'flex';
      card.style.flexDirection = 'column';
      card.style.alignItems = 'center';
      card.style.gap = '2px';

      const text = document.createElement('span');
      text.style.fontSize = '13px';
      text.style.fontWeight = '600';
      text.style.letterSpacing = '0.06em';
      text.style.color = '#2b241d';
      text.style.fontFamily = FONT_STACKS.calligraphy;

      const tail = document.createElement('div');
      tail.style.width = '8px';
      tail.style.height = '8px';
      tail.style.background = 'rgba(253, 249, 240, 0.94)';
      tail.style.borderRight = `1.5px solid ${accent}`;
      tail.style.borderBottom = `1.5px solid ${accent}`;
      tail.style.transform = 'rotate(45deg)';
      tail.style.marginTop = '-5px';

      if (label) {
        const speaker = document.createElement('span');
        speaker.textContent = label;
        speaker.style.fontSize = '10px';
        speaker.style.fontWeight = '700';
        speaker.style.letterSpacing = '0.08em';
        speaker.style.color = accent;
        card.appendChild(speaker);
      }
      card.appendChild(text);
      root.appendChild(card);
      root.appendChild(tail);
      this.poemLayer.appendChild(root);
      return { root, text, visible: false };
    };

    this.poemBubbles = {
      scholar: makePoemBubble('', '#2e6f6d'),
      maiden: makePoemBubble('', '#b85c6b'),
    };
    this.stage0Bubbles = {
      bubu: makePoemBubble('', '#2563eb'),
      yier: makePoemBubble('', '#d97706'),
    };
    this.talentBubbles = this.players.map((P) => {
      const b = makePoemBubble('', P.uiColor);
      return { root: b.root, text: b.text, plane: null, untilMs: 0 };
    });
    this.stage1YierBubble = makePoemBubble('', '#e11d48');
    this.stage1YierBubble.text.textContent = '好大的锦鲤！';
    this.photoReviewBubble = makePoemBubble('', '#ec4899');

    this.players.forEach((P, pid) => {
      for (let i = 0; i < 4; i++) {
        const mesh = buildPlaneMesh(P, this.anisotropy);
        const data: PlaneData = {
          pid,
          idx: i,
          pos: P.key === 'yier' && i === 0 ? 0 : -1,
          animating: false,
          phase: pid * 1.3 + i * 0.95,
          shielded: false,
          stompCount: 0,
          honeySleep: false,
          shieldMesh: mesh.userData.shieldMesh as THREE.Group | undefined,
          mesh,
        };
        mesh.userData.plane = data;
        this.planes.push(data);
        this.scene.add(mesh);
      }
    });

    // Schedule critters (governed by time-of-day ecological habits)
    this.scheduleCritter('rabbit', 4000);
    this.scheduleCritter('bird', 4500);
    this.scheduleCritter('fly', 2500);
    this.scheduleCritter('fish', 4500);

    // Pre-warm shaders（临时显形所有延迟显示物体，避免对局中首次出现时主线程编译着色器卡顿）
    if (!this.isSoftwareGl) {
      const hiddenObjs: THREE.Object3D[] = [];
      this.scene.traverse((obj) => {
        if (!obj.visible) {
          hiddenObjs.push(obj);
          obj.visible = true;
        }
      });
      this.renderer.compile(this.scene, this.camera);
      for (let i = 0; i < hiddenObjs.length; i++) {
        hiddenObjs[i].visible = false;
      }
    }

    // Events
    this.boundResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.fitOrientation();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    this.boundPointerDown = (e: PointerEvent) => {
      this.downXY = [e.clientX, e.clientY];
      ensureAudio();
    };
    this.boundPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - this.lastHoverRaycast < 40) return;
      this.lastHoverRaycast = now;
      if (this.paused || this.itemBusy) {
        this.renderer.domElement.style.cursor = 'default';
        this.diceHovered = false;
        return;
      }
      this.ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.ptr.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this.ray.setFromCamera(this.ptr, this.camera);
      let hit = false;
      this.diceHovered = false;
      const placerIsHuman =
        this.honeyPotPlacerPid !== null &&
        this.players[this.honeyPotPlacerPid]?.type === 'human';
      if (this.phase === 'honeyPotPlace' && placerIsHuman) {
        const hitPt = this.ray.ray.intersectPlane(_boardHitPlane, _scratchBoardHit);
        const rIdx = hitPt ? honeyPot.pickRingTileAtXZ(hitPt.x, hitPt.z) : -1;
        if (rIdx >= 0 && this.validHoneyPotRingSet.has(rIdx)) {
          this.hoveredHoneyPotRingIdx = rIdx;
          hit = true;
        } else {
          this.hoveredHoneyPotRingIdx = -1;
        }
      } else if (
        this.phase === 'fireworksGame' &&
        this.fireworksState?.status === 'rolling' &&
        this.fireworksDiceRig
      ) {
        this.hoveredHoneyPotRingIdx = -1;
        for (const s of this.fireworksState.seats) {
          if (s.value !== null || s.rolling || this.players[s.pid]?.type !== 'human') continue;
          const fd = this.fireworksDiceRig.dice[s.pid];
          if (fd && this.ray.intersectObject(fd.hitMesh).length > 0) {
            hit = true;
            break;
          }
        }
      } else if (this.phase === 'awaitRoll' && !this.isAI() && this.pendingItemTarget !== null) {
        this.hoveredHoneyPotRingIdx = -1;
        this.diceHovered = this.ray.intersectObject(this.diceRig.diceHitMesh).length > 0;
        hit =
          this.diceHovered ||
          this.targetChoices.some(
            (c) => this.ray.intersectObject(c.plane.mesh, true).length > 0,
          );
      } else if (this.phase === 'awaitRoll' && !this.isAI()) {
        this.hoveredHoneyPotRingIdx = -1;
        this.diceHovered = this.ray.intersectObject(this.diceRig.diceHitMesh).length > 0;
        hit = this.diceHovered;
      } else if (this.phase === 'awaitMove') {
        this.hoveredHoneyPotRingIdx = -1;
        hit = this.movable.some(
          (c) => this.ray.intersectObject(c.plane.mesh, true).length > 0,
        );
      } else {
        this.hoveredHoneyPotRingIdx = -1;
      }
      const boats = this.world.boats;
      for (const b of boats) b.hovered = false;
      if (!hit && boats.length > 0) {
        for (const b of boats) {
          if (!b.g.visible) continue;
          if (this.ray.intersectObject(b.hitMesh, false).length > 0) {
            b.hovered = true;
            hit = true;
            break;
          }
        }
      }
      this.renderer.domElement.style.cursor = hit ? 'pointer' : 'default';
    };
    this.boundPointerUp = (e: PointerEvent) => {
      if (!this.downXY) return;
      const moved = Math.hypot(e.clientX - this.downXY[0], e.clientY - this.downXY[1]);
      this.downXY = null;
      if (moved > 8 || this.paused || this.itemBusy) return;
      this.ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.ptr.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this.ray.setFromCamera(this.ptr, this.camera);

      const placerIsHuman =
        this.honeyPotPlacerPid !== null &&
        this.players[this.honeyPotPlacerPid]?.type === 'human';
      if (this.phase === 'honeyPotPlace' && placerIsHuman) {
        const hitPt = this.ray.ray.intersectPlane(_boardHitPlane, _scratchBoardHit);
        const rIdx = hitPt ? honeyPot.pickRingTileAtXZ(hitPt.x, hitPt.z) : -1;
        if (rIdx >= 0 && this.validHoneyPotRingSet.has(rIdx)) {
          ensureAudio();
          this.resolveHoneyPotPlacement(rIdx, false);
        }
        return;
      }

      if (
        this.phase === 'fireworksGame' &&
        this.fireworksState?.status === 'rolling' &&
        this.fireworksDiceRig
      ) {
        for (const s of this.fireworksState.seats) {
          if (s.value !== null || s.rolling || this.players[s.pid]?.type !== 'human') continue;
          const fd = this.fireworksDiceRig.dice[s.pid];
          if (fd && this.ray.intersectObject(fd.hitMesh).length > 0) {
            ensureAudio();
            this.rollFireworksSeat(s.pid, false);
            return;
          }
        }
        return;
      }

      if (this.phase === 'awaitRoll' && !this.isAI() && this.pendingItemTarget !== null) {
        if (this.ray.intersectObject(this.diceRig.diceHitMesh).length > 0) {
          this.cancelItemTarget();
          void this.triggerActionPod();
          return;
        }
        const hits = this.ray.intersectObjects(
          this.planes.map((p) => p.mesh),
          true,
        );
        if (hits.length) {
          let o: THREE.Object3D | null = hits[0].object;
          while (o && !o.userData.plane) o = o.parent;
          if (o) {
            const clicked = o.userData.plane as PlaneData;
            const resolved = this.resolveBottomOfStack(clicked);
            if (this.targetChoices.some((c) => c.plane === resolved || c.plane === clicked)) {
              const target = this.targetChoices.some((c) => c.plane === resolved)
                ? resolved
                : clicked;
              this.pickItemTarget(target.pid, target.idx);
              return;
            }
          }
        }
        return;
      }

      if (
        this.phase === 'awaitRoll' &&
        !this.isAI() &&
        this.ray.intersectObject(this.diceRig.diceHitMesh).length
      ) {
        this.doRoll();
        return;
      }
      if (this.phase === 'awaitMove' && !this.isAI()) {
        const hits = this.ray.intersectObjects(
          this.planes.map((p) => p.mesh),
          true,
        );
        if (hits.length) {
          let o: THREE.Object3D | null = hits[0].object;
          while (o && !o.userData.plane) o = o.parent;
          if (o) {
            const clicked = o.userData.plane as PlaneData;
            const resolved = this.resolveBottomOfStack(clicked);
            if (this.movable.some((c) => c.plane === resolved)) {
              this.performMove(resolved, this.die!);
              return;
            } else if (this.movable.some((c) => c.plane === clicked)) {
              this.performMove(clicked, this.die!);
              return;
            }
          }
        }
      }
      if (this.world.boats.length > 0) {
        for (let bi = 0; bi < this.world.boats.length; bi++) {
          const b = this.world.boats[bi];
          if (!b.g.visible) continue;
          if (this.ray.intersectObject(b.hitMesh, false).length > 0) {
            this.triggerBoatInteraction(bi);
            return;
          }
        }
      }
    };
    this.boundContextLost = (e: Event) => {
      e.preventDefault();
      this.isContextLost = true;
      this.onContextLostCb?.(true);
    };
    this.boundContextRestored = () => {
      this.isContextLost = false;
      this.restoreGpuResources();
      this.onContextLostCb?.(false);
    };
    this.boundVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !this.disposed) {
        // 丢弃后台挂起期间累积的巨大时间差，防止动画/小动物/贴图 UV 瞬移
        this.clock.getDelta();
        if (!this.isContextLost) {
          this.renderer.shadowMap.needsUpdate = true;
          this.renderer.render(this.scene, this.camera);
        }
      }
    };
    this.boundControlsStart = () => {
      this.camUserInteracting = true;
      this.camGoalActive = false;
      this.camFollowPlane = null;
      this.camFollowObj = null;
      this.camFollowCloseup = false;
    };
    this.boundControlsEnd = () => {
      this.camUserInteracting = false;
    };

    window.addEventListener('resize', this.boundResize);
    document.addEventListener('visibilitychange', this.boundVisibilityChange);
    this.controls.addEventListener('start', this.boundControlsStart);
    this.controls.addEventListener('end', this.boundControlsEnd);
    this.renderer.domElement.addEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.boundContextRestored,
    );

    this.relayout();
    this.emitSnapshot();
    if (autoStart) {
      this.beginRollPhase(false);
      this.triggerOpeningTalentBubbles();
    }
    this.renderer.render(this.scene, this.camera);
    this.startLoop();
    if (onReady) {
      requestAnimationFrame(() => {
        if (!this.disposed) onReady();
      });
    }
  }

  public startMatch(): void {
    if (this.disposed || this.phase !== 'idle') return;
    this.eventStage = 0;
    this.stageRounds = 0;
    setBgmStage(0);
    this.beginRollPhase(false);
    this.triggerOpeningTalentBubbles();
  }

  private showPieceSpeech(
    plane: PlaneData,
    text: string,
    durationMs = 3000,
    waitBeforeFinish = true,
  ): void {
    emotes.showPieceSpeech(this.ctx, plane, text, durationMs, waitBeforeFinish);
  }

  private triggerOpeningTalentBubbles(): void {
    emotes.triggerOpeningTalentBubbles(this.ctx);
  }

  private pickNextPoem(): number {
    return emotes.pickNextPoem(this.ctx);
  }

  private getPoem(idx: number): { a: string; b: string } {
    return emotes.getPoem(idx);
  }

  private getSlot(slotId: number) {
    return SLOTS[slotId];
  }

  private fitOrientation(): void {
    const portrait = window.innerHeight > window.innerWidth;
    this.camera.fov = portrait ? 54 : 47;
    if (this.scene.fog instanceof THREE.Fog) {
      const curTod = this.mapConfig.timePresets[this.timeOfDay];
      this.scene.fog.near = curTod.fogNear + (portrait ? 4 : 0);
      this.scene.fog.far = curTod.fogFar + (portrait ? 8 : 0);
    }
    this.camera.updateProjectionMatrix();
  }

  private getAnchorPlayer(): PlayerConfig {
    return this.players.find((p) => p.type === 'human') ?? this.players[0];
  }

  private getHomeCameraPose() {
    return cameraRig.getHomeCameraPose(this.ctx);
  }

  private setCamGoal(
    tx: number,
    ty: number,
    tz: number,
    radius: number,
    phi: number,
    theta: number,
  ): void {
    cameraRig.setCamGoal(this.ctx, tx, ty, tz, radius, phi, theta);
  }

  private focusDualSwapView(a: Point2D, b: Point2D): void {
    cameraRig.focusDualSwapView(this.ctx, a, b);
  }

  private scheduleCritter(kind: 'rabbit' | 'bird' | 'fly' | 'fish', delay: number): void {
    this.after(delay, () => {
      if (this.disposed) return;
      const maxCritters = this.quality === 'high' ? 8 : this.quality === 'medium' ? 5 : 3;
      const tod = this.timeOfDay;
      // 兔子：晨昏与夜间活跃，中午烈日躲回洞里午睡
      // 蝴蝶：喜阳日行，清晨/中午/下午活跃，夜晚栖息消失
      // 飞鸟/海鸥：仅中午与下午允许海鸥落到布布头上的彩蛋
      const allowed =
        kind === 'rabbit'
          ? tod !== 'noon'
          : kind === 'fly'
            ? tod !== 'evening'
            : true;
      if (allowed && this.mapConfig.enableCritterSpawns && this.world.critters.length < maxCritters) {
        if (kind === 'bird') {
          // 阶段 3 及之后天上飞鸟出现概率降低 50%
          if (this.maxDoneStage < 3 || this.rng.next() < 0.5) {
            const allowSeagullPerch = tod === 'noon' || tod === 'afternoon';
            this.world.spawnCritter?.('bird', { perch: allowSeagullPerch ? undefined : false });
          }
        } else {
          this.world.spawnCritter?.(kind);
        }
      }
      const nextDelay = kind === 'bird' ? rnd(6100, 13300) : rnd(5500, 12000);
      this.scheduleCritter(kind, nextDelay);
    });
  }

  private after(ms: number, fn: () => void): void {
    this.pending.push({ at: this.timeMs + ms, fn });
  }

  private sleep(ms: number): Promise<void> {
    const scaled = Math.max(16, ms / this.gameSpeed);
    return new Promise((r) => this.after(scaled, r));
  }

  private tween(dur: number, fn: (k: number) => void): Promise<void> {
    const scaled = Math.max(16, dur / this.gameSpeed);
    return new Promise((res) => this.anims.push({ t0: this.timeMs, dur: scaled, fn, res }));
  }

  private getEventAnimSpeed(): number {
    // 奇遇演出作为高光时刻，最高只微幅加速到 1.2x，避免倍速/后期加速下一闪而过看不清
    return Math.min(1.2, Math.max(0.95, this.gameSpeed * 0.78));
  }

  private sleepEvent(ms: number): Promise<void> {
    const scaled = Math.max(16, ms / this.getEventAnimSpeed());
    return new Promise((r) => this.after(scaled, r));
  }

  private tweenEvent(dur: number, fn: (k: number) => void): Promise<void> {
    const scaled = Math.max(16, dur / this.getEventAnimSpeed());
    return new Promise((res) => this.anims.push({ t0: this.timeMs, dur: scaled, fn, res }));
  }

  private sleepRaw(ms: number): Promise<void> {
    const scaled = Math.max(16, ms);
    return new Promise((r) => this.after(scaled, r));
  }

  private async waitForActionSpeech(extraTailMs = 160): Promise<void> {
    if (this.disposed) return;
    const rem = this.actionSpeechUntilMs - this.timeMs;
    if (rem > 0) {
      await this.sleepRaw(rem + extraTailMs);
    }
  }

  private cur(): PlayerConfig {
    return this.players[this.turn];
  }

  private isAI(): boolean {
    return this.cur().type === 'ai';
  }

  private planesOf(pid: number): PlaneData[] {
    return this.planes.filter((p) => p.pid === pid);
  }

  private slotPlayer(j: number): PlayerConfig | undefined {
    return this.players.find((P) => P.slotId === j);
  }

  private setMsg(t: string, color?: string | null, duration = 3200): void {
    this.message = t;
    this.messageColor = color ?? (this.cur() ? this.cur().uiColor : null);
    this.messageKey++;
    this.emitSnapshot();
    if (this.msgTimer !== null) window.clearTimeout(this.msgTimer);
    if (duration > 0) {
      this.msgTimer = window.setTimeout(() => {
        if (this.disposed) return;
        this.message = null;
        this.emitSnapshot();
      }, duration);
    }
  }

  private showTurnSplash(P: PlayerConfig, isBonus = false): void {
    if (P.type !== 'human') return;
    this.splashAvatar = P.species === 'panda' ? '🐼' : '🐻';
    this.splashCharKey = P.key;
    this.splashText = isBonus ? `再掷一次！${P.name}` : `轮到你啦！${P.name}`;
    this.splashColor = P.uiColor;
    this.splashItem = null;
    this.splashActorName = null;
    this.splashDetail = null;
    this.splashTargetCharKey = null;
    this.splashTargetName = null;
    this.splashIsHuman = P.type === 'human';
    this.splashVisible = true;
    this.emitSnapshot();
    cancelAnimationFrame(this.splashRaf);
    if (this.splashTimer !== null) window.clearTimeout(this.splashTimer);
    this.splashRaf = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.splashTimer = window.setTimeout(() => {
        if (this.disposed) return;
        this.splashVisible = false;
        this.emitSnapshot();
      }, 2000);
    });
  }

  private showTurnEndSplash(P: PlayerConfig, text: string, durationMs = 2100): void {
    if (P.type !== 'human') return;
    this.splashAvatar = P.species === 'panda' ? '🐼' : '🐻';
    this.splashCharKey = P.key;
    this.splashText = text;
    this.splashColor = P.uiColor;
    this.splashItem = null;
    this.splashActorName = null;
    this.splashDetail = null;
    this.splashTargetCharKey = null;
    this.splashTargetName = null;
    this.splashIsHuman = true;
    this.splashVisible = true;
    this.emitSnapshot();
    cancelAnimationFrame(this.splashRaf);
    if (this.splashTimer !== null) window.clearTimeout(this.splashTimer);
    this.splashRaf = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.splashTimer = window.setTimeout(() => {
        if (this.disposed) return;
        this.splashVisible = false;
        this.emitSnapshot();
      }, durationMs);
    });
  }

  private showShopSplash(
    P: PlayerConfig,
    item: ItemType,
    durationMs = 2400,
  ): void {
    const def = ITEM_DEFS[item];
    this.splashAvatar = P.species === 'panda' ? '🐼' : '🐻';
    this.splashCharKey = P.key;
    this.splashText = `🏪 ${P.name} 购买了「${def.name}」· ${def.shortEffect}`;
    this.splashColor = def.accentColor;
    this.splashItem = null;
    this.splashActorName = null;
    this.splashDetail = null;
    this.splashTargetCharKey = null;
    this.splashTargetName = null;
    this.splashKey++;
    this.splashIsHuman = P.type === 'human';
    this.splashVisible = true;
    this.emitSnapshot();
    cancelAnimationFrame(this.splashRaf);
    if (this.splashTimer !== null) window.clearTimeout(this.splashTimer);
    this.splashRaf = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.splashTimer = window.setTimeout(() => {
        if (this.disposed) return;
        this.splashVisible = false;
        this.splashItem = null;
        this.emitSnapshot();
      }, P.type !== 'human' ? durationMs + 2000 : durationMs);
    });
  }

  private showItemSplash(
    P: PlayerConfig,
    item: ItemType,
    detail?: string,
    durationMs = 3600,
    targetPlayer?: PlayerConfig,
  ): void {
    const def = ITEM_DEFS[item];
    this.splashAvatar = P.species === 'panda' ? '🐼' : '🐻';
    this.splashCharKey = P.key;
    this.splashActorName = P.name;
    this.splashDetail = detail ?? def.shortEffect;
    this.splashTargetCharKey = targetPlayer ? targetPlayer.key : null;
    this.splashTargetName = targetPlayer ? targetPlayer.name : null;
    this.splashText = item === 'shield' ? '香布布~香布布~浑身香香的布布~' : `${P.name} 使用「${def.name}」· ${detail ?? def.shortEffect}`;
    this.splashColor = def.accentColor;
    this.splashItem = item;
    this.splashKey++;
    this.splashIsHuman = P.type === 'human';
    this.splashVisible = true;
    this.emitSnapshot();
    cancelAnimationFrame(this.splashRaf);
    if (this.splashTimer !== null) window.clearTimeout(this.splashTimer);
    this.splashRaf = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.splashTimer = window.setTimeout(() => {
        if (this.disposed) return;
        this.splashVisible = false;
        this.splashItem = null;
        this.splashActorName = null;
        this.splashDetail = null;
        this.splashTargetCharKey = null;
        this.splashTargetName = null;
        this.emitSnapshot();
      }, P.type !== 'human' ? durationMs + 2000 : durationMs);
    });
  }

  private recordTurnKillStreak(killerPid: number, addedKills: number): void {
    quests.recordTurnKillStreak(this.ctx, killerPid, addedKills);
  }

  private triggerShake(): void {
    this.shakeKey++;
    this.emitSnapshot();
  }

  private emitSnapshot(): void {
    const P = this.cur();
    const showTimer =
      this.deadline !== null &&
      !this.paused &&
      !this.isAI() &&
      (this.phase === 'awaitRoll' || this.phase === 'awaitMove');
    const secondsLeft = showTimer
      ? Math.max(0, Math.ceil((this.deadline! - this.timeMs) / 1000))
      : null;
    const shopSecondsLeft =
      this.phase === 'shopChoice' && this.shopDeadline !== null && !this.paused
        ? Math.max(0, Math.ceil((this.shopDeadline - this.timeMs) / 1000))
        : null;
    const honeyPotSecondsLeft =
      this.phase === 'honeyPotPlace' && this.honeyPotDeadline !== null && !this.paused
        ? Math.max(0, Math.ceil((this.honeyPotDeadline - this.timeMs) / 1000))
        : null;
    const fireworksSecondsLeft =
      this.phase === 'fireworksGame' && this.fireworksDeadline !== null && !this.paused
        ? Math.max(0, Math.ceil((this.fireworksDeadline - this.timeMs) / 1000))
        : null;

    this.diceRig.diceHint.visible =
      !this.stage4CampfireActive &&
      this.phase === 'awaitRoll' &&
      !this.isAI() &&
      this.pendingItemTarget === null &&
      !this.itemBusy;
    this.world.courtFences.forEach((cf, j) => {
      const pl = this.slotPlayer(j);
      const on = !!pl && this.turn === this.players.indexOf(pl) && this.phase !== 'over';
      cf.active = on;
      cf.pulse = on && pl?.type === 'human';
      if (on && pl) {
        const accentMap: Record<string, number> = {
          yier: 0x16c77a,
          caomei: 0xf0485b,
          xiangyu: 0x9368e8,
          bubu: 0xe88d24,
          mocha: 0x6ab82e,
          haiyan: 0x2898e0,
        };
        const accent = accentMap[pl.key] ?? pl.color;
        cf.accentHex = accent;
        _scratchFenceColor.setHex(accent);
        cf.woodMat.color.setHex(0xbdb9b1).lerp(_scratchFenceColor, 0.78);
        cf.woodMat.emissive.setHex(accent);
        cf.trimMat.color.setHex(accent);
        cf.trimMat.emissive.setHex(accent);
        cf.capMat.color.setHex(0xfffdf5).lerp(_scratchFenceColor, 0.55);
        cf.capMat.emissive.setHex(accent);
      } else {
        cf.woodMat.color.setHex(0xbdb9b1);
        cf.woodMat.emissiveIntensity = 0;
        cf.trimMat.color.setHex(0xa29f98);
        cf.trimMat.emissiveIntensity = 0;
        cf.capMat.color.setHex(0xd4d0c8);
        cf.capMat.emissiveIntensity = 0;
      }
    });

    const fireworksSnapshot: FireworksGameSnapshot | null = this.fireworksState
      ? {
          targetSum: this.fireworksState.targetSum,
          totalSum: this.fireworksState.seats.reduce((acc, s) => acc + (s.value ?? 0), 0),
          secondsLeft: fireworksSecondsLeft,
          status: this.fireworksState.status,
          seats: this.fireworksState.seats.map((s): FireworksDiceSeatSnapshot => {
            const pl = this.players[s.pid];
            return {
              pid: s.pid,
              charKey: pl.key,
              name: pl.name,
              uiColor: pl.uiColor,
              isHuman: pl.type === 'human',
              value: s.value,
              rolling: s.rolling,
              usedCake: s.usedCake,
              cakeCount: this.playerItems[s.pid]?.sixDie ?? 0,
            };
          }),
        }
      : null;

    this.onSnapshot({
      mapId: this.mapId,
      timeOfDay: this.timeOfDay,
      phase: this.phase,
      turn: this.turn,
      roundNumber: Math.max(1, ...this.playerTurnCount),
      die: this.die,
      twinDice: this.twinDice,
      hudDieFace: this.hudDieFace,
      hudDieRolling: this.hudDieRolling,
      hudDiePopKey: this.hudDiePopKey,
      sixChain: this.sixChain,
      movableCount: this.movable.length,
      paused: this.paused,
      camMode: this.camMode,
      secondsLeft,
      message: this.message,
      messageColor: this.messageColor,
      messageKey: this.messageKey,
      latestEmote: this.latestEmote,
      splashText: this.splashText,
      splashAvatar: this.splashAvatar,
      splashCharKey: this.splashCharKey,
      splashColor: this.splashColor,
      splashVisible: this.splashVisible,
      splashItem: this.splashItem,
      splashKey: this.splashKey,
      splashIsHuman: this.splashIsHuman,
      splashActorName: this.splashActorName,
      splashDetail: this.splashDetail,
      splashTargetCharKey: this.splashTargetCharKey,
      splashTargetName: this.splashTargetName,
      shakeKey: this.shakeKey,
      winnerPid: this.winnerPid,
      rankings: this.getRankings(),
      gmDie: this.gmNextDie,
      gmAutoPlay: this.gmAutoPlay,
      gameSpeed: this.gameSpeed,
      turnUsedAtkDef: this.turnUsedAtkDef,
      turnUsedDef: this.turnUsedDef,
      armedSixDie: this.armedSixDie,
      armedTwinDice: this.armedTwinDice,
      armedRefuel: this.armedRefuel,
      lanternExtraRoll: this.lanternExtraRollActive,
      pendingItemTarget: this.pendingItemTarget,
      targetChoices: this.targetChoices.map((tc): ItemTargetChoice => {
        const owner = this.players[tc.plane.pid];
        return {
          pid: tc.plane.pid,
          idx: tc.plane.idx,
          ownerName: owner.name,
          ownerColor: owner.uiColor,
          pos: tc.plane.pos,
          shielded: tc.plane.shielded,
          stackCount: tc.stackCount,
        };
      }),
      shopOffer: this.shopOffer,
      shopSecondsLeft,
      shopPid: this.shopPid,
      honeyPotSecondsLeft,
      honeyPotCount: this.honeyPots.length,
      fireworksGame: fireworksSnapshot,
      giftQuestEvent: this.giftQuestEvent,
      killBanner: this.killBanner,
      activeGlobalEvent:
        this.activeGlobalEvents.length > 0
          ? (() => {
              const latest = this.activeGlobalEvents[this.activeGlobalEvents.length - 1];
              const def = RANDOM_EVENT_DEFS[latest.id];
              return {
                id: latest.id,
                name: def.name,
                icon: def.icon,
                shortDesc: def.shortDesc,
                remainingRounds: latest.remainingRounds,
                isFallback: latest.isFallback,
                theme: def.theme,
                accentColor: def.accentColor,
                triggerSeq: latest.triggerSeq,
              };
            })()
          : null,
      activeGlobalEvents: this.activeGlobalEvents.map((ev): ActiveGlobalEventSnapshot => {
        const def = RANDOM_EVENT_DEFS[ev.id];
        return {
          id: ev.id,
          name: def.name,
          icon: def.icon,
          shortDesc: def.shortDesc,
          remainingRounds: ev.remainingRounds,
          isFallback: ev.isFallback,
          theme: def.theme,
          accentColor: def.accentColor,
          triggerSeq: ev.triggerSeq,
        };
      }),
      randomEventBanner: this.randomEventBanner,
      lanternSpawnNotice: this.lanternSpawnNotice,
      players: this.players.map((pl, i) => {
        return {
          charKey: pl.key,
          name: pl.name,
          species: pl.species,
          type: pl.type,
          colorHex: toColorHex(pl.color),
          uiColor: pl.uiColor,
          doneCount: this.planesOf(i).filter((p) => p.pos === HOME_END).length,
          finishRank: this.getFinishRank(i),
          active: this.turn === i && this.phase !== 'over' && P !== undefined,
          items: { ...this.playerItems[i] },
          quest: { ...this.playerQuests[i] },
          talentCharges: this.talentCharges[i] ?? 0,
          personalBuffs: this.honeyNapSkip[i]
            ? [
                {
                  id: 'honeyNap' as RandomEventId,
                  icon: RANDOM_EVENT_DEFS.honeyNap.icon,
                  name: '蜂蜜醉昏昏',
                  detail: '下回合跳过投骰子',
                  accentColor: RANDOM_EVENT_DEFS.honeyNap.accentColor,
                },
              ]
            : [],
          kda: { ...this.playerKda[i] },
        };
      }),
    });
  }

  /* ================= Item & Quest Helpers ================= */
  private compareArrivalOrder(a: PlaneData, b: PlaneData): number {
    return (a.enteredSeq ?? a.idx) - (b.enteredSeq ?? b.idx) || a.idx - b.idx;
  }

  private stampArrival(plane: PlaneData): void {
    plane.enteredSeq = ++this.cellEnterCounter;
  }

  private resolveBottomOfStack(plane: PlaneData): PlaneData {
    if (plane.pos < 1 || plane.pos >= HOME_END) return plane;
    const sameStack = this.planes
      .filter((p) => p.pid === plane.pid && p.pos === plane.pos)
      .sort((a, b) => this.compareArrivalOrder(a, b));
    return sameStack[0] ?? plane;
  }

  private syncShieldVisuals(): void {
    for (const p of this.planes) {
      if (!p.shieldMesh) continue;
      if (!p.shielded || p.pos < 0 || p.pos >= HOME_END) {
        p.shieldMesh.visible = false;
        continue;
      }
      if (p.pos === 0) {
        // 起点台每只带盾小熊保持各自独立泡泡罩，由片元着色器自动裁切内部重叠并融合成一体肥皂泡
        p.shieldMesh.visible = true;
        continue;
      } else if (p.pos >= 1) {
        // 仅在双方均已落地（或同组一起飞行且物理重叠）时合并泡泡罩，避免起跳前提前合并/变大
        const stack = this.planes
          .filter(
            (q) =>
              q.pid === p.pid &&
              q.pos === p.pos &&
              q.animating === p.animating &&
              Math.hypot(q.mesh.position.x - p.mesh.position.x, q.mesh.position.z - p.mesh.position.z) < 0.35,
          )
          .sort((a, b) => this.compareArrivalOrder(a, b));
        const firstShielded = stack.find((q) => q.shielded);
        if (firstShielded && firstShielded !== p) {
          p.shielded = false;
          p.shieldMesh.visible = false;
          continue;
        }
      }
      p.shieldMesh.visible = true;
    }
  }

  private spawnShieldBreak(x: number, z: number): void {
    effects.spawnShieldBreak(this.ctx, x, z);
  }

  private spawnMochaRecoilFx(x: number, z: number): void {
    effects.spawnMochaRecoilFx(this.ctx, x, z);
  }

  private getProgressStage(): ProgressStage {
    return lanternEvents.getProgressStage(this.ctx);
  }

  private pickWeightedItem(
    weights: Record<ItemType, number>,
    exclude?: Set<ItemType>,
  ): ItemType {
    return lanternEvents.pickWeightedItem(weights, exclude);
  }

  private updateMegaStackMissileBoost(justEndedPid: number): void {
    lanternEvents.updateMegaStackMissileBoost(this.ctx, justEndedPid);
  }

  private isMegaStackMissileBoostActiveFor(pid: number): boolean {
    return lanternEvents.isMegaStackMissileBoostActiveFor(this.ctx, pid);
  }

  private hasGlobalEvent(id: RandomEventId): boolean {
    return lanternEvents.hasGlobalEvent(this.ctx, id);
  }

  private syncFlightRouteVisuals(): void {
    lanternEvents.syncFlightRouteVisuals(this.ctx);
  }

  private syncBoardLanternMeshes(): void {
    lanternEvents.syncBoardLanternMeshes(this.ctx);
  }

  private initHoneyPotMeshes(): void {
    honeyPot.initHoneyPotMeshes(this.ctx);
  }

  private syncHoneyPotMeshes(): void {
    honeyPot.syncHoneyPotMeshes(this.ctx);
  }

  private syncHoneyPotTileHighlights(): void {
    honeyPot.syncHoneyPotTileHighlights(this.ctx);
  }

  private pickRingTileAtXZ(x: number, z: number): number {
    return honeyPot.pickRingTileAtXZ(x, z);
  }

  private getValidHoneyPotRingIndices(): number[] {
    return honeyPot.getValidHoneyPotRingIndices(this.ctx);
  }

  private pickAiHoneyPotTile(placerPid: number, validRings: number[]): number {
    return honeyPot.pickAiHoneyPotTile(this.ctx, placerPid, validRings);
  }

  private placeHoneyPotAt(ringIdx: number, placerPid: number, skipFirstTurnTick: boolean): void {
    honeyPot.placeHoneyPotAt(this.ctx, ringIdx, placerPid, skipFirstTurnTick);
  }

  private waitForHoneyPotPlacement(
    placerPid: number,
    validRings: number[],
    fromGm: boolean,
  ): Promise<number> {
    return honeyPot.waitForHoneyPotPlacement(this.ctx, placerPid, validRings, fromGm);
  }

  private resolveHoneyPotPlacement(ringIdx: number, timedOut: boolean): void {
    honeyPot.resolveHoneyPotPlacement(this.ctx, ringIdx, timedOut);
  }

  private checkHoneyPotLanding(actorPlane: PlaneData): Promise<boolean> {
    return honeyPot.checkHoneyPotLanding(this.ctx, actorPlane);
  }

  private addLanternBatch(
    kinds: LanternKind[],
    opts?: { fx?: boolean; notice?: boolean },
  ): void {
    lanternEvents.addLanternBatch(this.ctx, kinds, opts);
  }

  private tickRoundEventPacing(): boolean {
    return lanternEvents.tickRoundEventPacing(this.ctx);
  }

  private getZzzTexture(): THREE.CanvasTexture {
    return fireworks.getZzzTexture(this.ctx);
  }

  private initFireworksDiceRig(): void {
    fireworks.initFireworksDiceRig(this.ctx);
  }

  private startFireworksCoopGame(onDone: () => void): void {
    fireworks.startFireworksCoopGame(this.ctx, onDone);
  }

  public rollFireworksSeat(pid: number, useCake = false): void {
    fireworks.rollFireworksSeat(this.ctx, pid, useCake);
  }

  public gmTriggerFireworksGame(): void {
    fireworks.gmTriggerFireworksGame(this.ctx);
  }

  private endCityFireworks(
    actorName: string,
    actorCharKey: CharKey,
    actionLabel = '冲线破局',
  ): void {
    fireworks.endCityFireworks(this.ctx, actorName, actorCharKey, actionLabel);
  }

  private showRandomEventBanner(
    id: RandomEventId,
    lanternKind: LanternKind,
    actorName: string,
    actorCharKey: CharKey,
    detailText: string,
    overrides?: {
      labelOverride?: string;
      badgeOverride?: string;
      actionLabel?: string;
      titleOverride?: string;
    },
  ): void {
    lanternEvents.showRandomEventBanner(this.ctx, id, lanternKind, actorName, actorCharKey, detailText, overrides);
  }

  private spawnLanternBurst(x: number, z: number, kind: LanternKind): void {
    effects.spawnLanternBurst(this.ctx, x, z, kind);
  }

  private spawnBeeSwarmFx(x: number, z: number, blockedByShield: boolean): void {
    effects.spawnBeeSwarmFx(this.ctx, x, z, blockedByShield);
  }

  private spawnBeeChaseFx(pts: Point2D[], durMs = 1750): void {
    effects.spawnBeeChaseFx(this.ctx, pts, durMs);
  }

  private spawnHoneySplashFx(x: number, z: number): void {
    effects.spawnHoneySplashFx(this.ctx, x, z);
  }

  private spawnGardenBoxFx(x: number, z: number, gotItem: boolean): void {
    effects.spawnGardenBoxFx(this.ctx, x, z, gotItem);
  }

  private spawnSwapArcFx(x1: number, z1: number, x2: number, z2: number): void {
    effects.spawnSwapArcFx(this.ctx, x1, z1, x2, z2);
  }

  private spawnWindVortexFx(x: number, z: number, hexColor: number, isBoardWide = false): void {
    effects.spawnWindVortexFx(this.ctx, x, z, hexColor, isBoardWide);
  }

  private spawnLuckyStarFx(x: number, z: number): void {
    effects.spawnLuckyStarFx(this.ctx, x, z);
  }

  private spawnBoardBlessingWaveFx(hexColor: number): void {
    effects.spawnBoardBlessingWaveFx(this.ctx, hexColor);
  }

  private spawnFireworksVolleyFx(): void {
    effects.spawnFireworksVolleyFx(this.ctx);
  }

  private setBearFace(plane: PlaneData, opts: { squint?: boolean; mouthOpen?: boolean }): void {
    bearRig.setBearFace(plane, opts);
  }

  private resetBearRig(plane: PlaneData, yaw?: number): void {
    bearRig.resetBearRig(plane, yaw);
  }

  private triggerMysteryEvent(
    eventId: RandomEventId,
    lanternKind: LanternKind,
    actorPlane: PlaneData,
    actorStack: PlaneData[],
    fromGm = false,
    chainDepth = 0,
  ): Promise<void> {
    return lanternEvents.triggerMysteryEvent(this.ctx, eventId, lanternKind, actorPlane, actorStack, fromGm, chainDepth);
  }

  private checkMysteryLanternLanding(
    actorPlane: PlaneData,
    actorStack: PlaneData[],
    chainDepth = 0,
  ): Promise<boolean> {
    return lanternEvents.checkMysteryLanternLanding(this.ctx, actorPlane, actorStack, chainDepth);
  }

  public gmTriggerRandomEvent(eventId: RandomEventId): void {
    gmCommands.gmTriggerRandomEvent(this.ctx, eventId);
  }

  public gmRespawnLanterns(): void {
    gmCommands.gmRespawnLanterns(this.ctx);
  }

  public gmSpawnLanternAhead(kind: LanternKind, stepsAhead = 1): void {
    gmCommands.gmSpawnLanternAhead(this.ctx, kind, stepsAhead);
  }

  public gmClearRandomEvent(): void {
    gmCommands.gmClearRandomEvent(this.ctx);
  }

  private pickUniqueShopOffer(pid?: number): ItemType[] {
    return quests.pickUniqueShopOffer(this.ctx, pid);
  }

  private grantItem(pid: number, item: ItemType): void {
    quests.grantItem(this.ctx, pid, item);
  }

  private grantRandomItem(pid: number): ItemType {
    return quests.grantRandomItem(this.ctx, pid);
  }

  private recordRollQuest(pid: number, faces: number[]): void {
    quests.recordRollQuest(this.ctx, pid, faces);
  }

  private recordStompQuest(victimPid: number, count = 1): void {
    quests.recordStompQuest(this.ctx, victimPid, count);
  }

  private buildTargetChoices(kind: 'shield' | 'missile', actorPid: number): { plane: PlaneData; stackCount: number }[] {
    const seen = new Set<string>();
    const result: { plane: PlaneData; stackCount: number }[] = [];

    if (kind === 'shield') {
      const myPlanes = this.planesOf(actorPid)
        .filter((p) => p.pos >= 0 && p.pos < HOME_END)
        .sort((a, b) => a.idx - b.idx);
      for (const p of myPlanes) {
        if (p.pos === 0) {
          if (p.shielded) continue;
          result.push({ plane: p, stackCount: 1 });
        } else {
          const key = `${p.pid}-${p.pos}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const stack = myPlanes.filter((q) => q.pos === p.pos);
          if (stack.some((q) => q.shielded)) continue;
          result.push({ plane: stack[0], stackCount: stack.length });
        }
      }
    } else {
      const enemies = this.planes
        .filter((p) => p.pid !== actorPid && p.pos >= 1 && p.pos <= 55)
        .sort((a, b) => a.pid - b.pid || a.idx - b.idx);
      for (const p of enemies) {
        const key = `${p.pid}-${p.pos}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const stack = enemies.filter((q) => q.pid === p.pid && q.pos === p.pos);
        result.push({ plane: stack[0], stackCount: stack.length });
      }
    }
    return result;
  }

  /* ================= AI Personality, Threat Coeff & Chat ================= */
  private computeEnemyBoardThreat(me: number, enemyPid: number): number {
    return aiBrain.computeEnemyBoardThreat(this.ctx, me, enemyPid);
  }

  private computeThreatCoeff(me: number, enemyPid: number): number {
    return aiBrain.computeThreatCoeff(this.ctx, me, enemyPid);
  }

  private getTopThreatPid(pid: number): number {
    return aiBrain.getTopThreatPid(this.ctx, pid);
  }

  private recordOffense(victimPid: number, attackerPid: number, amount: number): void {
    quests.recordOffense(this.ctx, victimPid, attackerPid, amount);
  }

  private onRetaliationSuccess(me: number, enemyPid: number, method: 'stomp' | 'missile'): void {
    quests.onRetaliationSuccess(this.ctx, me, enemyPid, method);
  }

  private fireAiEmoteNow(
    pid: number,
    text: string,
    cooldownMs = 2200,
    ignoreCooldown = false,
  ): boolean {
    return emotes.fireAiEmoteNow(this.ctx, pid, text, cooldownMs, ignoreCooldown);
  }

  private emitAiEmote(
    pid: number,
    kind: AiEmoteKind,
    cooldownMs = 2600,
    targetName?: string,
    opts?: {
      probMult?: number;
      delayMinMs?: number;
      delayMaxMs?: number;
      requireTurnSeq?: number;
      allowFollowUp?: boolean;
      allowBystander?: boolean;
    },
  ): void {
    emotes.emitAiEmote(this.ctx, pid, kind, cooldownMs, targetName, opts);
  }

  public reactToHumanEmote(senderPid: number): void {
    emotes.reactToHumanEmote(this.ctx, senderPid);
  }

  private aiChooseShopItem(offer: ItemType[], pid: number): ItemType {
    return aiBrain.aiChooseShopItem(this.ctx, offer, pid);
  }

  private attachCreamSplat(plane: PlaneData, durationMs = 3000): void {
    effects.attachCreamSplat(this.ctx, plane, durationMs);
  }

  private async fireMissile(attackerPid: number, rawTarget: PlaneData): Promise<void> {
    const target = this.resolveBottomOfStack(rawTarget);
    const P = this.players[attackerPid];
    const T = this.players[target.pid];
    const targetStack = this.planesOf(target.pid).filter(
      (p) => p.pos === target.pos && p.pos >= 1 && p.pos <= 55,
    );
    if (!targetStack.length) return;

    this.itemBusy = true;
    this.pendingItemTarget = null;
    this.targetChoices = [];
    this.clearHL();
    this.emitSnapshot();

    const rocket = buildToyMissileMesh();
    const startVec = new THREE.Vector3(P.court[0] * 0.55, 1.4, P.court[1] * 0.55);
    const tc = this.posToCell(T, target.pos);
    const endVec = new THREE.Vector3(tc[0], 0.45, tc[1]);
    const midVec = startVec.clone().lerp(endVec, 0.5);
    midVec.y = Math.max(startVec.y, endVec.y) + 3.4;

    const curve = new THREE.QuadraticBezierCurve3(startVec, midVec, endVec);
    rocket.position.copy(startVec);
    this.scene.add(rocket);

    // 自动跟随视角下特写锁定被炸小熊并全程跟随
    if (this.camMode === 'follow' && !this.camUserInteracting) {
      this.camFollowPlane = target;
      this.camFollowObj = target.mesh;
      this.camFollowCloseup = true;
    }

    this.setMsg(`🚀 ${P.name} 向 ${T.name} 发射了奶油派炸弹！`, P.uiColor);
    this.showItemSplash(P, 'missile', '锁定', 3600, T);
    await this.sleep(1000);
    if (this.disposed) {
      this.scene.remove(rocket);
      this.disposeObject3D(rocket);
      this.camFollowPlane = null;
      this.camFollowObj = null;
      this.camFollowCloseup = false;
      this.itemBusy = false;
      return;
    }
    if (P.type === 'ai') {
      const hadGrudge = (this.offenseScores[attackerPid]?.[target.pid] ?? 0) >= 0.95;
      this.emitAiEmote(
        attackerPid,
        hadGrudge && P.personality === 'vengeful' ? 'stompRevenge' : 'fireMissile',
        1800,
        T.name,
        { probMult: 1.15, delayMinMs: 450, delayMaxMs: 2100 },
      );
    }
    beep(460, 0.16, 'sawtooth', 0.12);

    const tmpPos = new THREE.Vector3();
    const tmpNext = new THREE.Vector3();
    const flame = rocket.userData.flame as THREE.Mesh | undefined;
    await this.tween(920, (k) => {
      curve.getPoint(k, tmpPos);
      curve.getPoint(Math.min(1, k + 0.02), tmpNext);
      rocket.position.copy(tmpPos);
      rocket.lookAt(tmpNext);
      if (flame) {
        const flick = 0.85 + Math.sin(k * 45) * 0.28;
        flame.scale.set(1, flick, 1);
      }
    });

    this.scene.remove(rocket);
    rocket.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat.dispose());
      }
    });
    if (this.disposed) {
      this.camFollowPlane = null;
      this.camFollowObj = null;
      this.camFollowCloseup = false;
      this.itemBusy = false;
      return;
    }

    const shieldedCarrier = targetStack.find((p) => p.shielded);
    if (shieldedCarrier) {
      targetStack.forEach((p) => (p.shielded = false));
      if (this.playerKda[attackerPid]) this.playerKda[attackerPid].shieldBreaks += 1;
      this.syncShieldVisuals();
      this.spawnShieldBreak(tc[0], tc[1]);
      this.triggerShake();
      beep(640, 0.16, 'triangle', 0.15);
      this.setMsg(`🫧 ${T.name} 的软绵绵泡泡罩成功抵挡了奶油派炸弹！`, T.uiColor);
      this.recordOffense(target.pid, attackerPid, 0.4);
      if (T.type === 'ai') {
        this.emitAiEmote(target.pid, 'gotMissiled', 1800, P.name, {
          probMult: 1.1,
          delayMinMs: 950,
          delayMaxMs: 3400,
        });
      }
      await this.sleep(450);
    } else {
      sndCap();
      this.spawnImpact(tc[0], tc[1]);
      this.triggerShake();
      this.recordOffense(target.pid, attackerPid, 0.85);
      if (T.type === 'ai') {
        this.emitAiEmote(target.pid, 'gotMissiled', 1600, P.name, {
          probMult: 1.3,
          delayMinMs: 1100,
          delayMaxMs: 3900,
          allowBystander: true,
        });
      }
      const fromPos = target.pos;
      const stepsBack = Math.min(6, Math.max(0, fromPos));
      if (stepsBack > 0) {
        const finalPos = Math.max(0, fromPos - 6);
        this.setMsg(`🥧 命中！${T.name} 的小熊被奶油派糊了一头，后退 ${stepsBack} 格！`, P.uiColor);
        targetStack.forEach((p) => {
          p.pos = finalPos;
          p.animating = true;
          this.attachCreamSplat(p, 4200);
        });
        const c = this.posToCell(T, finalPos);
        const yaw = this.faceTravelDir(target);
        const baseCount = this.planes.filter(
          (q) => !targetStack.includes(q) && q.pid === target.pid && q.pos === finalPos,
        ).length;

        await Promise.all(
          targetStack.map((p, i) => {
            const m = p.mesh;
            const pt = m.userData.parts as PlaneParts;
            const sx = m.position.x;
            const sy = m.position.y;
            const sz = m.position.z;
            const syaw = m.rotation.y;
            const landY = 0.12 + (baseCount + i) * STACK_STEP_Y;
            return this.tween(640, (k) => {
              const ease = 1 - Math.pow(1 - k, 1.8);
              m.position.x = THREE.MathUtils.lerp(sx, c[0], ease);
              m.position.z = THREE.MathUtils.lerp(sz, c[1], ease);
              m.position.y = THREE.MathUtils.lerp(sy, landY, ease) + Math.sin(k * Math.PI) * 2.15;
              m.rotation.y = lerpAngle(syaw, yaw, ease);
              pt.animRoot.rotation.x = -k * Math.PI * 2;
              pt.animRoot.rotation.z = Math.sin(k * Math.PI * 3) * 0.42;
              pt.leftArm.rotation.z = 1.45;
              pt.rightArm.rotation.z = -1.45;
              pt.leftFoot.rotation.x = Math.sin(k * Math.PI * 6) * 0.6;
              pt.rightFoot.rotation.x = -Math.sin(k * Math.PI * 6) * 0.6;
            }).then(() => {
              m.position.set(c[0], landY, c[1]);
              m.rotation.set(0, yaw, 0);
              m.userData.stackBaseX = c[0];
              m.userData.stackBaseY = landY;
              m.userData.stackBaseZ = c[1];
              m.userData.stackBaseYaw = yaw;
              m.userData.stackIdx = baseCount + i;
              m.userData.stackTotal = baseCount + targetStack.length;
              pt.animRoot.rotation.set(0, 0, 0);
              pt.leftArm.rotation.set(0, 0, 0);
              pt.rightArm.rotation.set(0, 0, 0);
              pt.leftFoot.rotation.set(0, 0, 0);
              pt.rightFoot.rotation.set(0, 0, 0);
              p.animating = false;
            });
          }),
        );
        if (this.disposed) {
          this.itemBusy = false;
          return;
        }
        this.spawnImpact(c[0], c[1]);
        // 击退落点若有其他玩家棋子，触发踩踏/破盾效果，战绩归属发射炸弹的攻击方
        await this.captureAt(target, attackerPid);
        if (!this.disposed && target.pos >= 1 && target.pos <= 50) {
          await this.checkHoneyPotLanding(target);
          if (!this.disposed && target.pos >= 1 && target.pos <= 50) {
            await this.checkMysteryLanternLanding(
              target,
              this.planesOf(target.pid).filter((q) => q.pos === target.pos && !q.animating),
            );
          }
        }
      } else {
        targetStack.forEach((p) => {
          this.attachCreamSplat(p, 4200);
        });
        this.setMsg(`🥧 奶油派命中 ${T.name}（已在第 1 格，糊了一头奶油啦~）`, P.uiColor);
      }
      this.onRetaliationSuccess(attackerPid, target.pid, 'missile');
    }

    this.relayout();
    this.syncShieldVisuals();
    if (this.camFollowPlane === target && this.camFollowCloseup) {
      await this.sleep(650);
      if (this.camFollowPlane === target) {
        this.camFollowPlane = null;
        this.camFollowObj = null;
        this.camFollowCloseup = false;
        if (!this.disposed && this.camMode === 'follow' && !this.camUserInteracting) {
          this.focusTurn();
        }
      }
    }
    this.itemBusy = false;
    this.emitSnapshot();
  }

  private aiTryUseItems(): Promise<boolean> {
    return aiBrain.aiTryUseItems(this.ctx);
  }

  /* ================= Public User Actions ================= */
  public triggerActionPod(): void {
    if (this.paused || this.disposed || this.itemBusy) return;
    ensureAudio();
    if (this.phase === 'awaitRoll' && !this.isAI()) {
      if (this.pendingItemTarget !== null) {
        this.cancelItemTarget();
      }
      this.doRoll();
    } else if (
      this.phase === 'awaitMove' &&
      !this.isAI() &&
      this.movable.length === 1 &&
      this.die !== null
    ) {
      this.performMove(this.movable[0].plane, this.die);
    }
  }

  public pickMovableIndex(idx: number): void {
    if (this.paused || this.disposed || this.itemBusy) return;
    if (this.phase === 'awaitMove' && !this.isAI() && this.die !== null) {
      const target = this.movable.find((m) => m.plane.idx === idx) ?? this.movable[idx];
      if (target) {
        ensureAudio();
        this.performMove(target.plane, this.die);
      }
    }
  }

  public useItem(type: ItemType): void {
    this.eventQueue.emit({ type: 'ITEM_USED', pid: this.turn, item: type });
    if (this.paused || this.disposed || this.itemBusy) return;
    if (this.phase !== 'awaitRoll' || this.isAI()) return;
    const inv = this.playerItems[this.turn];
    if (!inv || inv[type] <= 0) return;
    const def = ITEM_DEFS[type];

    if (type === 'shield') {
      if (this.turnUsedDef) {
        this.setMsg('🫧 下回合再洗香香~');
        return;
      }
    } else if (this.turnUsedAtkDef) {
      this.setMsg('🍰 已经吃不下啦~');
      return;
    }

    ensureAudio();

    if (type === 'sixDie' || type === 'twinDice' || type === 'refuel') {
      const alreadySelected =
        (type === 'sixDie' && this.armedSixDie) ||
        (type === 'twinDice' && this.armedTwinDice) ||
        (type === 'refuel' && this.armedRefuel && !this.refuelCarriedOver);
      this.armedSixDie = false;
      this.armedTwinDice = false;
      if (!this.refuelCarriedOver) this.armedRefuel = false;
      this.pendingItemTarget = null;
      this.targetChoices = [];
      this.clearHL();
      if (!alreadySelected) {
        if (type === 'sixDie') this.armedSixDie = true;
        if (type === 'twinDice') this.armedTwinDice = true;
        if (type === 'refuel') this.armedRefuel = true;
      }
      beep(alreadySelected ? 480 : 660, 0.08, 'triangle', 0.11);
      this.emitSnapshot();
      return;
    }

    if (type === 'shield' || type === 'missile') {
      if (type === 'missile') {
        this.armedSixDie = false;
        this.armedTwinDice = false;
        if (!this.refuelCarriedOver) this.armedRefuel = false;
      }
      if (this.pendingItemTarget === type) {
        this.cancelItemTarget();
        return;
      }
      const choices = this.buildTargetChoices(type, this.turn);
      if (choices.length === 0) {
        this.setMsg(
          type === 'shield'
            ? '🫧 场上暂无可套泡泡罩的己方小熊（不可叠加）'
            : '🥧 场上暂无可丢奶油派的敌方小熊（起点与终点除外）',
        );
        return;
      }
      this.pendingItemTarget = type;
      this.targetChoices = choices;
      this.highlight(
        choices.map((c) => ({ plane: c.plane })),
        type === 'shield' ? 0x2b8bd4 : 0xef4444,
      );
      this.setMsg(
        type === 'shield'
          ? '🫧 请点选场上己方小熊套上软绵绵泡泡罩'
          : '🥧 请点选场上敌方小熊丢出奶油派炸弹',
      );
      this.emitSnapshot();
    }
  }

  public cancelItemTarget(): void {
    if (this.pendingItemTarget === null) return;
    this.pendingItemTarget = null;
    this.targetChoices = [];
    this.clearHL();
    this.message = null;
    if (this.msgTimer !== null) window.clearTimeout(this.msgTimer);
    this.emitSnapshot();
  }

  public pickItemTarget(pid: number, idx: number): void {
    if (this.paused || this.disposed || this.itemBusy) return;
    if (this.phase !== 'awaitRoll' || this.isAI() || !this.pendingItemTarget) return;
    const match = this.targetChoices.find(
      (c) => c.plane.pid === pid && c.plane.idx === idx,
    );
    if (!match) return;

    ensureAudio();
    const kind = this.pendingItemTarget;
    const inv = this.playerItems[this.turn];

    if (kind === 'shield') {
      if (inv.shield <= 0 || this.turnUsedDef) return;
      inv.shield -= 1;
      match.plane.shielded = true;
      this.turnUsedDef = true;
      this.pendingItemTarget = null;
      this.targetChoices = [];
      this.clearHL();
      this.syncShieldVisuals();
      const cPos = this.posToCell(this.players[pid], match.plane.pos);
      this.spawnShieldBreak(cPos[0], cPos[1]);
      beep(740, 0.12, 'triangle', 0.14);
      this.setMsg('🫧 香布布~香布布~浑身香香的布布~');
      this.showItemSplash(this.cur(), 'shield', `为 #${match.plane.idx + 1} 号小熊套上泡泡罩`);
      this.emitSnapshot();
    } else if (kind === 'missile') {
      if (inv.missile <= 0 || this.turnUsedAtkDef) return;
      inv.missile -= 1;
      this.turnUsedAtkDef = true;
      void this.fireMissile(this.turn, match.plane);
    }
  }

  public pickShopItem(item: ItemType): void {
    if (this.shopPid !== null) { this.eventQueue.emit({ type: 'SHOP_PICKED', pid: this.shopPid, item }); }
    if (this.disposed || this.phase !== 'shopChoice' || this.shopPid === null) return;
    if (this.shopOffer && !this.shopOffer.includes(item)) return;
    ensureAudio();
    const pid = this.shopPid;
    const pl = this.players[pid];
    const again = this.shopPendingAgain;
    const postAction = this.shopPostAction;
    this.grantItem(pid, item);
    this.shopOffer = null;
    this.shopDeadline = null;
    this.shopPid = null;
    this.shopPendingAgain = false;
    this.shopPostAction = null;
    this.lastShopSec = -1;
    const def = ITEM_DEFS[item];
    beep(784, 0.14, 'triangle', 0.15);
    this.setMsg(`🎁 ${pl.name} 在商店获得了 ${def.icon} ${def.name}！`, pl.uiColor);
    this.showShopSplash(pl, item);
    if (postAction) {
      this.phase = 'moving';
      this.emitSnapshot();
      void postAction();
      return;
    }
    this.emitSnapshot();
    this.endTurn(again);
  }

  public togglePause(): void {
    if (this.phase === 'over' || this.phase === 'idle') return;
    this.paused = !this.paused;
    this.emitSnapshot();
  }

  public setGmDie(val: number | null): void {
    if (val !== null && (val < 1 || val > 6)) return;
    if (this.phase === 'awaitRoll' && !this.isAI() && !this.paused && !this.disposed && !this.itemBusy) {
      ensureAudio();
    }
    gmCommands.setGmDie(this.ctx, val);
  }

  public gmGrantItem(type: ItemType, pid?: number): void {
    ensureAudio();
    gmCommands.gmGrantItem(this.ctx, type, pid);
  }

  public gmClearItems(pid?: number): void {
    ensureAudio();
    gmCommands.gmClearItems(this.ctx, pid);
  }

  public gmTeleportPlane(pid: number, idx: number, targetPos: number): void {
    ensureAudio();
    gmCommands.gmTeleportPlane(this.ctx, pid, idx, targetPos);
  }

  private onEnterTimeOfDay(tod: TimeOfDay): void {
    timeofday.onEnterTimeOfDay(this.ctx, tod);
  }

  public setGmTimeOfDay(tod: TimeOfDay): void {
    gmCommands.setGmTimeOfDay(this.ctx, tod);
  }
  public setReviewCamera(view:'overview'|'low'|'close'|'tree'='overview'):void {
    this.setCamMode('free');
    this.camGoalActive=false;this.camFollowPlane=null;this.camDualFocusActive=false;
    this.camera.fov=42;this.camera.updateProjectionMatrix();
    const position=view==='low'?[24,12,24]:view==='close'?[12,10,12]:view==='tree'?[4,5,6]:[20,24,20];
    const target=view==='tree'?[0,2,12]:[0,0,0];
    this.camera.position.set(position[0],position[1],position[2]);this.controls.target.set(target[0],target[1],target[2]);this.controls.update();
  }

  /** Development-only transfer of the original GPU's filtered HDR environment. */
  public async reviewPieceAnimation(kind:string):Promise<void>{
    if(!this.visualReview||this.phase==='moving'||this.itemBusy)return;
    this.phase='moving';this.gameSpeed=1;this.paused=false;
    for(const p of this.planes){p.pos=-1;p.shielded=false;p.animating=false;p.stompCount=0;bearRig.resetBearRig(p);}
    const first=this.planesOf(0),other=this.planesOf(1);
    if(kind==='boarding')first.slice(0,3).forEach(p=>{p.pos=18;});
    if(kind==='stomp'){first[0].pos=8;other[0].pos=47;}
    if(kind==='cream')other.slice(0,2).forEach(p=>{p.pos=12;});
    if(kind==='huddle'){first.slice(0,2).forEach(p=>{p.pos=8;});other.slice(0,2).forEach(p=>{p.pos=47;});}
    this.relayout();this.syncShieldVisuals();this.setReviewCamera('close');
    try{
      if(kind==='boarding'){
        const stack=first.slice(0,3),from=this.posToCell(this.players[0],18),to=this.posToCell(this.players[0],30);
        stack.forEach(p=>{p.animating=true;p.pos=30;});await this.flyAsPlane(stack,from,to,lineOf(this.players[0]),2200);
      }else if(kind==='stomp')await this.captureAt(first[0]);
      else if(kind==='cream')await this.fireMissile(0,other[0]);
    }finally{this.phase='awaitRoll';this.relayout();this.emitSnapshot();}
  }

  public exportReviewEnvironment():void {
    if(!import.meta.env.DEV)return;
    const texture=this.envRT.texture;
    const size=this.envRT.width,levels=texture.mipmaps.length;
    const height=Array.from({length:levels},(_,i)=>size>>i).reduce((a,b)=>a+b,0);
    const target=new THREE.WebGLRenderTarget(size*6,height,{type:THREE.FloatType,format:THREE.RGBAFormat,depthBuffer:false});
    const material=new THREE.ShaderMaterial({
      uniforms:{environment:{value:texture},faceSize:{value:size},levelCount:{value:levels}},
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`uniform samplerCube environment;uniform float faceSize;uniform int levelCount;
      void main(){float y=gl_FragCoord.y;float s=faceSize;float level=0.;
        for(int i=0;i<12;i++){if(i>=levelCount-1||y<s)break;y-=s;s*=.5;level+=1.;}
        float face=floor(gl_FragCoord.x/s);vec2 uv=vec2(mod(gl_FragCoord.x,s),y)/s*2.-1.;
        vec3 d=vec3(0.);if(face<1.)d=vec3(1.,-uv.y,-uv.x);else if(face<2.)d=vec3(-1.,-uv.y,uv.x);
        else if(face<3.)d=vec3(uv.x,1.,uv.y);else if(face<4.)d=vec3(uv.x,-1.,-uv.y);
        else if(face<5.)d=vec3(uv.x,-uv.y,1.);else if(face<6.)d=vec3(-uv.x,-uv.y,-1.);
        if(face>=6.)gl_FragColor=vec4(0.);else gl_FragColor=textureLod(environment,normalize(d),level);
      }`,depthTest:false,depthWrite:false,toneMapped:false,
    });
    const geometry=new THREE.PlaneGeometry(2,2),scene=new THREE.Scene();scene.add(new THREE.Mesh(geometry,material));
    const before=this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(target);this.renderer.render(scene,new THREE.Camera());
    const pixels=new Float32Array(target.width*height*4);this.renderer.readRenderTargetPixels(target,0,0,target.width,height,pixels);
    this.renderer.setRenderTarget(before);
    const data=Array.from(pixels,n=>THREE.DataUtils.toHalfFloat(n));
    const blob=new Blob([JSON.stringify({size,levels,width:target.width,height,data})],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='source-environment.json';a.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);geometry.dispose();material.dispose();target.dispose();
  }
  public async exportReviewTextures():Promise<void>{
    if(!import.meta.env.DEV)return;
    const manifest=await fetch('/review-textures.json').then(r=>r.json()) as {name:string;rootIndex:number;childPath:number[];materialIndex:number;channel:string;skinStyle?:PlayerBoardStyle;character?:CharKey}[];
    const textures=manifest.map(ref=>{
      if(ref.skinStyle&&ref.character){
        const skin=createPlayerBoardSkin(ref.skinStyle,{...CHARS[ref.character],...SLOTS[0],slotId:0,type:'human'},4);
        const image=skin.map?.image as HTMLCanvasElement;
        if(!image?.toDataURL)throw new Error('Missing board skin texture '+ref.name);
        const png=image.toDataURL('image/png');skin.map?.dispose();return {name:ref.name,png};
      }
      let object=this.reviewWorldRoots[ref.rootIndex];for(const index of ref.childPath)object=object.children[index];
      const mesh=object as THREE.Mesh;const material=(Array.isArray(mesh.material)?mesh.material[ref.materialIndex]:mesh.material) as THREE.MeshStandardMaterial;
      let texture=material.map;
      if(ref.channel==='earth'){const shader={uniforms:{},vertexShader:'',fragmentShader:''} as unknown as Parameters<THREE.Material['onBeforeCompile']>[0];material.onBeforeCompile(shader,this.renderer);texture=shader.uniforms.uEarthMap.value as THREE.Texture;}
      const image=texture?.image as HTMLCanvasElement;if(!image?.toDataURL)throw new Error('Missing review texture '+ref.name);
      return {name:ref.name,png:image.toDataURL('image/png')};
    });
    const atmosphere={fireflyBase:this.world.fireflyBase,fireflyOpacity:this.world.fireflyMat?.opacity,fireflySize:this.world.fireflyMat?.size,fireflyColor:this.world.fireflyMat?.color.getHex()};
    const blob=new Blob([JSON.stringify({softwareGL:this.isSoftwareGl,quality:this.quality,textures,atmosphere})],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='source-textures.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  public setGameSpeed(speed: number, gmMode = false): void {
    gmCommands.setGameSpeed(this.ctx, speed, gmMode);
  }

  private runGmAutoRoll(): void {
    ensureAudio();
    gmCommands.runGmAutoRoll(this.ctx);
  }

  public toggleGmAutoPlay(): void {
    gmCommands.toggleGmAutoPlay(this.ctx);
  }

  private applyQualitySettings(): void {
    const q = this.quality;
    // 1) 环境反射贴图（PMREM）：低画质关闭改用半球光补偿，高/中开启
    if (this.envRT) {
      this.scene.environment = q === 'low' ? null : this.envRT.texture;
    }

    // 2) 夜景动态点光源数量分级：高=全部，中=中央+爱心树（关城门对角2盏），低=仅中央主灯
    this.world.nightLights?.forEach((nl, idx) => {
      if (q === 'high') nl.light.visible = true;
      else if (q === 'medium') nl.light.visible = idx === 0 || idx === 3;
      else nl.light.visible = idx === 0;
    });

    // 3) 护城河水面：高=法线贴图+波浪，中=去法线贴图留波浪，低=静态渐变水色
    if (this.world.waterMesh && this.world.waterMesh.material instanceof THREE.MeshStandardMaterial) {
      const wMat = this.world.waterMesh.material;
      const wantNormal = q === 'high' ? (this.world.waterNormalTex ?? null) : null;
      if (wMat.normalMap !== wantNormal) {
        wMat.normalMap = wantNormal;
        wMat.needsUpdate = true;
      }
    }
    if (this.world.waterUniforms) {
      this.world.waterUniforms.uWaveAmp.value = q === 'low' ? 0 : 1;
    }

    // 4) 粒子与装饰数量即时分级（setDrawRange）
    this.world.fireflyPoints?.geometry.setDrawRange(0, q === 'high' ? 68 : q === 'medium' ? 34 : 16);
    this.world.leafPoints?.geometry.setDrawRange(0, q === 'high' ? 60 : q === 'medium' ? 30 : 0);
    if (this.world.heartTreeNight) {
      this.world.heartTreeNight.heartPoints.geometry.setDrawRange(
        0,
        q === 'high' ? 64 : q === 'medium' ? 32 : 20,
      );
    }
  }

  public setQuality(q: GraphicsQuality): void {
    this.quality = q;
    if (this.disposed || this.isSoftwareGl) return;
    const maxDpr = q === 'low' ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = q === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const dim = q === 'high' ? 2048 : q === 'medium' ? 1024 : 512;
    if (this.sunLight.shadow.mapSize.x !== dim) {
      this.sunLight.shadow.mapSize.set(dim, dim);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.shadowInterval = q === 'low' ? 3 : q === 'medium' ? 2 : 1;
    this.applyQualitySettings();
    this.applyTimeOfDayLerp(this.todBlend);
    this.renderer.shadowMap.needsUpdate = true;
    if (!this.isContextLost) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public setPaused(paused: boolean): void {
    if (this.phase === 'over' || this.phase === 'idle') return;
    if (this.paused === paused) return;
    this.paused = paused;
    this.emitSnapshot();
  }

  public setCamMode(mode: CameraMode): void {
    cameraRig.setCamMode(this.ctx, mode);
  }

  public cycleCamMode(): void {
    cameraRig.cycleCamMode(this.ctx);
  }

  public resetView(): void {
    cameraRig.resetView(this.ctx);
  }

  /* ================= Board Math & Relayout ================= */
  private posToCell(P: PlayerConfig, pos: number): Point2D {
    if (pos === 0) return P.launch;
    if (pos <= 50) return RING[(P.start + 2 + pos) % 52];
    if (pos <= 55) return P.home[pos - 51];
    return P.final;
  }

  private ringIndexOf(plane: PlaneData): number {
    return (this.players[plane.pid].start + 2 + plane.pos) % 52;
  }

  private cellKey(plane: PlaneData): string {
    if (plane.pos === -1) return `b${plane.pid}-${plane.idx}`;
    if (plane.pos === HOME_END) return `f${plane.pid}`;
    if (plane.pos >= 51) return `h${plane.pid}-${plane.pos}`;
    if (plane.pos === 0) return `L${plane.pid}`;
    return `r${this.ringIndexOf(plane)}`;
  }

  private faceTravelDir(plane: PlaneData): number {
    const P = this.players[plane.pid];
    const cur = this.posToCell(P, plane.pos);
    const nxt: Point2D = plane.pos >= HOME_END ? [0, 0] : this.posToCell(P, plane.pos + 1);
    const dx = nxt[0] - cur[0];
    const dz = nxt[1] - cur[1];
    return dx === 0 && dz === 0 ? P.finalYaw : Math.atan2(dx, dz);
  }

  private getStartHuddlePts(total: number): { lx: number; lz: number }[] {
    return huddle.getStartHuddlePts(total);
  }

  private getStartHuddlePose(
    idx: number,
    total: number,
    baseYaw: number,
  ): {
    dx: number;
    dz: number;
    leanRoll: number;
    leanPitch: number;
    yawOff: number;
    pts: { lx: number; lz: number }[];
  } {
    return huddle.getStartHuddlePose(idx, total, baseYaw);
  }

  private applyCheekSquishDeform(
    plane: PlaneData,
    contactPlanesLocal: { nx: number; nz: number; maxProj: number }[],
    mouthVariant: 'w' | 'open' = 'w',
  ): void {
    bearRig.applyCheekSquishDeform(plane, contactPlanesLocal, mouthVariant);
  }

  private getPlaneBoardScale(plane: PlaneData, stackOverride?: PlaneData[]): number {
    if (plane.pos === -1) return 1.12;
    let totalStomps = plane.stompCount || 0;
    if (plane.pos >= 1 && plane.pos < HOME_END) {
      const mates =
        stackOverride ??
        this.planes.filter(
          (q) =>
            q.pid === plane.pid &&
            q.pos === plane.pos &&
            q.animating === plane.animating,
        );
      if (mates.length > 0) {
        totalStomps = mates.reduce((sum, q) => sum + (q.stompCount || 0), 0);
      }
    }
    return 0.92 * (1 + 0.05 * Math.min(10, totalStomps));
  }

  private getStackStepY(meshScale: number): number {
    return STACK_STEP_Y * (meshScale / 0.92);
  }

  private relayout(): void {
    huddle.relayout(this.ctx);
  }

  /* ================= Highlighting ================= */
  private getBadgeTexture(label: string, bgColor = '#1f9d55'): THREE.CanvasTexture {
    return effects.getBadgeTexture(this.ctx, label, bgColor);
  }

  private highlight(list: { plane: PlaneData }[], ringHex = 0x3aa66b): void {
    this.clearHL();
    const seenRingCells = new Set<string>();
    const hintGroups = new Map<string, PlaneData[]>();

    list.forEach((c) => {
      const cellKey = this.cellKey(c.plane);
      const isBottomInStack = ((c.plane.mesh.userData.stackIdx as number) || 0) === 0;
      if (isBottomInStack || !seenRingCells.has(cellKey)) {
        seenRingCells.add(cellKey);
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.5, 0.06, 8, 28),
          new THREE.MeshBasicMaterial({ color: ringHex }),
        );
        ring.rotation.x = -Math.PI / 2;
        c.plane.mesh.add(ring);
        ring.position.set(0, -0.02, 0);
        this.hlRings.push(ring);
      }
      const groupKey = c.plane.pos <= 0 ? `single_${c.plane.pid}_${c.plane.idx}` : `${c.plane.pid}_${cellKey}`;
      const arr = hintGroups.get(groupKey) ?? [];
      arr.push(c.plane);
      hintGroups.set(groupKey, arr);
    });

    let hintIdx = 0;
    hintGroups.forEach((planes) => {
      const hint = this.pickHints[hintIdx++];
      if (!hint) return;
      const sorted = [...planes].sort((a, b) => a.idx - b.idx);
      const label = sorted.map((p) => p.idx + 1).join('·');
      const topPlane = planes.reduce((best, cur) =>
        cur.mesh.position.y > best.mesh.position.y ? cur : best,
      );
      const scaleRatio = (topPlane.mesh.scale.y || 0.92) / 0.92;
      const hintY = Math.max(
        1.75,
        topPlane.mesh.position.y + 1.42 * scaleRatio + (topPlane.honeySleep ? 0.18 : 0),
      );
      const cone = hint.children[0] as THREE.Mesh | undefined;
      if (cone && (cone.material as THREE.MeshStandardMaterial).color) {
        const cm = cone.material as THREE.MeshStandardMaterial;
        cm.color.setHex(ringHex);
        cm.emissive.setHex(ringHex);
      }
      const badgeColor =
        ringHex === 0xef4444 ? '#ef4444' : ringHex === 0x2b8bd4 ? '#2b8bd4' : '#1f9d55';
      const badge = hint.children[1] as THREE.Sprite | undefined;
      if (badge) {
        const tex = this.getBadgeTexture(label, badgeColor);
        const mat = badge.material as THREE.SpriteMaterial;
        if (mat.map !== tex) {
          mat.map = tex;
          mat.needsUpdate = true;
        }
        const aspect = (tex.userData.aspect as number) || 1;
        badge.scale.set(0.52 * aspect, 0.52, 1);
      }
      hint.visible = true;
      hint.userData.baseY = hintY;
      hint.position.set(topPlane.mesh.position.x, hintY, topPlane.mesh.position.z);
    });
  }

  private clearHL(): void {
    this.hlRings.forEach((r) => {
      if (r.parent) r.parent.remove(r);
      r.geometry.dispose();
      (r.material as THREE.Material).dispose();
    });
    this.hlRings.length = 0;
    this.pickHints.forEach((h) => (h.visible = false));
  }

  /* ================= Dice & Turn Flow ================= */
  private movablePlanes(
    pid: number,
    die: number,
    allowTakeoff = die === 5 || die === 6,
  ): { plane: PlaneData }[] {
    const active = this.planesOf(pid)
      .filter((p) => {
        if (p.pos === HOME_END) return false;
        if (p.pos === -1) return allowTakeoff;
        return true;
      })
      .sort((a, b) => this.compareArrivalOrder(a, b));
    // 棋盘上同格叠叠乐只控制最底下那只
    const seenStack = new Set<string>();
    const result: { plane: PlaneData }[] = [];
    for (const p of active) {
      if (p.pos >= 1) {
        const key = `${p.pid}-${p.pos}`;
        if (seenStack.has(key)) continue;
        seenStack.add(key);
      }
      result.push({ plane: p });
    }
    return result;
  }

  private rollNaturalDie(): number {
    // 仅本回合第一次投骰享受前期保底（第1/2/3回合下限 4/3/2），连投或额外投骰走纯随机 1..6
    const turnNo = this.playerTurnCount[this.turn] ?? 4;
    const minFace = this.isBonusRollThisTurn
      ? 1
      : turnNo === 1
        ? 4
        : turnNo === 2
          ? 3
          : turnNo === 3
            ? 2
            : 1;
    return minFace + Math.floor(this.rng.next() * (7 - minFace));
  }

  private async animDice(die: number): Promise<void> {
    sndRoll();
    this.diceRig.dice2.visible = false;
    this.diceRig.dice2Shadow.visible = false;
    this.diceRig.dice.position.x = 0;
    this.diceRig.diceShadow.position.x = 0;
    this.hudDieRolling = true;
    this.emitSnapshot();
    const sx = this.diceRig.dice.rotation.x;
    const sy = this.diceRig.dice.rotation.y;
    const sz = this.diceRig.dice.rotation.z;
    const [tx, ty, tz] = ORIENT[die];
    const dirX = this.rng.next() < 0.5 ? 1 : -1;
    const dirY = this.rng.next() < 0.5 ? 1 : -1;
    const dirZ = this.rng.next() < 0.5 ? 1 : -1;
    const turnsX = (5 + Math.floor(this.rng.next() * 2)) * Math.PI * 2 * dirX;
    const turnsY = (4 + Math.floor(this.rng.next() * 2)) * Math.PI * 2 * dirY;
    const turnsZ = (4 + Math.floor(this.rng.next() * 2)) * Math.PI * 2 * dirZ;
    let lastHudTick = 0;
    await this.tween(1650, (t) => {
      const ease = 1 - Math.pow(1 - t, 3);
      this.diceRig.dice.rotation.x = THREE.MathUtils.lerp(sx, tx + turnsX, ease);
      this.diceRig.dice.rotation.y = THREE.MathUtils.lerp(sy, ty + turnsY, ease);
      this.diceRig.dice.rotation.z = THREE.MathUtils.lerp(sz, tz + turnsZ, ease);
      this.diceRig.dice.position.y = DICE_REST_Y + Math.sin(t * Math.PI) * 1.45;
      if (t < 0.9 && t - lastHudTick > 0.06) {
        lastHudTick = t;
        this.hudDieFace = 1 + ((this.hudDieFace + Math.floor(this.rng.next() * 5)) % 6);
        this.emitSnapshot();
      }
    });
    if (this.disposed) return;
    this.hudDieRolling = false;
    this.diceRig.dice.rotation.set(...ORIENT[die]);
    this.diceRig.dice.position.y = DICE_REST_Y;
    this.hudDieFace = die;
    this.hudDiePopKey++;
    this.emitSnapshot();
    await this.sleep(150);
  }

  private async animTwinDice(d1: number, d2: number): Promise<void> {
    sndRoll();
    const { dice, dice2, diceShadow, dice2Shadow } = this.diceRig;
    dice2.visible = !this.stage4CampfireActive;
    dice2Shadow.visible = !this.stage4CampfireActive;
    dice.scale.setScalar(0.47);
    dice2.scale.setScalar(0.47);
    this.hudDieRolling = true;
    this.emitSnapshot();

    const sx1 = dice.rotation.x;
    const sy1 = dice.rotation.y;
    const sz1 = dice.rotation.z;
    const sx2 = dice2.rotation.x;
    const sy2 = dice2.rotation.y;
    const sz2 = dice2.rotation.z;
    const [tx1, ty1, tz1] = ORIENT[d1];
    const [tx2, ty2, tz2] = ORIENT[d2];
    const dir = () => (this.rng.next() < 0.5 ? 1 : -1);
    const tX1 = (5 + Math.floor(this.rng.next() * 2)) * Math.PI * 2 * dir();
    const tY1 = (4 + Math.floor(this.rng.next() * 2)) * Math.PI * 2 * dir();
    const tZ1 = (4 + Math.floor(this.rng.next() * 2)) * Math.PI * 2 * dir();
    const tX2 = (5 + Math.floor(this.rng.next() * 2)) * Math.PI * 2 * dir();
    const tY2 = (4 + Math.floor(this.rng.next() * 2)) * Math.PI * 2 * dir();
    const tZ2 = (4 + Math.floor(this.rng.next() * 2)) * Math.PI * 2 * dir();
    const startX = dice.position.x;

    let lastHudTick = 0;
    await this.tween(1700, (t) => {
      const ease = 1 - Math.pow(1 - t, 3);
      dice.position.x = THREE.MathUtils.lerp(startX, -0.28, Math.min(1, t * 2));
      dice2.position.x = THREE.MathUtils.lerp(0, 0.28, Math.min(1, t * 2));
      diceShadow.position.x = dice.position.x;
      dice2Shadow.position.x = dice2.position.x;
      dice.position.y = DICE_REST_Y + Math.sin(t * Math.PI) * 1.48;
      dice2.position.y = DICE_REST_Y + Math.sin(Math.min(1, t * 1.05) * Math.PI) * 1.38;
      dice.rotation.set(
        THREE.MathUtils.lerp(sx1, tx1 + tX1, ease),
        THREE.MathUtils.lerp(sy1, ty1 + tY1, ease),
        THREE.MathUtils.lerp(sz1, tz1 + tZ1, ease),
      );
      dice2.rotation.set(
        THREE.MathUtils.lerp(sx2, tx2 + tX2, ease),
        THREE.MathUtils.lerp(sy2, ty2 + tY2, ease),
        THREE.MathUtils.lerp(sz2, tz2 + tZ2, ease),
      );
      if (t < 0.9 && t - lastHudTick > 0.06) {
        lastHudTick = t;
        this.hudDieFace = 1 + ((this.hudDieFace + Math.floor(this.rng.next() * 5)) % 6);
        this.emitSnapshot();
      }
    });
    if (this.disposed) return;
    this.hudDieRolling = false;
    dice.position.set(-0.28, DICE_REST_Y, 0);
    dice2.position.set(0.28, DICE_REST_Y, 0);
    diceShadow.position.x = -0.28;
    dice2Shadow.position.x = 0.28;
    dice.rotation.set(...ORIENT[d1]);
    dice2.rotation.set(...ORIENT[d2]);
    this.hudDieFace = d1;
    this.hudDiePopKey++;
    this.emitSnapshot();
    await this.sleep(160);
  }

  private async doRoll(): Promise<void> {
    if (this.phase !== 'awaitRoll' && this.phase !== 'aiWait') return;
    this.phase = 'rolling';
    this.deadline = null;
    this.pendingItemTarget = null;
    this.targetChoices = [];
    this.message = null;
    if (this.msgTimer !== null) window.clearTimeout(this.msgTimer);
    if (this.splashItem === null) {
      this.splashVisible = false;
      cancelAnimationFrame(this.splashRaf);
      if (this.splashTimer !== null) window.clearTimeout(this.splashTimer);
    }
    this.clearHL();

    let usedSixDie = this.armedSixDie;
    let usedTwinDice = this.armedTwinDice;
    let usedRefuel = this.armedRefuel;
    const carriedRefuel = this.refuelCarriedOver;
    this.armedSixDie = false;
    this.armedTwinDice = false;
    this.armedRefuel = false;
    this.refuelCarriedOver = false;

    if (!this.isAI()) {
      const inv = this.playerItems[this.turn];
      if (usedSixDie) {
        if (inv && inv.sixDie > 0) {
          inv.sixDie -= 1;
          this.turnUsedAtkDef = true;
          this.showItemSplash(this.cur(), 'sixDie');
        } else {
          usedSixDie = false;
        }
      } else if (usedTwinDice) {
        if (inv && inv.twinDice > 0) {
          inv.twinDice -= 1;
          this.turnUsedAtkDef = true;
          this.showItemSplash(this.cur(), 'twinDice');
        } else {
          usedTwinDice = false;
        }
      } else if (usedRefuel && !carriedRefuel) {
        if (inv && inv.refuel > 0) {
          inv.refuel -= 1;
          this.turnUsedAtkDef = true;
          this.showItemSplash(this.cur(), 'refuel');
        } else {
          usedRefuel = false;
        }
      }
    }

    this.pendingExtraRoll = this.pendingExtraRoll || usedRefuel;
    const isLanternRoll = this.lanternExtraRollActive;
    this.suppressSixBonusThisRoll = usedSixDie || usedTwinDice || isLanternRoll;
    this.twinDice = null;
    this.twinDiceUsedForRoll = usedTwinDice;
    this.emitSnapshot();

    if (usedTwinDice) {
      let d1 = this.rollNaturalDie();
      const d2 = this.rollNaturalDie();
      if (this.gmNextDie !== null && this.gmNextDie >= 1 && this.gmNextDie <= 6) {
        d1 = this.gmNextDie;
        this.gmNextDie = null;
      }
      this.twinDice = [d1, d2];
      this.die = d1 + d2;
      await this.animTwinDice(d1, d2);
      if (this.disposed) return;

      if (!isLanternRoll) {
        if (d1 === 6 || d2 === 6) {
          this.sixChain = this.pendingExtraRoll ? this.sixChain + 1 : 0;
        } else if (!this.pendingExtraRoll) {
          this.sixChain = 0;
        }
      }
      this.recordRollQuest(this.turn, [d1, d2]);
      if (d1 === 6 || d2 === 6) {
        this.setMsg(
          isLanternRoll
            ? `⚙️ 吉星连掷双倍奶茶掷出 ${d1} + ${d2} = ${this.die} 点（不计入连 6）`
            : `⚙️ 双倍珍珠奶茶掷出 ${d1} + ${d2} = ${this.die} 点（含 6 无连投）`,
        );
      } else {
        this.setMsg(`⚙️ 双倍珍珠奶茶掷出 ${d1} + ${d2} = ${this.die} 点`);
      }
      this.emitSnapshot();
      await this.onRolled(this.die, this.die >= 5 || (this.hasGlobalEvent('koiTailwind') && this.die >= 4));
      return;
    }

    let die = this.rollNaturalDie();
    if (usedSixDie) {
      die = 6;
    } else if (this.gmNextDie !== null && this.gmNextDie >= 1 && this.gmNextDie <= 6) {
      die = this.gmNextDie;
      this.gmNextDie = null;
    }
    this.die = die;
    await this.animDice(die);
    if (this.disposed) return;

    this.recordRollQuest(this.turn, [die]);

    if (isLanternRoll) {
      // 吉星连掷独立结算：不计入连 6 次数，也不触发连 6 再投
      if (die === 6) {
        this.setMsg('🎲 吉星连掷掷出 6 点（不计入连 6，不触发连 6 再投）');
      }
    } else if (die === 6) {
      this.sixChain++;
      const hasQueuedFollowup = this.pendingLanternExtraRoll || this.pendingExtraRoll;
      if (this.suppressSixBonusThisRoll) {
        this.setMsg(
          this.sixChain >= 3
            ? '⚠️ 累计已达 3 个 6！本次可移动，不再触发连 6 再投'
            : '🎲 掷出 6 点（本回合道具效果，不额外送连投）',
        );
        if (this.sixChain >= 3 && !this.isAI()) {
          this.showTurnEndSplash(
            this.cur(),
            hasQueuedFollowup
              ? '⚠️ 连 6 已达上限，本次移动后将继续奇遇/道具连投'
              : '⚠️ 连 6 已达上限，本次移动后回合结束',
            2300,
          );
        }
      } else if (this.sixChain >= 3) {
        this.setMsg(
          hasQueuedFollowup
            ? '⚠️ 连续三个 6 已达上限！移动后将继续奇遇/道具再投'
            : '⚠️ 连续三个 6！本次可移动，但不再掷',
        );
        if (!this.isAI()) {
          this.showTurnEndSplash(
            this.cur(),
            hasQueuedFollowup
              ? '⚠️ 连 6 已达上限，本次移动后将继续奇遇/道具连投'
              : '⚠️ 连 6 已达上限，本次移动后回合结束',
            2300,
          );
        }
      }
    } else if (!this.pendingExtraRoll) {
      this.sixChain = 0;
    }
    this.emitSnapshot();
    await this.onRolled(die, die === 5 || die === 6 || (this.hasGlobalEvent('koiTailwind') && die >= 4));
  }

  private consumeExtraRoll(die: number): boolean {
    const isLanternRoll = this.lanternExtraRollActive;
    this.lanternExtraRollActive = false;
    const gotSixBonus =
      !this.suppressSixBonusThisRoll &&
      !isLanternRoll &&
      die === 6 &&
      this.sixChain < 3;
    this.suppressSixBonusThisRoll = false;
    if (gotSixBonus) {
      // 1) 连 6 优先消耗，保留尚未消耗的吉星连掷与道具再投次数
      return true;
    }
    if (this.pendingLanternExtraRoll) {
      // 2) 连 6 消耗完后触发奇遇「吉星连掷」，优先于道具再投，且保留道具再投
      this.pendingLanternExtraRoll = false;
      this.lanternExtraRollActive = true;
      return true;
    }
    if (this.pendingExtraRoll) {
      // 3) 最后消耗道具「再来一口小饼干」的再投次数
      this.pendingExtraRoll = false;
      return true;
    }
    return false;
  }

  private async onRolled(die: number, allowTakeoff = die === 5 || die === 6): Promise<void> {
    if (this.disposed) return;
    const cands = this.movablePlanes(this.turn, die, allowTakeoff);
    if (cands.length === 0) {
      const willRollAgain = this.consumeExtraRoll(die);
      this.setMsg(`🎲 掷出 ${die} 点，暂无可移动小熊`);
      if (!this.isAI()) {
        this.showTurnEndSplash(
          this.cur(),
          willRollAgain
            ? `🎲 掷出 ${die} 点无棋可走 · 奖励再掷一次！`
            : `🎲 掷出 ${die} 点无棋可走 · 回合结束`,
          1900,
        );
      }
      await this.sleep(!this.isAI() ? 1600 : 1000);
      if (!this.disposed) {
        this.endTurn(willRollAgain);
      }
      return;
    }
    if (this.isAI()) {
      this.emitSnapshot();
      const picked = this.aiPick(cands);
      // 严格根据本步真实落点结果选择发言，绝不乱喊“踩人/起飞/大跳”
      const P = this.players[this.turn];
      let moveEmoteKind: 'preTakeoff' | 'preGoal' | 'preStomp' | 'preFly' | 'preMove' = 'preMove';
      let moveProbMult = 0.55;
      if (picked.plane.pos === -1) {
        moveEmoteKind = 'preTakeoff';
        moveProbMult = 0.9;
      } else {
        const sim = this.simulateMoveOutcome(picked.plane, die);
        const willStomp = sim.ringStops.some((sp) => {
          const rIdx = (P.start + 2 + sp) % 52;
          return this.planes.some(
            (q) => q.pid !== this.turn && q.pos >= 1 && q.pos <= 50 && this.ringIndexOf(q) === rIdx,
          );
        });
        if (sim.pos === HOME_END) {
          moveEmoteKind = 'preGoal';
          moveProbMult = 1.0;
        } else if (willStomp) {
          moveEmoteKind = 'preStomp';
          moveProbMult = 1.05;
        } else if (sim.fly || sim.jump) {
          moveEmoteKind = 'preFly';
          moveProbMult = 0.95;
        }
      }
      this.emitAiEmote(this.turn, moveEmoteKind, 3200, undefined, {
        probMult: moveProbMult,
        delayMinMs: 220,
        delayMaxMs: 780,
        requireTurnSeq: this.turnSeq,
        allowFollowUp: false,
      });
      await this.sleep(1350);
      if (!this.disposed) await this.performMove(picked.plane, die);
    } else {
      this.phase = 'awaitMove';
      this.movable = cands;
      this.deadline = this.timeMs + TIMEOUT;
      this.highlight(cands);
      this.emitSnapshot();
      if (this.gmAutoPlay) {
        const picked = this.aiPick(cands);
        this.after(550, () => {
          if (!this.disposed && this.gmAutoPlay && this.phase === 'awaitMove' && !this.isAI()) {
            void this.performMove(picked.plane, die);
          }
        });
      }
    }
  }

  /* ================= Piece Motion & FX ================= */
  private async hopTo(
    plane: PlaneData,
    x: number,
    z: number,
    yaw: number,
    arc = 0.5,
    dur = 240,
    stepSign = 1,
    baseY = 0.12,
    flipMode: 'none' | 'frontFlip' | 'spinLeft' | 'spinRight' = 'none',
    onImpact?: () => void,
  ): Promise<void> {
    this.applyCheekSquishDeform(plane, []);
    plane.animating = true;
    const m = plane.mesh;
    const pt = m.userData.parts as PlaneParts;
    const sx = m.position.x;
    const sz = m.position.z;
    const sy = m.position.y;
    const syaw = m.rotation.y;
    let impactFired = false;

    await this.tween(dur, (t) => {
      if (onImpact && !impactFired && t >= 0.78) {
        impactFired = true;
        onImpact();
      }
      m.position.x = sx + (x - sx) * t;
      m.position.z = sz + (z - sz) * t;
      m.position.y = THREE.MathUtils.lerp(sy, baseY, t) + Math.sin(t * Math.PI) * arc;
      const spinOffset =
        flipMode === 'spinLeft'
          ? t * Math.PI * 2
          : flipMode === 'spinRight'
            ? -t * Math.PI * 2
            : 0;
      m.rotation.y = lerpAngle(syaw, yaw, t) + spinOffset;
      const air = Math.sin(t * Math.PI);
      const sq = t < 0.15 ? (1 - t / 0.15) * 0.12 : t > 0.85 ? ((t - 0.85) / 0.15) * 0.12 : 0;
      const syScale = 1 + air * 0.09 - sq;
      const sxScale = 1 / Math.sqrt(syScale);
      pt.animRoot.scale.set(sxScale, syScale, sxScale);
      if (flipMode === 'frontFlip') {
        const ft = t < 0.08 ? 0 : t > 0.92 ? 1 : (t - 0.08) / 0.84;
        const fe = ft < 0.5 ? 2 * ft * ft : 1 - Math.pow(-2 * ft + 2, 2) / 2;
        const flipAng = fe * Math.PI * 2;
        // 绕小熊身体质心（同时也是泡泡罩球心 y=0.35）做前空翻，避免绕脚底旋转甩出泡泡外
        const pivotY = 0.35 * syScale;
        pt.animRoot.rotation.x = flipAng;
        pt.animRoot.position.set(
          0,
          pivotY * (1 - Math.cos(flipAng)),
          -pivotY * Math.sin(flipAng),
        );
      } else {
        pt.animRoot.rotation.x = air * 0.16;
        pt.animRoot.position.set(0, 0, 0);
      }
      pt.leftArm.rotation.z = 0.35 + air * 0.9;
      pt.rightArm.rotation.z = -0.35 - air * 0.9;
      pt.leftFoot.rotation.x = stepSign * air * 0.55;
      pt.rightFoot.rotation.x = -stepSign * air * 0.55;
      pt.headPivot.rotation.x = air * 0.12;
    });
    m.position.set(x, baseY, z);
    m.rotation.set(0, yaw, 0);
    m.userData.stackBaseX = x;
    m.userData.stackBaseY = baseY;
    m.userData.stackBaseZ = z;
    m.userData.stackBaseYaw = yaw;
    m.userData.stackTotal = 1;
    pt.animRoot.scale.set(1, 1, 1);
    pt.animRoot.rotation.set(0, 0, 0);
    pt.animRoot.position.set(0, 0, 0);
    pt.leftArm.rotation.set(0, 0, 0);
    pt.rightArm.rotation.set(0, 0, 0);
    pt.leftFoot.rotation.set(0, 0, 0);
    pt.rightFoot.rotation.set(0, 0, 0);
    pt.headPivot.rotation.set(0, 0, 0);
    pt.headPivot.scale.set(1, 1, 1);
    plane.animating = false;
  }

  /** 保留原版终点转圈高跳欢呼动画，供后续其他场景复用 */
  /** 保留原版终点转圈高跳欢呼动画（备用） */
  public async celebrateGoalCheer(plane: PlaneData): Promise<void> {
    plane.animating = true;
    const m = plane.mesh;
    const pt = m.userData.parts as PlaneParts;
    const baseYaw = this.players[plane.pid].finalYaw;
    this.spawnImpact(m.position.x, m.position.z);
    await this.tween(1300, (t) => {
      const hop = Math.abs(Math.sin(t * Math.PI * 2));
      m.position.y = 0.12 + hop * 0.55;
      m.rotation.y = baseYaw + t * Math.PI * 2;
      pt.leftArm.rotation.z = 1.5 + Math.sin(t * Math.PI * 6) * 0.4;
      pt.rightArm.rotation.z = -1.5 - Math.sin(t * Math.PI * 6) * 0.4;
      pt.headPivot.rotation.z = Math.sin(t * Math.PI * 4) * 0.22;
      pt.animRoot.scale.set(1, 1 + hop * 0.08, 1);
    });
    m.position.y = 0.12;
    m.rotation.y = baseYaw;
    pt.animRoot.scale.set(1, 1, 1);
    pt.headPivot.rotation.set(0, 0, 0);
    plane.animating = false;
  }

  /** 保留原版终点举手欢呼待机姿势（备用） */
  public applyGoalCheerIdle(p: PlaneData, pt: PlaneParts, t: number, baseScale: number): void {
    bearRig.applyGoalCheerIdle(p, pt, t, baseScale);
  }

  /** 终点到达庆祝：舒缓节奏双手执红绸左右挥甩跳舞动作 */
  private animateSilkRibbon(pivot: THREE.Group | undefined, phase: number, sideSign: number): void {
    bearRig.animateSilkRibbon(pivot, phase, sideSign);
  }

  private async celebrateGoal(plane: PlaneData): Promise<void> {
    if (!this.stage4CampfireActive) {
      await this.celebrateGoalCheer(plane);
      return;
    }
    plane.animating = true;
    const m = plane.mesh;
    const pt = m.userData.parts as PlaneParts;
    const baseYaw = this.players[plane.pid].finalYaw;
    const faceParts = pt.headMesh.userData.faceParts as HeadFaceParts | undefined;
    if (faceParts) {
      faceParts.mouthW.visible = false;
      faceParts.mouthOpen.visible = true;
    }
    if (pt.redScarf) pt.redScarf.visible = true;
    if (pt.leftRibbonPivot) pt.leftRibbonPivot.visible = true;
    if (pt.rightRibbonPivot) pt.rightRibbonPivot.visible = true;
    this.spawnImpact(m.position.x, m.position.z);
    await this.tween(1420, (t) => {
      const beat = t * Math.PI * 2.5;
      const sway = Math.sin(beat);
      const bounce = Math.abs(Math.sin(beat));
      m.position.y = 0.12 + bounce * 0.14;
      m.rotation.y = baseYaw + sway * 0.24;
      pt.animRoot.rotation.z = sway * 0.16;
      pt.animRoot.scale.set(1 + (1 - bounce) * 0.035, 1 + bounce * 0.06, 1 + (1 - bounce) * 0.035);
      // 双手向前伸展并挥舞红绸向正面大弧度摆动
      pt.leftArm.rotation.x = -0.92;
      pt.leftArm.rotation.y = sway * 0.36;
      pt.leftArm.rotation.z = 0.22 + sway * 0.34;
      pt.rightArm.rotation.x = -0.92;
      pt.rightArm.rotation.y = sway * 0.36;
      pt.rightArm.rotation.z = -0.22 + sway * 0.34;
      pt.leftFoot.rotation.x = sway * 0.36;
      pt.rightFoot.rotation.x = -sway * 0.36;
      pt.headPivot.rotation.z = -sway * 0.16;
      pt.headPivot.rotation.y = sway * 0.18;
      pt.headPivot.rotation.x = bounce * 0.06;
      this.animateSilkRibbon(pt.leftRibbonPivot, beat, -1);
      this.animateSilkRibbon(pt.rightRibbonPivot, beat + 0.35, 1);
    });
    m.position.y = 0.12;
    m.rotation.y = baseYaw;
    pt.animRoot.rotation.set(0, 0, 0);
    pt.animRoot.scale.set(1, 1, 1);
    pt.leftArm.rotation.set(0, 0, 0);
    pt.rightArm.rotation.set(0, 0, 0);
    pt.leftFoot.rotation.set(0, 0, 0);
    pt.rightFoot.rotation.set(0, 0, 0);
    pt.headPivot.rotation.set(0, 0, 0);
    plane.animating = false;
  }

  private async sendHome(plane: PlaneData, x: number, z: number): Promise<void> {
    plane.honeySleep = false;
    plane.animating = true;
    const m = plane.mesh;
    const pt = m.userData.parts as PlaneParts;
    const sx = m.position.x;
    const sy = m.position.y;
    const sz = m.position.z;
    const syaw = m.rotation.y;
    const homeYaw = Math.atan2(-x, -z + 2);

    await this.tween(1320, (k) => {
      if (k < 0.08) {
        // 被踩瞬间压扁蓄力
        const sqT = k / 0.08;
        const syScale = 1 - 0.56 * Math.sin(sqT * Math.PI * 0.5);
        const sxScale = 1 / Math.sqrt(syScale);
        pt.animRoot.scale.set(sxScale, syScale, sxScale);
        pt.animRoot.rotation.set(0, 0, 0);
        pt.headPivot.rotation.x = -0.35 * sqT;
        m.position.set(sx, sy, sz);
        pt.leftArm.rotation.z = 1.45 * sqT;
        pt.rightArm.rotation.z = -1.45 * sqT;
      } else if (k < 0.88) {
        // 爆发击飞：高抛物线 + 翻滚旋转 + 手脚乱蹬
        const u = (k - 0.08) / 0.80;
        const easeHoriz = 1 - Math.pow(1 - u, 1.55);
        const arcY = Math.pow(Math.sin(u * Math.PI), 0.72) * 4.8;
        m.position.x = sx + (x - sx) * easeHoriz;
        m.position.z = sz + (z - sz) * easeHoriz;
        m.position.y = THREE.MathUtils.lerp(sy, 0.12, easeHoriz) + arcY;
        m.rotation.y = syaw + u * Math.PI * 4.2;
        m.rotation.z = Math.sin(u * Math.PI * 5) * 0.65;
        pt.animRoot.rotation.x = u * Math.PI * 4;
        const stretch = u < 0.22 ? 1 + (1 - u / 0.22) * 0.24 : 1;
        pt.animRoot.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
        pt.headPivot.rotation.x = 0.25;
        pt.leftArm.rotation.z = 1.45 + Math.sin(u * Math.PI * 12) * 0.65;
        pt.rightArm.rotation.z = -1.45 - Math.sin(u * Math.PI * 12) * 0.65;
        pt.leftFoot.rotation.x = Math.sin(u * Math.PI * 14) * 0.8;
        pt.rightFoot.rotation.x = -Math.sin(u * Math.PI * 14) * 0.8;
      } else {
        // 落回基地 QQ 回弹
        const b = (k - 0.88) / 0.12;
        const syScale = 1 - Math.sin(b * Math.PI) * 0.28;
        const sxScale = 1 / Math.sqrt(syScale);
        m.position.set(x, 0.12, z);
        m.rotation.set(0, homeYaw, 0);
        pt.animRoot.rotation.set(0, 0, 0);
        pt.animRoot.scale.set(sxScale, syScale, sxScale);
        pt.headPivot.rotation.x = Math.sin(b * Math.PI) * 0.2;
        pt.leftArm.rotation.z = (1 - b) * 0.8;
        pt.rightArm.rotation.z = -(1 - b) * 0.8;
        pt.leftFoot.rotation.x = 0;
        pt.rightFoot.rotation.x = 0;
      }
    });
    m.position.set(x, 0.12, z);
    m.rotation.set(0, homeYaw, 0);
    m.userData.stackBaseX = x;
    m.userData.stackBaseY = 0.12;
    m.userData.stackBaseZ = z;
    m.userData.stackBaseYaw = homeYaw;
    m.userData.stackTotal = 1;
    m.userData.stackIdx = 0;
    m.userData.dizzyUntil = this.timeMs + 3800;
    pt.animRoot.scale.set(1, 1, 1);
    pt.animRoot.rotation.set(0, 0, 0);
    pt.headPivot.rotation.set(0, 0, 0);
    pt.leftArm.rotation.set(0, 0, 0);
    pt.rightArm.rotation.set(0, 0, 0);
    pt.leftFoot.rotation.set(0, 0, 0);
    pt.rightFoot.rotation.set(0, 0, 0);
    plane.animating = false;
  }

  private impactRingGeo: THREE.RingGeometry | null = null;
  private impactOuterRingGeo: THREE.RingGeometry | null = null;
  private impactSparkGeo: THREE.SphereGeometry | null = null;

  private spawnImpact(x: number, z: number): void {
    effects.spawnImpact(this.ctx, x, z);
  }

  private async flyAsPlane(
    stack: PlaneData[],
    cFrom: Point2D,
    cTo: Point2D,
    _color: number,
    dur: number,
  ): Promise<void> {
    if (!stack.length) return;
    const pid = stack[0].pid;
    const yaw = Math.atan2(cTo[0] - cFrom[0], cTo[1] - cFrom[1]);
    const sx = cFrom[0];
    const sz = cFrom[1];
    const tx = cTo[0];
    const tz = cTo[1];
    const dist = Math.hypot(tx - sx, tz - sz) || 1;
    const dirX = (tx - sx) / dist;
    const dirZ = (tz - sz) / dist;

    // 飞机停在起飞格前方 0.92 格处，与格面上的叠叠乐小熊清晰错开
    const bx = sx + dirX * 0.92;
    const bz = sz + dirZ * 0.92;

    const leadP = this.players[pid];
    const fp = makePilotPlaneModel(leadP, this.anisotropy);
    const enterStartX = bx - dirX * 2.2;
    const enterStartZ = bz - dirZ * 2.2;
    fp.position.set(enterStartX, 3.3, enterStartZ);
    fp.rotation.y = yaw;
    fp.scale.setScalar(0.22);
    const pilotHead = fp.userData.pilotHead as THREE.Group | undefined;
    if (pilotHead) {
      pilotHead.scale.setScalar(0.001);
    }
    this.scene.add(fp);

    const prevFollowObj = this.camFollowObj;
    if (this.camFollowPlane && stack.includes(this.camFollowPlane)) {
      this.camFollowObj = fp;
    }

    // 0) 飞机从空中俯冲滑翔降落至起飞位，彻底消除闪现
    await this.tween(480, (k) => {
      const ease = 1 - Math.pow(1 - k, 3);
      fp.position.x = THREE.MathUtils.lerp(enterStartX, bx, ease);
      fp.position.z = THREE.MathUtils.lerp(enterStartZ, bz, ease);
      fp.position.y = THREE.MathUtils.lerp(3.3, 0.42, ease);
      fp.rotation.x = (1 - ease) * 0.28;
      fp.scale.setScalar(THREE.MathUtils.lerp(0.22, 1.0, ease));
      if (fp.userData.propeller) {
        (fp.userData.propeller as THREE.Group).rotation.z = k * Math.PI * 16;
      }
    });
    if (this.disposed) {
      this.scene.remove(fp);
      this.disposeGeometryOnly(fp);
      return;
    }
    fp.position.set(bx, 0.42, bz);
    fp.rotation.x = 0;
    fp.scale.setScalar(1);

    // 1) 一只一只依次跳进前方座舱
    const boardOrder = [...stack].reverse();
    for (let bIdx = 0; bIdx < boardOrder.length; bIdx++) {
      if (this.disposed) {
        this.scene.remove(fp);
      this.disposeGeometryOnly(fp);
        return;
      }
      const p = boardOrder[bIdx];
      p.animating = true;
      const m = p.mesh;
      const pt = m.userData.parts as PlaneParts;
      const startX = m.position.x;
      const startY = m.position.y;
      const startZ = m.position.z;
      const startYaw = m.rotation.y;

      const startScale = m.scale.x || 0.92;
      sndHop();
      await this.tween(310, (k) => {
        m.position.x = THREE.MathUtils.lerp(startX, bx, k);
        m.position.z = THREE.MathUtils.lerp(startZ, bz, k);
        m.position.y = THREE.MathUtils.lerp(startY, 0.56, k) + Math.sin(k * Math.PI) * 0.65;
        m.rotation.set(0, lerpAngle(startYaw, yaw, k), 0);
        const curBoardScale = THREE.MathUtils.lerp(startScale, 0.92, Math.min(1, k * 1.4));
        const shrink = k > 0.7 ? 1 - ((k - 0.7) / 0.3) * 0.5 : 1;
        m.scale.setScalar(curBoardScale * shrink);
        pt.leftArm.rotation.z = 1.05;
        pt.rightArm.rotation.z = -1.05;
      });
      m.visible = false;
      m.scale.setScalar(0.92);
      pt.leftArm.rotation.set(0, 0, 0);
      pt.rightArm.rotation.set(0, 0, 0);

      beep(420 + bIdx * 85, 0.08, 'sine', 0.1);
      const restHeadY = 0.25 - bIdx * 0.014;
      await this.tween(bIdx === 0 ? 190 : 230, (k) => {
        const bounce = Math.sin(k * Math.PI * 2.4) * Math.exp(-k * 3.6);
        const dip = Math.sin(k * Math.PI);

        if (pilotHead) {
          if (bIdx === 0) {
            const pop = Math.min(1, k * 2.2);
            const sx = pop * (1 + bounce * 0.26);
            const sy = pop * (1 - bounce * 0.28);
            pilotHead.scale.set(Math.max(0.001, sx), Math.max(0.001, sy), Math.max(0.001, sx));
            pilotHead.position.y = 0.25 - dip * 0.04;
          } else {
            const sq = Math.sin(Math.min(1, k * 1.45) * Math.PI);
            const sx = 1 + sq * 0.32 + bounce * 0.14;
            const sy = 1 - sq * 0.44 - bounce * 0.16;
            pilotHead.scale.set(Math.max(0.5, sx), Math.max(0.45, sy), Math.max(0.5, sx));
            pilotHead.position.y = restHeadY - sq * 0.115;
          }
        }

        fp.position.y = 0.42 - dip * (0.065 + bIdx * 0.015);
        fp.scale.set(
          1 + dip * 0.085 + bounce * 0.04,
          1 - dip * 0.11 - bounce * 0.05,
          1 + dip * 0.085 + bounce * 0.04,
        );
        if (fp.userData.propeller) {
          (fp.userData.propeller as THREE.Group).rotation.z += 0.35;
        }
      });
      if (pilotHead) {
        pilotHead.scale.setScalar(1);
        pilotHead.position.y = restHeadY;
      }
      fp.position.y = 0.42;
      fp.scale.setScalar(1);
      if (bIdx < boardOrder.length - 1) {
        await this.sleep(60);
      }
    }

    // 2) 全员登机后，唯一 1 架飞机 + 1 个大头熊飞向对面落点
    await this.tween(dur, (k) => {
      fp.position.x = THREE.MathUtils.lerp(bx, tx, k);
      fp.position.z = THREE.MathUtils.lerp(bz, tz, k);
      fp.position.y = 0.42 + Math.sin(k * Math.PI) * 2.15;
      fp.rotation.y = yaw;
      fp.rotation.x = -Math.cos(k * Math.PI) * 0.26;
      fp.rotation.z = Math.sin(k * Math.PI * 4) * 0.08;
      if (fp.userData.propeller) {
        (fp.userData.propeller as THREE.Group).rotation.z = k * Math.PI * 34;
      }
      if (pilotHead) {
        pilotHead.rotation.z = Math.sin(k * Math.PI * 6) * 0.09;
      }
    });
    if (this.disposed) {
      this.scene.remove(fp);
      this.disposeGeometryOnly(fp);
      return;
    }

    // 3) 熊落地恢复成叠叠乐与踩人成长体型，相机切回角色，随后飞机无人驾驶拉升飞离
    const landScale = this.getPlaneBoardScale(stack[0], stack);
    const landStepY = this.getStackStepY(landScale);
    for (let i = 0; i < stack.length; i++) {
      const p = stack[i];
      const landY = 0.12 + i * landStepY;
      p.mesh.visible = true;
      p.mesh.scale.setScalar(0.92);
      p.mesh.position.set(tx, landY + 0.35, tz);
      p.mesh.rotation.set(0, yaw, 0);
      p.mesh.userData.stackBaseX = tx;
      p.mesh.userData.stackBaseY = landY;
      p.mesh.userData.stackBaseZ = tz;
      p.mesh.userData.stackBaseYaw = yaw;
      p.mesh.userData.stackTotal = stack.length;
      p.mesh.userData.stackIdx = i;
    }

    if (this.camFollowPlane) {
      this.camFollowObj = this.camFollowPlane.mesh;
    } else {
      this.camFollowObj = prevFollowObj;
    }

    if (pilotHead) {
      pilotHead.visible = false;
    }
    const returnAnim = this.tween(680, (k) => {
      const ease = k * k;
      fp.position.x = THREE.MathUtils.lerp(tx, tx + dirX * 2.8, ease);
      fp.position.z = THREE.MathUtils.lerp(tz, tz + dirZ * 2.8, ease);
      fp.position.y = THREE.MathUtils.lerp(0.42, 3.8, ease);
      fp.rotation.order = 'YXZ';
      fp.rotation.y = yaw;
      fp.rotation.x = -ease * 0.42;
      fp.rotation.z = Math.sin(k * Math.PI) * 0.28;
      fp.scale.setScalar(Math.max(0.04, 1 - ease * 0.92));
      if (fp.userData.propeller) {
        (fp.userData.propeller as THREE.Group).rotation.z = k * Math.PI * 28;
      }
    }).then(() => {
      this.scene.remove(fp);
      this.disposeGeometryOnly(fp);
    });

    await this.tween(260, (k) => {
      const ease = 1 - Math.pow(1 - k, 2);
      for (let i = 0; i < stack.length; i++) {
        const p = stack[i];
        const landY = 0.12 + i * landStepY;
        p.mesh.position.y = THREE.MathUtils.lerp(landY + 0.35, landY, ease);
        p.mesh.scale.setScalar(THREE.MathUtils.lerp(0.92, landScale, ease));
        const sq = k > 0.7 ? Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.1 : 0;
        const pt = p.mesh.userData.parts as PlaneParts;
        pt.animRoot.scale.set(1 + sq * 0.8, 1 - sq, 1 + sq * 0.8);
      }
    });

    for (let i = 0; i < stack.length; i++) {
      const p = stack[i];
      const landY = 0.12 + i * landStepY;
      const pt = p.mesh.userData.parts as PlaneParts;
      p.mesh.position.set(tx, landY, tz);
      p.mesh.scale.setScalar(landScale);
      pt.animRoot.scale.set(1, 1, 1);
      p.animating = false;
    }

    // 返航飞机在后台继续快速盘旋回位，不卡住玩家后续跳 4 格动作
    void returnAnim;
  }

  private async knockBackTo(plane: PlaneData, newPos: number): Promise<void> {
    const P = this.players[plane.pid];
    plane.pos = newPos;
    plane.animating = true;
    const m = plane.mesh;
    const pt = m.userData.parts as PlaneParts;
    const sx = m.position.x;
    const sy = m.position.y;
    const sz = m.position.z;
    const syaw = m.rotation.y;
    const c = this.posToCell(P, newPos);
    const yaw = this.faceTravelDir(plane);
    const landY = 0.12;
    await this.tween(580, (k) => {
      const ease = 1 - Math.pow(1 - k, 1.8);
      m.position.x = THREE.MathUtils.lerp(sx, c[0], ease);
      m.position.z = THREE.MathUtils.lerp(sz, c[1], ease);
      m.position.y = THREE.MathUtils.lerp(sy, landY, ease) + Math.sin(k * Math.PI) * 1.85;
      m.rotation.y = lerpAngle(syaw, yaw, ease);
      pt.animRoot.rotation.x = -k * Math.PI * 2;
      pt.animRoot.rotation.z = Math.sin(k * Math.PI * 3) * 0.35;
    });
    m.position.set(c[0], landY, c[1]);
    m.rotation.set(0, yaw, 0);
    m.userData.stackBaseX = c[0];
    m.userData.stackBaseY = landY;
    m.userData.stackBaseZ = c[1];
    m.userData.stackBaseYaw = yaw;
    pt.animRoot.rotation.set(0, 0, 0);
    plane.animating = false;
  }

  private async captureAt(plane: PlaneData, creditPidOverride?: number): Promise<number> {
    this.lastCaptureRecoilTriggered = false;
    if (plane.pos < 1 || plane.pos > 50) return 0;
    const r = this.ringIndexOf(plane);
    const victims = this.planes.filter(
      (q) =>
        q.pid !== plane.pid && q.pos >= 1 && q.pos <= 50 && this.ringIndexOf(q) === r,
    );
    if (!victims.length) return 0;
    if (this.hasGlobalEvent('wishDirect')) {
      this.setMsg('✨ 许愿直达生效中，小熊们友好贴脸借过！', this.players[plane.pid].uiColor);
      return 0;
    }

    // 按阵营分组判断护盾防御
    const byPid = new Map<number, PlaneData[]>();
    for (const v of victims) {
      const arr = byPid.get(v.pid) ?? [];
      arr.push(v);
      byPid.set(v.pid, arr);
    }

    const toSendHome: PlaneData[] = [];
    const toSplitRetreat: { plane: PlaneData; newPos: number }[] = [];
    const defendedPids: number[] = [];
    const c = this.posToCell(this.players[plane.pid], plane.pos);

    const attackerName = this.players[plane.pid].name;
    let creditedHitCount = 0;
    for (const [vPid, grp] of byPid.entries()) {
      const creditPid =
        creditPidOverride !== undefined && vPid !== creditPidOverride
          ? creditPidOverride
          : plane.pid;
      const creditName = this.players[creditPid]?.name ?? attackerName;
      const shieldedUnit = grp.find((v) => v.shielded);
      if (shieldedUnit) {
        grp.forEach((v) => (v.shielded = false));
        if (this.playerKda[creditPid]) this.playerKda[creditPid].shieldBreaks += 1;
        this.syncShieldVisuals();
        defendedPids.push(vPid);
        this.spawnShieldBreak(c[0], c[1]);
        this.triggerShake();
        this.recordOffense(vPid, creditPid, 0.5);
        if (this.players[vPid].type === 'ai') {
          this.emitAiEmote(vPid, 'gotStomped', 1800, creditName, {
            probMult: 1.0,
            delayMinMs: 1100,
            delayMaxMs: 3600,
          });
        }
      } else {
        if (grp.length === 1) {
          toSendHome.push(grp[0]);
        } else {
          // 多只叠叠乐被踩：伤害分摊并被拆散，分别后退 6、7、8、9 格（最多退到起点 0）
          const sorted = [...grp].sort((a, b) => a.idx - b.idx);
          sorted.forEach((v, idx) => {
            toSplitRetreat.push({ plane: v, newPos: Math.max(0, v.pos - (6 + idx)) });
          });
        }
        if (this.playerKda[creditPid]) this.playerKda[creditPid].stomps += grp.length;
        if (this.playerKda[vPid]) this.playerKda[vPid].stomped += grp.length;
        if (creditPidOverride === undefined || vPid !== creditPidOverride) {
          creditedHitCount += grp.length;
        }
        this.recordStompQuest(vPid, 1);
        this.recordOffense(vPid, creditPid, 1.0);
        if (this.players[creditPid]?.type === 'ai') {
          const hadGrudge = (this.offenseScores[creditPid]?.[vPid] ?? 0) >= 0.95;
          this.emitAiEmote(
            creditPid,
            hadGrudge ? 'stompRevenge' : 'stompedEnemy',
            1800,
            this.players[vPid].name,
            { probMult: hadGrudge ? 1.25 : 1.0, delayMinMs: 700, delayMaxMs: 2800 },
          );
          this.onRetaliationSuccess(creditPid, vPid, 'stomp');
        }
        if (this.players[vPid].type === 'ai') {
          this.emitAiEmote(vPid, 'gotStomped', 1600, creditName, {
            probMult: 1.3,
            delayMinMs: 1200,
            delayMaxMs: 4100,
            allowBystander: true,
          });
        }
      }
    }

    const hitCount = toSendHome.length + toSplitRetreat.length;
    const mochaDefPid = defendedPids.find((id) => this.players[id]?.key === 'mocha');
    const triggerMochaRecoil = async () => {
      if (mochaDefPid === undefined || plane.pos < 1 || plane.pos > 50) return;
      this.lastCaptureRecoilTriggered = true;
      const mochaName = this.players[mochaDefPid].name;
      const attackerStack = this.planesOf(plane.pid).filter((q) => q.pos === plane.pos);
      const recoilPos = Math.max(0, plane.pos - 3);
      // 破盾后立刻爆出抹茶翠绿反震冲击波（在震退起飞之前呈现），同时等攻击方落地余韵结束即刻弹飞
      this.setMsg(`🍵 ${mochaName} 触发「茶香反震」，泡泡罩将 ${attackerName} 震退 3 格！`, this.players[mochaDefPid].uiColor);
      const mochaUnit = byPid.get(mochaDefPid)?.[0];
      if (mochaUnit) this.showPieceSpeech(mochaUnit, '🍵 触发天赋，破盾反震击退 3 格', 3000);
      this.spawnMochaRecoilFx(c[0], c[1]);
      beep(520, 0.14, 'sine', 0.16);
      this.triggerShake();
      let waitMs = 0;
      while (attackerStack.some((a) => a.animating) && !this.disposed && waitMs < 450) {
        await this.sleep(20);
        waitMs += 20;
      }
      if (this.disposed) return;
      if (waitMs < 110) {
        await this.sleep(110 - waitMs);
        if (this.disposed) return;
      }
      await Promise.all(attackerStack.map((a) => this.knockBackTo(a, recoilPos)));
      if (this.disposed) return;
      this.relayout();
      this.syncShieldVisuals();
      if (attackerStack[0] && attackerStack[0].pos >= 1 && attackerStack[0].pos <= 50) {
        await this.checkHoneyPotLanding(attackerStack[0]);
        if (!this.disposed && attackerStack[0].pos >= 1 && attackerStack[0].pos <= 50) {
          await this.checkMysteryLanternLanding(
            attackerStack[0],
            this.planesOf(attackerStack[0].pid).filter(
              (q) => q.pos === attackerStack[0].pos && !q.animating,
            ),
          );
        }
      }
    };

    if (defendedPids.length > 0 && hitCount === 0) {
      beep(680, 0.16, 'triangle', 0.15);
      if (mochaDefPid !== undefined && plane.pos >= 1 && plane.pos <= 50) {
        await triggerMochaRecoil();
        await this.sleep(280);
        return 0;
      }
      const names = defendedPids.map((id) => this.players[id].name).join('、');
      this.setMsg(`🫧 ${names} 的泡泡罩挡下踩踏！大家挤脸站在同一格~`);
      const attackerStack = this.planesOf(plane.pid).filter((q) => q.pos === plane.pos);
      let waitMs = 0;
      while (attackerStack.some((a) => a.animating) && !this.disposed && waitMs < 450) {
        await this.sleep(20);
        waitMs += 20;
      }
      if (!this.disposed) this.relayout();
      await this.sleep(300);
      return 0;
    }

    if (hitCount > 0) {
      plane.stompCount = (plane.stompCount || 0) + hitCount;
      sndCap();
      if (toSplitRetreat.length > 0 && toSendHome.length > 0) {
        this.setMsg(`💥 撞飞敌方！单熊回基地，叠叠乐拆散分别退 6~9 格！`);
      } else if (toSplitRetreat.length > 0) {
        this.setMsg(`💥 叠叠乐被拆散分摊伤害！分别后退 6~9 格（最多退到起点）！`);
      } else if (defendedPids.length > 0) {
        this.setMsg(`💥 撞掉 ${toSendHome.length} 只小熊送回基地，另有护盾成功格挡！`);
      } else {
        this.setMsg(`💥 踩中敌方小熊，体型变大啦！`);
      }
      if (creditPidOverride !== undefined) {
        if (creditedHitCount > 0) {
          this.recordTurnKillStreak(creditPidOverride, creditedHitCount);
        }
      } else {
        this.recordTurnKillStreak(plane.pid, hitCount);
      }
      this.spawnImpact(c[0], c[1]);
      this.triggerShake();
      await Promise.all([
        ...toSendHome.map((v) => {
          v.pos = -1;
          v.shielded = false;
          const b = this.players[v.pid].base[v.idx];
          return this.sendHome(v, b[0], b[1]);
        }),
        ...toSplitRetreat.map(({ plane: v, newPos }) => this.knockBackTo(v, newPos)),
        ...(mochaDefPid !== undefined ? [triggerMochaRecoil()] : []),
      ]);
      if (this.disposed) return hitCount;
      this.relayout();
      this.syncShieldVisuals();
      for (const { plane: v } of toSplitRetreat) {
        if (this.disposed) break;
        if (v.pos >= 1 && v.pos <= 50) {
          await this.checkHoneyPotLanding(v);
          if (!this.disposed && v.pos >= 1 && v.pos <= 50) {
            await this.checkMysteryLanternLanding(
              v,
              this.planesOf(v.pid).filter((q) => q.pos === v.pos && !q.animating),
            );
          }
        }
      }
    }
    return hitCount;
  }

  private async captureFlyCross(flyingPid: number): Promise<void> {
    const oppPlayer = this.slotPlayer((this.players[flyingPid].slotId + 2) % 4);
    if (!oppPlayer) return;
    const oppPid = this.players.indexOf(oppPlayer);
    const victims = this.planes.filter((q) => q.pid === oppPid && q.pos === 54);
    if (!victims.length) return;
    const c = this.posToCell(oppPlayer, 54);
    const attackerName = this.players[flyingPid].name;

    const shieldedUnit = victims.find((v) => v.shielded);
    if (shieldedUnit) {
      victims.forEach((v) => (v.shielded = false));
      if (this.playerKda[flyingPid]) this.playerKda[flyingPid].shieldBreaks += 1;
      this.syncShieldVisuals();
      this.spawnShieldBreak(c[0], c[1]);
      this.triggerShake();
      beep(680, 0.16, 'triangle', 0.15);
      this.setMsg(`🛡️ ${oppPlayer.name} 的护盾成功抵挡了航线击落！`, oppPlayer.uiColor);
      this.recordOffense(oppPid, flyingPid, 0.5);
      if (oppPlayer.type === 'ai') {
        this.emitAiEmote(oppPid, 'gotStomped', 1800, attackerName, {
          probMult: 1.0,
          delayMinMs: 1100,
          delayMaxMs: 3600,
        });
      }
      return;
    }

    const flyerUnit =
      this.planesOf(flyingPid)
        .filter((p) => p.pos === FLIGHT_FROM + FLIGHT_STEP)
        .sort((a, b) => this.compareArrivalOrder(a, b))[0] ?? this.planesOf(flyingPid)[0];
    if (flyerUnit) flyerUnit.stompCount = (flyerUnit.stompCount || 0) + victims.length;

    if (this.playerKda[flyingPid]) this.playerKda[flyingPid].stomps += victims.length;
    if (this.playerKda[oppPid]) this.playerKda[oppPid].stomped += victims.length;
    this.recordTurnKillStreak(flyingPid, victims.length);
    sndCap();
    this.setMsg(`💥 飞越航线，击落 ${oppPlayer.name} 航道敌机！`);
    this.spawnImpact(c[0], c[1]);
    this.triggerShake();
    this.recordStompQuest(oppPid, victims.length);
    this.recordOffense(oppPid, flyingPid, 1.0);
    if (this.players[flyingPid].type === 'ai') {
      const hadGrudge = (this.offenseScores[flyingPid]?.[oppPid] ?? 0) >= 0.95;
      this.emitAiEmote(
        flyingPid,
        hadGrudge ? 'stompRevenge' : 'stompedEnemy',
        1800,
        oppPlayer.name,
        { probMult: hadGrudge ? 1.25 : 1.0, delayMinMs: 700, delayMaxMs: 2800 },
      );
      this.onRetaliationSuccess(flyingPid, oppPid, 'stomp');
    }
    if (oppPlayer.type === 'ai') {
      this.emitAiEmote(oppPid, 'gotStomped', 1600, attackerName, {
        probMult: 1.3,
        delayMinMs: 1200,
        delayMaxMs: 4100,
        allowBystander: true,
      });
    }
    if (victims.length === 1) {
      const v = victims[0];
      v.pos = -1;
      v.shielded = false;
      const b = this.players[v.pid].base[v.idx];
      await this.sendHome(v, b[0], b[1]);
    } else {
      const sorted = [...victims].sort((a, b) => a.idx - b.idx);
      await Promise.all(
        sorted.map((v, idx) => this.knockBackTo(v, Math.max(0, v.pos - (6 + idx)))),
      );
      if (this.disposed) return;
      this.relayout();
      for (const v of sorted) {
        if (this.disposed) break;
        if (v.pos >= 1 && v.pos <= 50) {
          await this.checkHoneyPotLanding(v);
          if (!this.disposed && v.pos >= 1 && v.pos <= 50) {
            await this.checkMysteryLanternLanding(
              v,
              this.planesOf(v.pid).filter((q) => q.pos === v.pos && !q.animating),
            );
          }
        }
      }
    }
    this.syncShieldVisuals();
  }

  private getShieldHuddlePlanForTile(stack: PlaneData[], targetPos: number): ShieldHuddlePlan | null {
    return huddle.getShieldHuddlePlanForTile(this.ctx, stack, targetPos);
  }

  private slideDefendersToHuddle(
    defenderMoves: ShieldHuddlePlan['defenderMoves'],
    dur = 460,
  ): Promise<void[]> {
    return huddle.slideDefendersToHuddle(this.ctx, defenderMoves, dur);
  }

  private async runSameColorAndFlightForStack(
    plane: PlaneData,
    stack: PlaneData[],
    includeCaomeiTalent = true,
  ): Promise<void> {
    if (this.disposed || this.lastCaptureRecoilTriggered) return;
    const P = this.players[plane.pid];
    const setPos = (v: number) =>
      stack.forEach((p) => {
        p.pos = v;
        this.stampArrival(p);
      });
    const hopStack = (
      c: Point2D,
      yaw: number,
      arc: number,
      dur: number,
      sign: number,
      targetPos: number,
      flipMode: 'none' | 'frontFlip' | 'spinLeft' | 'spinRight' = 'none',
      onImpact?: () => void,
    ) => {
      const baseStackCount =
        targetPos !== HOME_END
          ? this.planes.filter(
              (q) => !stack.includes(q) && q.pid === plane.pid && q.pos === targetPos,
            ).length
          : 0;
      const existingAtTarget =
        targetPos !== HOME_END
          ? this.planes.filter(
              (q) => !stack.includes(q) && q.pid === plane.pid && q.pos === targetPos,
            )
          : [];
      const stackStepY = this.getStackStepY(
        this.getPlaneBoardScale(plane, [...existingAtTarget, ...stack]),
      );
      return Promise.all(
        stack.map((p, idx) =>
          this.hopTo(
            p,
            c[0],
            c[1],
            yaw,
            arc,
            dur,
            sign,
            0.12 + (baseStackCount + idx) * stackStepY,
            flipMode,
            idx === 0 ? onImpact : undefined,
          ),
        ),
      );
    };

    const jumpPlus4To = async (targetPos: number) => {
      setPos(targetPos);
      const c = this.posToCell(P, targetPos);
      const yaw = this.faceTravelDir(plane);
      const flipMode =
        stack.length >= 2 ? (this.rng.next() < 0.5 ? 'spinLeft' : 'spinRight') : 'frontFlip';

      const enemiesOnRing =
        targetPos >= 1 && targetPos <= 50 && !this.hasGlobalEvent('wishDirect')
          ? this.planes.filter(
              (q) =>
                q.pid !== plane.pid &&
                q.pos >= 1 &&
                q.pos <= 50 &&
                this.ringIndexOf(q) === (P.start + 2 + targetPos) % 52,
            )
          : [];
      const hasShieldedEnemy = enemiesOnRing.some((e) => e.shielded);

      if (hasShieldedEnemy) {
        // 大跳落点遇带泡泡罩敌方：Step 1 直接踩在敌方头顶破盾，Step 2 破盾后从头上跳过去进入挤脸站位
        const enemyTopY = enemiesOnRing.reduce(
          (best, e) =>
            Math.max(best, e.mesh.position.y + 0.62 * ((e.mesh.scale.y || 0.92) / 0.92)),
          0.74,
        );
        const myStepY = this.getStackStepY(this.getPlaneBoardScale(plane, stack));
        let jumpCap: Promise<number> | null = null;
        await Promise.all(
          stack.map((p, idx) =>
            this.hopTo(
              p,
              c[0],
              c[1],
              yaw,
              1.65,
              600,
              1,
              enemyTopY + idx * myStepY,
              flipMode,
              idx === 0
                ? () => {
                    jumpCap = this.captureAt(plane);
                  }
                : undefined,
            ),
          ),
        );
        if (jumpCap) await jumpCap;
        if (this.disposed || this.lastCaptureRecoilTriggered) return;

        // 破盾之后从头上跳过去：敌方滑入挤脸位，我方以灵巧小弧线越过头顶落定前方
        const huddlePlan = this.getShieldHuddlePlanForTile(stack, targetPos);
        if (huddlePlan) {
          await Promise.all([
            this.slideDefendersToHuddle(huddlePlan.defenderMoves, 440),
            ...stack.map((p, idx) =>
              this.hopTo(
                p,
                huddlePlan.myX,
                huddlePlan.myZ,
                huddlePlan.myYaw,
                0.76,
                440,
                1,
                0.12 + idx * huddlePlan.myStepY,
                'none',
              ),
            ),
          ]);
        } else {
          await hopStack(c, yaw, 0.72, 420, 1, targetPos, 'none');
        }
        if (!this.disposed) this.relayout();
        return;
      }

      // 许愿直达共格时，提前滑开敌方避免重叠
      const wishPlan = this.getShieldHuddlePlanForTile(stack, targetPos);
      if (wishPlan) {
        let wishCap: Promise<number> | null = null;
        await Promise.all([
          this.slideDefendersToHuddle(wishPlan.defenderMoves, 920),
          ...stack.map((p, idx) =>
            this.hopTo(
              p,
              wishPlan.myX,
              wishPlan.myZ,
              wishPlan.myYaw,
              1.95,
              920,
              1,
              0.12 + idx * wishPlan.myStepY,
              flipMode,
              idx === 0
                ? () => {
                    wishCap = this.captureAt(plane);
                  }
                : undefined,
            ),
          ),
        ]);
        if (wishCap) await wishCap;
        if (!this.disposed) this.relayout();
        return;
      }

      let jumpCap: Promise<number> | null = null;
      await hopStack(c, yaw, 1.95, 920, 1, targetPos, flipMode, () => {
        jumpCap = this.captureAt(plane);
      });
      if (jumpCap) await jumpCap;
    };

    if (
      includeCaomeiTalent &&
      P.key === 'caomei' &&
      (this.talentCharges[plane.pid] ?? 0) > 0 &&
      plane.pos >= 1 &&
      plane.pos <= 48 &&
      plane.pos % 4 !== 2
    ) {
      const rem = plane.pos % 4;
      const delta = rem < 2 ? 2 - rem : 6 - rem;
      const nextOwn = plane.pos + delta;
      if (nextOwn <= 49) {
        this.talentCharges[plane.pid] -= 1;
        await this.sleep(240);
        if (this.disposed) return;
        this.setMsg(`🍓 ${P.name} 触发「元气蹦跳」，补步至同色格！`, P.uiColor);
        this.showPieceSpeech(plane, '🍓 触发天赋，补步踩上同色格', 2800);
        beep(660, 0.12, 'triangle', 0.14);
        setPos(nextOwn);
        const huddlePlan = this.getShieldHuddlePlanForTile(stack, nextOwn);
        let talentCap: Promise<number> | null = null;
        if (huddlePlan) {
          await Promise.all([
            this.slideDefendersToHuddle(huddlePlan.defenderMoves, 460),
            ...stack.map((p, idx) =>
              this.hopTo(
                p,
                huddlePlan.myX,
                huddlePlan.myZ,
                huddlePlan.myYaw,
                0.72,
                460,
                1,
                0.12 + idx * huddlePlan.myStepY,
                'none',
                idx === 0
                  ? () => {
                      talentCap = this.captureAt(plane);
                    }
                  : undefined,
              ),
            ),
          ]);
        } else {
          await hopStack(
            this.posToCell(P, nextOwn),
            this.faceTravelDir(plane),
            0.72,
            460,
            1,
            nextOwn,
            'none',
            () => {
              talentCap = this.captureAt(plane);
            },
          );
        }
        if (talentCap) await talentCap;
        if (this.disposed || this.lastCaptureRecoilTriggered) return;
        await this.checkHoneyPotLanding(plane);
        if (this.disposed) return;
      }
    }

    if (plane.pos >= 1 && plane.pos <= 49 && plane.pos % 4 === 2) {
      await this.sleep(320);
      if (this.disposed || this.lastCaptureRecoilTriggered) return;
      if (plane.pos === FLIGHT_FROM && !this.hasGlobalEvent('flightRest')) {
        this.setMsg('🌀 踏上飞行航线，直飞对面！');
        sndCap();
        const cFrom = this.posToCell(P, plane.pos);
        setPos(plane.pos + FLIGHT_STEP);
        const cTo = this.posToCell(P, plane.pos);
        await Promise.all([
          this.flyAsPlane(stack, cFrom, cTo, lineOf(P), 2200),
          new Promise<void>((res) =>
            this.after(980, () => {
              this.captureFlyCross(plane.pid).then(res);
            }),
          ),
        ]);
        await this.captureAt(plane);
        if (!this.disposed && !this.lastCaptureRecoilTriggered) {
          await this.checkHoneyPotLanding(plane);
        }
        await this.sleep(320);
        if (this.disposed || this.lastCaptureRecoilTriggered) return;
        this.setMsg('⚡ 同色顺风再跳 4 格！');
        beep(540, 0.12, 'triangle', 0.14);
        await jumpPlus4To(plane.pos + 4);
        if (!this.disposed && !this.lastCaptureRecoilTriggered) {
          await this.checkHoneyPotLanding(plane);
        }
      } else {
        this.setMsg('⚡ 落在己方颜色格，跳跃前进 4 格！');
        beep(540, 0.12, 'triangle', 0.14);
        await jumpPlus4To(plane.pos + 4);
        if (!this.disposed && !this.lastCaptureRecoilTriggered) {
          await this.checkHoneyPotLanding(plane);
        }
        if (
          !this.disposed &&
          !this.lastCaptureRecoilTriggered &&
          plane.pos === FLIGHT_FROM &&
          !this.hasGlobalEvent('flightRest')
        ) {
          await this.sleep(320);
          if (this.disposed) return;
          this.setMsg('🌀 连跳触发飞行航线，直飞对面！');
          sndCap();
          const cFrom = this.posToCell(P, plane.pos);
          setPos(plane.pos + FLIGHT_STEP);
          const cTo = this.posToCell(P, plane.pos);
          await Promise.all([
            this.flyAsPlane(stack, cFrom, cTo, lineOf(P), 2200),
            new Promise<void>((res) =>
              this.after(980, () => {
                this.captureFlyCross(plane.pid).then(res);
              }),
            ),
          ]);
          await this.captureAt(plane);
          if (!this.disposed && !this.lastCaptureRecoilTriggered) {
            await this.checkHoneyPotLanding(plane);
          }
        }
      }
    }
  }

  private async performMove(rawPlane: PlaneData, die: number): Promise<void> {
    this.lastCaptureRecoilTriggered = false;
    const plane = this.resolveBottomOfStack(rawPlane);
    this.phase = 'moving';
    this.deadline = null;
    this.clearHL();
    this.camFollowPlane = plane;
    this.camFollowObj = plane.mesh;
    this.camFollowCloseup = false;
    this.emitSnapshot();

    const P = this.players[plane.pid];
    const stack =
      plane.pos === -1 || plane.pos === 0
        ? [plane]
        : this.planesOf(plane.pid)
            .filter((p) => p.pos === plane.pos && p.pos !== HOME_END)
            .sort((a, b) => this.compareArrivalOrder(a, b));
    const sync = (fn: (p: PlaneData, idx: number) => Promise<void>) =>
      Promise.all(stack.map((p, i) => fn(p, i)));
    const setPos = (v: number) =>
      stack.forEach((p) => {
        p.pos = v;
        this.stampArrival(p);
      });
    const stackHadShield = stack.some((p) => p.shielded);
    const countExistingAt = (pos: number, includeOthers = false) => {
      if (pos <= 0) return 0;
      if (includeOthers && pos <= 50) {
        const targetRing = (P.start + 2 + pos) % 52;
        return this.planes.filter(
          (q) =>
            !stack.includes(q) &&
            q.pos >= 1 &&
            q.pos <= 50 &&
            this.ringIndexOf(q) === targetRing,
        ).length;
      }
      return this.planes.filter(
        (q) => !stack.includes(q) && q.pid === plane.pid && q.pos === pos,
      ).length;
    };
    const hopAll = (
      c: Point2D,
      yaw: number,
      arc: number,
      dur: number,
      sign: number,
      targetPos?: number,
      flipMode: 'none' | 'frontFlip' | 'spinLeft' | 'spinRight' = 'none',
      onImpact?: () => void,
      isPassThrough = false,
    ) => {
      const baseStackCount =
        targetPos !== undefined && targetPos !== HOME_END
          ? countExistingAt(targetPos, isPassThrough)
          : 0;
      const existingAtTarget =
        targetPos !== undefined && targetPos !== HOME_END
          ? this.planes.filter((q) =>
              isPassThrough && targetPos <= 50
                ? !stack.includes(q) &&
                  q.pos >= 1 &&
                  q.pos <= 50 &&
                  this.ringIndexOf(q) === (P.start + 2 + targetPos) % 52
                : !stack.includes(q) && q.pid === plane.pid && q.pos === targetPos,
            )
          : [];
      const stackStepY = this.getStackStepY(
        this.getPlaneBoardScale(plane, [...existingAtTarget, ...stack]),
      );
      return sync((p, idx) =>
        this.hopTo(
          p,
          c[0],
          c[1],
          yaw,
          arc,
          dur,
          sign,
          0.12 + (baseStackCount + idx) * stackStepY,
          flipMode,
          idx === 0 ? onImpact : undefined,
        ),
      );
    };

    if (plane.pos === -1) {
      setPos(0);
      const c = this.posToCell(P, 0);
      const existingOnStart = this.planesOf(plane.pid)
        .filter((p) => p !== plane && p.pos === 0)
        .sort((a, b) => this.compareArrivalOrder(a, b));
      const alreadyOnStart = existingOnStart.length;
      const nextTotal = Math.min(alreadyOnStart + 1, 4);
      const baseYaw = this.faceTravelDir(plane);
      const huddle = this.getStartHuddlePose(alreadyOnStart, nextTotal, baseYaw);
      this.setMsg('✈️ 登上 START 起点台！');
      beep(660, 0.12, 'triangle', 0.14);

      const shiftTasks = existingOnStart.map((ep, k) => {
        const targetHuddle = this.getStartHuddlePose(k, nextTotal, baseYaw);
        const tx = c[0] + targetHuddle.dx;
        const tz = c[1] + targetHuddle.dz;
        const tyaw = baseYaw + targetHuddle.yawOff;
        const sx = ep.mesh.position.x;
        const sz = ep.mesh.position.z;
        const syaw = ep.mesh.rotation.y;
        ep.animating = true;
        return this.tween(540, (t) => {
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const nx = sx + (tx - sx) * ease;
          const nz = sz + (tz - sz) * ease;
          const nyaw = lerpAngle(syaw, tyaw, ease);
          ep.mesh.position.set(nx, 0.12, nz);
          ep.mesh.rotation.set(0, nyaw, 0);
          ep.mesh.userData.stackBaseX = nx;
          ep.mesh.userData.stackBaseZ = nz;
          ep.mesh.userData.stackBaseYaw = nyaw;
        }).then(() => {
          ep.animating = false;
        });
      });

      await Promise.all([
        this.hopTo(
          plane,
          c[0] + huddle.dx,
          c[1] + huddle.dz,
          baseYaw + huddle.yawOff,
          0.95,
          820,
          1,
        ),
        ...shiftTasks,
      ]);
      if ((P.key === 'bubu' || P.key === 'mocha') && (this.talentCharges[plane.pid] ?? 0) > 0) {
        this.talentCharges[plane.pid] -= 1;
        plane.shielded = true;
        this.syncShieldVisuals();
        beep(740, 0.14, 'triangle', 0.14);
        this.setMsg(
          P.key === 'bubu'
            ? `🛡️ ${P.name} 触发「三盾守门」，起飞自带泡泡罩！`
            : `🍵 ${P.name} 触发「茶香反震」，首熊起飞自带泡泡罩！`,
          P.uiColor,
        );
        this.showPieceSpeech(
          plane,
          P.key === 'bubu' ? '🛡️ 触发天赋，起飞自带泡泡罩' : '🫧 触发天赋，首熊起飞自带泡泡罩',
          2800,
        );
      }
      this.relayout();
      await this.sleep(320);
    } else {
      const leftStart = plane.pos === 0;
      const leftMixedRing =
        plane.pos >= 1 &&
        plane.pos <= 50 &&
        this.planes.some(
          (q) =>
            q.pid !== plane.pid &&
            q.pos >= 1 &&
            q.pos <= 50 &&
            this.ringIndexOf(q) === this.ringIndexOf(plane),
        );
      const startedOuterForGlobalBoost = plane.pos <= 50;
      const boostEventId: RandomEventId | null =
        startedOuterForGlobalBoost && this.hasGlobalEvent('koiTailwind')
          ? 'koiTailwind'
          : startedOuterForGlobalBoost && this.hasGlobalEvent('cityFireworks')
            ? 'cityFireworks'
            : null;
      let effectiveSteps = die;
      if (plane.pos <= 50) {
        if (this.hasGlobalEvent('headwind')) effectiveSteps = Math.max(1, effectiveSteps - 1);
      }
      const noBounce = this.hasGlobalEvent('wishDirect') || this.hasGlobalEvent('cityFireworks');
      const walkSteps = async (stepsCount: number, isInitialWalk: boolean) => {
        let curStep = plane.pos;
        let dir = 1;
        for (let i = 0; i < stepsCount; i++) {
          if (curStep === HOME_END) {
            if (noBounce) break;
            dir = -1;
          } else if (dir === -1 && curStep <= 51) {
            dir = 1;
          }
          curStep += dir;
          setPos(curStep);
          if (isInitialWalk && (leftStart || leftMixedRing) && i === 0) {
            stack.forEach((p) => (p.animating = true));
            this.relayout();
          }
          const c = this.posToCell(P, curStep);
          const yaw = curStep === HOME_END ? P.finalYaw : this.faceTravelDir(plane);
          sndHop();
          let stepCapturePromise: Promise<number> | null = null;
          const isLastStep = i === stepsCount - 1 || (noBounce && curStep === HOME_END);
          const huddlePlan = isLastStep ? this.getShieldHuddlePlanForTile(stack, curStep) : null;
          if (huddlePlan) {
            await Promise.all([
              this.slideDefendersToHuddle(huddlePlan.defenderMoves, 460),
              ...stack.map((p, idx) =>
                this.hopTo(
                  p,
                  huddlePlan.myX,
                  huddlePlan.myZ,
                  huddlePlan.myYaw,
                  0.5,
                  460,
                  i % 2 === 0 ? 1 : -1,
                  0.12 + idx * huddlePlan.myStepY,
                  'none',
                  idx === 0
                    ? () => {
                        stepCapturePromise = this.captureAt(plane);
                      }
                    : undefined,
                ),
              ),
            ]);
          } else {
            await hopAll(
              c,
              yaw,
              0.5,
              460,
              i % 2 === 0 ? 1 : -1,
              curStep,
              'none',
              isLastStep
                ? () => {
                    stepCapturePromise = this.captureAt(plane);
                  }
                : undefined,
              !isLastStep,
            );
          }
          if (this.disposed) return;
          if (!isLastStep) {
            await this.sleep(80);
            if (this.disposed) return;
          } else if (stepCapturePromise) {
            await stepCapturePromise;
          }
          if (isLastStep) break;
        }
        if (dir === -1) {
          this.setMsg(
            curStep > 50
              ? `↩️ 点数超出，回弹至航道第 ${curStep - 50} 格`
              : `↩️ 点数超出，回弹至第 ${curStep} 格`,
          );
        }
      };

      await walkSteps(effectiveSteps, true);
      if (this.disposed) return;

      await this.checkHoneyPotLanding(plane);
      if (this.disposed) return;
      const lanternMovedBear = await this.checkMysteryLanternLanding(plane, stack);

      const finishMoveTail = async () => {
        if (this.disposed) return;
        if (
          !this.lastCaptureRecoilTriggered &&
          P.key === 'haiyan' &&
          (this.talentCharges[plane.pid] ?? 0) > 0 &&
          plane.pos >= 50 &&
          plane.pos < HOME_END
        ) {
          this.talentCharges[plane.pid] -= 1;
          await this.sleep(260);
          if (this.disposed) return;
          const goalBear = stack[stack.length - 1];
          const remainingInStack = stack.filter((p) => p !== goalBear);
          this.camFollowPlane = goalBear;
          this.camFollowObj = goalBear.mesh;
          this.setMsg(
            `🌊 ${P.name} 触发「顺风破蛋」，${stack.length > 1 ? '顶部 1 只小熊' : '首熊'}顺风滑入终点！`,
            P.uiColor,
          );
          this.showPieceSpeech(goalBear, '🌊 触发天赋，走廊直通终点', 3200);
          beep(740, 0.18, 'triangle', 0.16);
          goalBear.pos = HOME_END;
          goalBear.shielded = false;
          this.stampArrival(goalBear);
          if (remainingInStack.length > 0 && stackHadShield) {
            remainingInStack.forEach((p, idx) => (p.shielded = idx === 0));
          }
          this.syncShieldVisuals();
          if (remainingInStack.length > 0) {
            this.relayout();
          }
          const goalCell = this.posToCell(P, HOME_END);
          await this.hopTo(
            goalBear,
            goalCell[0],
            goalCell[1],
            P.finalYaw,
            1.35,
            720,
            1,
            0.12,
            'frontFlip',
          );
        }

        if (this.disposed) return;
        const goalBears = stack.filter((p) => p.pos === HOME_END);
        const remainingStack = stack.filter((p) => p.pos !== HOME_END);
        if (goalBears.length > 0) {
          goalBears.forEach((p) => (p.shielded = false));
          if (remainingStack.length > 0 && stackHadShield) {
            remainingStack.forEach((p, idx) => (p.shielded = idx === 0));
          }
          this.syncShieldVisuals();
          beep(784, 0.2, 'triangle', 0.16);
          this.setMsg(
            goalBears.length > 1 ? `🏁 ${goalBears.length} 只小熊一起到达终点！` : '🏁 一只小熊到达终点！',
          );
          if (P.type === 'ai') {
            this.emitAiEmote(plane.pid, 'goal', 1800, undefined, {
              probMult: 1.25,
              delayMinMs: 750,
              delayMaxMs: 2800,
              allowBystander: true,
            });
          }
          this.relayout();
          this.syncTimeOfDay();
          await Promise.all(goalBears.map((p) => this.celebrateGoal(p)));
          if (!this.disposed && !this.planesOf(plane.pid).every((p) => p.pos === HOME_END)) {
            const nextStage = this.getProgressStage();
            if (nextStage !== this.eventStage) {
              this.eventStage = nextStage;
              this.stageRounds = 0;
              setBgmStage(nextStage);
              const fb = this.activeGlobalEvents.find((ev) => ev.isFallback);
              if (fb) {
                fb.pendingEndInfo = {
                  actorName: P.name,
                  actorCharKey: P.key,
                  actionLabel: '冲线破局',
                };
              }
            }
          }
        }
        this.relayout();
        if (remainingStack.length > 0) {
          await this.checkHoneyPotLanding(remainingStack[0]);
          if (!this.disposed) {
            await this.checkMysteryLanternLanding(remainingStack[0], remainingStack);
          }
        } else if (goalBears.length === 0) {
          await this.checkHoneyPotLanding(plane);
          if (!this.disposed) {
            await this.checkMysteryLanternLanding(plane, stack);
          }
        }
        this.emitSnapshot();

        const willRollAgain = this.consumeExtraRoll(die);

        if (this.planesOf(plane.pid).every((p) => p.pos === HOME_END)) {
          const curFinishRound = Math.max(1, this.playerTurnCount[plane.pid] || 1);
          if (!this.finishedOrder.includes(plane.pid)) {
            this.finishedOrder.push(plane.pid);
            this.finishedRound[plane.pid] = curFinishRound;
          }
          const rank = this.getFinishRank(plane.pid) ?? this.finishedOrder.length;
          const tiedCount = this.finishedOrder.filter(
            (id) => this.finishedRound[id] === curFinishRound,
          ).length;
          const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉';
          const rankLabel = tiedCount > 1 ? `并列第 ${rank} 名` : `第 ${rank} 名`;

          if (!this.hasPendingRoundFinishers()) {
            this.setMsg(`${medal} ${P.name} 获得${rankLabel}！`);
            this.emitSnapshot();
            await this.waitForActionSpeech(160);
            if (this.disposed) return;
            this.camFollowPlane = null;
            this.camFollowObj = null;
            this.camFollowCloseup = false;
            this.showWin(this.finishedOrder[0]);
            return;
          }

          const finishLimit = Math.min(3, Math.max(1, this.players.length - 1));
          this.setMsg(
            this.finishedOrder.length >= finishLimit
              ? `${medal} ${P.name} 暂列${rankLabel}，等待本轮其余玩家行动结算~`
              : `${medal} ${P.name} 获得${rankLabel}！`,
          );
          sndWin();
          this.emitSnapshot();
          await this.sleep(700);
          if (this.disposed) return;
          await this.waitForActionSpeech(160);
          if (this.disposed) return;
          this.camFollowPlane = null;
          this.camFollowObj = null;
          this.camFollowCloseup = false;
          this.endTurn(false);
          return;
        }

        await this.sleep(450);
        if (this.disposed) return;
        await this.waitForActionSpeech(160);
        if (this.disposed) return;
        if (this.camFollowPlane && this.camMode === 'follow' && !this.camUserInteracting) {
          const home = this.getHomeCameraPose();
          cameraRig.syncCameraGoalPreserveAzimuth(this.ctx, home.tx, home.ty, home.tz, home.radius, home.phi);
        }
        this.camFollowPlane = null;
        this.camFollowObj = null;
        this.camFollowCloseup = false;

        // 踩中商店格子：15 秒内从 3 张不重复随机道具卡中选择 1 张
        if (plane.pos >= 1 && plane.pos <= 50 && this.ringIndexOf(plane) === (P.start + 40) % 52) {
          const offer = this.pickUniqueShopOffer(plane.pid);
          if (this.isAI() || this.gmAutoPlay) {
            const chosen = this.aiChooseShopItem(offer, plane.pid);
            this.grantItem(plane.pid, chosen);
            const def = ITEM_DEFS[chosen];
            beep(740, 0.12, 'triangle', 0.14);
            this.setMsg(`🏪 ${P.name} 踏入商店，选择了 ${def.icon} ${def.name}！`, P.uiColor);
            this.showPieceSpeech(plane, `🏪 购入 ${def.icon}${def.name}`, 2600);
            this.showShopSplash(P, chosen);
            this.emitAiEmote(plane.pid, 'shopPick', 1400);
            this.emitSnapshot();
            await this.sleep(750);
            if (!this.disposed) this.endTurn(willRollAgain);
            return;
          } else {
            this.shopOffer = offer;
            this.shopPid = plane.pid;
            this.shopPendingAgain = willRollAgain;
            this.shopDeadline = this.timeMs + 15000;
            this.lastShopSec = 15;
            this.phase = 'shopChoice';
            beep(840, 0.14, 'triangle', 0.15);
            this.setMsg(`🏪 ${P.name} 踏入道具商店，请于 15 秒内挑选 1 张道具卡！`, P.uiColor);
            this.emitSnapshot();
            return;
          }
        }

        this.endTurn(willRollAgain);
      };

      const applyPostMoveBoostAndFinish = async () => {
        if (
          !this.disposed &&
          !this.lastCaptureRecoilTriggered &&
          !lanternMovedBear &&
          boostEventId &&
          plane.pos < HOME_END
        ) {
          await this.sleep(260);
          if (this.disposed) return;
          const evDef = RANDOM_EVENT_DEFS[boostEventId];
          this.setMsg(`${evDef.icon} 「${evDef.name}」触发，奇遇额外前进 2 步！`, evDef.accentColor);
          this.showPieceSpeech(plane, `${evDef.icon} 奇遇加速 +2 步`, 2600);
          beep(698.46, 0.14, 'triangle', 0.14);
          await walkSteps(2, false);
          if (this.disposed) return;
          if (!this.lastCaptureRecoilTriggered && plane.pos < HOME_END) {
            await this.checkHoneyPotLanding(plane);
            if (this.disposed) return;
            const lanternMovedAfterBoost = await this.checkMysteryLanternLanding(plane, stack);
            if (!this.disposed && !this.lastCaptureRecoilTriggered && !lanternMovedAfterBoost) {
              const runPostBoostJump = async () => {
                if (!this.disposed && !this.lastCaptureRecoilTriggered && plane.pos < HOME_END) {
                  await this.runSameColorAndFlightForStack(plane, stack, false);
                }
                await finishMoveTail();
              };
              if (plane.pos >= 1 && plane.pos <= 50 && this.ringIndexOf(plane) === (P.start + 40) % 52) {
                const offer = this.pickUniqueShopOffer(plane.pid);
                if (this.isAI() || this.gmAutoPlay) {
                  const chosen = this.aiChooseShopItem(offer, plane.pid);
                  this.grantItem(plane.pid, chosen);
                  const def = ITEM_DEFS[chosen];
                  beep(740, 0.12, 'triangle', 0.14);
                  this.setMsg(`🏪 ${P.name} 踏入商店，选择了 ${def.icon} ${def.name}！`, P.uiColor);
                  this.showPieceSpeech(plane, `🏪 购入 ${def.icon}${def.name}`, 2600);
                  this.showShopSplash(P, chosen);
                  this.emitAiEmote(plane.pid, 'shopPick', 1400);
                  this.emitSnapshot();
                  await this.sleep(750);
                  await runPostBoostJump();
                  return;
                } else {
                  this.shopOffer = offer;
                  this.shopPid = plane.pid;
                  this.shopPendingAgain = false;
                  this.shopPostAction = runPostBoostJump;
                  this.shopDeadline = this.timeMs + 15000;
                  this.lastShopSec = 15;
                  this.phase = 'shopChoice';
                  beep(840, 0.14, 'triangle', 0.15);
                  this.setMsg(`🏪 ${P.name} 踏入道具商店，请于 15 秒内挑选 1 张道具卡！`, P.uiColor);
                  this.emitSnapshot();
                  return;
                }
              }
              await this.runSameColorAndFlightForStack(plane, stack, false);
            }
          }
        }
        await finishMoveTail();
      };

      const runSameColorAndFlight = async () => {
        if (this.disposed || this.lastCaptureRecoilTriggered || lanternMovedBear) return;
        await this.runSameColorAndFlightForStack(plane, stack, true);
      };

      const continueAfterDirectShop = async () => {
        await runSameColorAndFlight();
        await applyPostMoveBoostAndFinish();
      };

      // 直接踩到商店格子时：先打开商店选购，选购完成后再继续触发同色 +4 大跳/飞行与奇遇加步
      if (plane.pos >= 1 && plane.pos <= 50 && this.ringIndexOf(plane) === (P.start + 40) % 52) {
        const offer = this.pickUniqueShopOffer(plane.pid);
        if (this.isAI() || this.gmAutoPlay) {
          const chosen = this.aiChooseShopItem(offer, plane.pid);
          this.grantItem(plane.pid, chosen);
          const def = ITEM_DEFS[chosen];
          beep(740, 0.12, 'triangle', 0.14);
          this.setMsg(`🏪 ${P.name} 踏入商店，选择了 ${def.icon} ${def.name}！`, P.uiColor);
          this.showPieceSpeech(plane, `🏪 购入 ${def.icon}${def.name}`, 2600);
          this.showShopSplash(P, chosen);
          this.emitAiEmote(plane.pid, 'shopPick', 1400);
          this.emitSnapshot();
          await this.sleep(750);
          await continueAfterDirectShop();
          return;
        } else {
          this.shopOffer = offer;
          this.shopPid = plane.pid;
          this.shopPendingAgain = false;
          this.shopPostAction = continueAfterDirectShop;
          this.shopDeadline = this.timeMs + 15000;
          this.lastShopSec = 15;
          this.phase = 'shopChoice';
          beep(840, 0.14, 'triangle', 0.15);
          this.setMsg(`🏪 ${P.name} 踏入道具商店，请于 15 秒内挑选 1 张道具卡！`, P.uiColor);
          this.emitSnapshot();
          return;
        }
      }

      await runSameColorAndFlight();
      await applyPostMoveBoostAndFinish();
      return;
    }

    if (this.disposed) return;
    this.relayout();
    this.emitSnapshot();
    const willRollAgainAfterTakeoff = this.consumeExtraRoll(die);
    await this.sleep(450);
    if (this.disposed) return;
    await this.waitForActionSpeech(160);
    if (this.disposed) return;
    if (this.camFollowPlane && this.camMode === 'follow' && !this.camUserInteracting) {
      const home = this.getHomeCameraPose();
      cameraRig.syncCameraGoalPreserveAzimuth(this.ctx, home.tx, home.ty, home.tz, home.radius, home.phi);
    }
    this.camFollowPlane = null;
    this.camFollowObj = null;
    this.camFollowCloseup = false;
    this.endTurn(willRollAgainAfterTakeoff);
  }

  private endTurn(again: boolean): void {
    if (this.phase === 'over' || this.disposed) return;
    if (again) {
      if (this.pendingExtraRoll) {
        // 本次掷出 6 触发免费连投导致再来一口小饼干尚未消耗，下次投骰默认自动选中
        this.armedRefuel = true;
        this.refuelCarriedOver = true;
      }
      this.setMsg(this.lanternExtraRollActive ? '🎲 吉星连掷！再摇一次~' : '🎲 奖励再掷一次！');
      this.beginRollPhase(true);
      return;
    }
    const justEndedPid = this.turn;
    this.totalCompletedTurns += 1;
    lanternEvents.updateMegaStackMissileBoost(this.ctx, justEndedPid);
    if (this.finishedOrder.length > 0 && !this.hasPendingRoundFinishers()) {
      this.camFollowPlane = null;
      this.camFollowObj = null;
      this.camFollowCloseup = false;
      this.showWin(this.finishedOrder[0]);
      return;
    }

    const curRound = Math.max(1, ...this.playerTurnCount);
    const isRoundEnd = this.players.every(
      (_, pid) =>
        this.finishedOrder.includes(pid) ||
        (this.playerTurnCount[pid] ?? 0) >= curRound,
    );
    const activePids = this.players
      .map((_, pid) => pid)
      .filter((pid) => !this.finishedOrder.includes(pid));

    // 只有保底「满城烟火起」放到每轮结束时结算，普通全局事件各自按每名未完赛玩家的行动轮次独立计数，互不冲突
    if (this.activeGlobalEvents.length > 0) {
      const fbToEnd = isRoundEnd
        ? this.activeGlobalEvents.find((ev) => ev.isFallback && ev.pendingEndInfo)
        : undefined;
      const nextGlobalEvents: FlightChessEngine['activeGlobalEvents'] = [];
      const endedLabels: string[] = [];
      let firstEndedColor = '';
      for (const ev of this.activeGlobalEvents) {
        if (ev.isFallback) {
          nextGlobalEvents.push(ev);
          continue;
        }
        if (ev.skipFirstTurnTick) {
          ev.skipFirstTurnTick = false;
          nextGlobalEvents.push(ev);
          continue;
        }
        if (!ev.actedPidsThisRound) ev.actedPidsThisRound = new Set<number>();
        ev.actedPidsThisRound.add(justEndedPid);
        if (activePids.length > 0 && activePids.every((pid) => ev.actedPidsThisRound!.has(pid))) {
          ev.actedPidsThisRound.clear();
          ev.remainingRounds -= 1;
          if (ev.remainingRounds <= 0) {
            const endedDef = RANDOM_EVENT_DEFS[ev.id];
            endedLabels.push(`${endedDef.icon} 「${endedDef.name}」`);
            if (!firstEndedColor) firstEndedColor = endedDef.accentColor;
            continue;
          }
        }
        nextGlobalEvents.push(ev);
      }
      this.activeGlobalEvents = nextGlobalEvents;
      if (endedLabels.length > 0) {
        this.syncFlightRouteVisuals();
        this.setMsg(
          `${endedLabels.join('、')}已结束，棋盘恢复常态~`,
          firstEndedColor,
          3400,
        );
      }
      if (fbToEnd?.pendingEndInfo) {
        const info = fbToEnd.pendingEndInfo;
        this.endCityFireworks(info.actorName, info.actorCharKey, info.actionLabel);
      }
    }

    // 棋盘上的蜂蜜罐分别独立倒计时（每个持续 10 轮，确保场上每只熊经历完整 10 轮）
    if (this.honeyPots.length > 0) {
      let expiredCount = 0;
      const nextPots: FlightChessEngine['honeyPots'] = [];
      for (const hp of this.honeyPots) {
        if (hp.skipFirstTurnTick) {
          hp.skipFirstTurnTick = false;
          nextPots.push(hp);
          continue;
        }
        hp.actedPids.add(justEndedPid);
        if (activePids.length > 0 && activePids.every((pid) => hp.actedPids.has(pid))) {
          hp.actedPids.clear();
          hp.remainingRounds -= 1;
        }
        if (hp.remainingRounds > 0) {
          nextPots.push(hp);
        } else {
          expiredCount += 1;
        }
      }
      this.honeyPots = nextPots;
      this.syncHoneyPotMeshes();
      if (expiredCount > 0) {
        this.setMsg(
          '🍯 棋盘上的蜂蜜罐倒计时结束，已自然融化~',
          RANDOM_EVENT_DEFS.honeyNap.accentColor,
          3000,
        );
      }
    }

    let steps = 0;
    do {
      this.turn = (this.turn + 1) % this.players.length;
      steps++;
    } while (
      steps < this.players.length &&
      this.finishedOrder.includes(this.turn)
    );
    this.sixChain = 0;
    this.turnStompKills = 0;
    this.turnUsedAtkDef = false;
    this.turnUsedDef = false;
    this.armedSixDie = false;
    this.armedTwinDice = false;
    this.armedRefuel = false;
    this.refuelCarriedOver = false;
    this.pendingExtraRoll = false;
    this.pendingLanternExtraRoll = false;
    this.lanternExtraRollActive = false;
    this.suppressSixBonusThisRoll = false;
    this.pendingItemTarget = null;
    this.targetChoices = [];
    this.twinDice = null;
    this.twinDiceUsedForRoll = false;
    this.actionSpeechUntilMs = 0;
    this.beginRollPhase(false);
  }

  private focusTurn(): void {
    cameraRig.focusTurn(this.ctx);
  }

  private beginRollPhase(isBonus = false): void {
    this.isBonusRollThisTurn = isBonus;
    const curTurnSeq = ++this.turnSeq;
    let shouldPlayFireworksGame = false;
    if (!isBonus && this.playerTurnCount[this.turn] !== undefined) {
      this.playerTurnCount[this.turn] += 1;
      shouldPlayFireworksGame = this.tickRoundEventPacing();
    }
    if (shouldPlayFireworksGame) {
      this.startFireworksCoopGame(() => {
        if (!this.disposed && this.phase !== 'over') {
          this.continueBeginRollPhase(isBonus, curTurnSeq);
        }
      });
      return;
    }
    this.continueBeginRollPhase(isBonus, curTurnSeq);
  }

  private continueBeginRollPhase(isBonus: boolean, curTurnSeq: number): void {
    this.focusTurn();
    if (!isBonus && this.honeyNapSkip[this.turn]) {
      this.honeyNapSkip[this.turn] = false;
      const P = this.cur();
      const activeBear =
        this.planesOf(this.turn).find((p) => p.pos >= 1 && p.pos < HOME_END) ??
        this.planesOf(this.turn).find((p) => p.pos >= 0 && p.pos < HOME_END) ??
        this.planesOf(this.turn)[0];
      if (activeBear) {
        const c = this.posToCell(P, Math.max(0, activeBear.pos));
        this.spawnHoneySplashFx(c[0], c[1]);
        this.showPieceSpeech(activeBear, '🍯 蜂蜜醉昏昏…本回合跳过投骰子 zZZ', 2600);
      }
      sndLanternEvent('mischief', 'honeyNap');
      this.setMsg(
        `🍯 ${P.name} 受「蜂蜜醉昏昏」影响，本回合跳过投骰子！`,
        RANDOM_EVENT_DEFS.honeyNap.accentColor,
        3200,
      );
      this.phase = 'aiWait';
      this.deadline = null;
      this.emitSnapshot();
      this.after(1400, () => {
        if (!this.disposed && this.phase !== 'over') {
          this.planesOf(this.turn).forEach((p) => {
            p.honeySleep = false;
            if (!p.animating) this.resetBearRig(p);
          });
          this.relayout();
          this.endTurn(false);
        }
      });
      return;
    }
    if (this.isAI()) {
      this.phase = 'aiWait';
      this.deadline = null;
      this.emitSnapshot();
      // 轮到 AI 时，有性格概率提前说一句（掷骰前）
      this.emitAiEmote(this.turn, 'preRoll', 2800, undefined, {
        probMult: isBonus ? 1.2 : 1.0,
        delayMinMs: 220,
        delayMaxMs: 800,
        requireTurnSeq: curTurnSeq,
        allowFollowUp: false,
      });
      // 上一轮结束后，AI 等待 1.5 秒再开始操作
      this.after(1500, () => {
        if (this.disposed || this.phase !== 'aiWait') return;
        void this.aiTryUseItems().then((usedItem) => {
          if (this.disposed || this.phase !== 'aiWait') return;
          if (usedItem) {
            // 使用完任意道具后，等待 1.5 秒再投骰子
            this.after(1500, () => {
              if (!this.disposed && this.phase === 'aiWait') this.doRoll();
            });
          } else {
            this.doRoll();
          }
        });
      });
    } else {
      this.phase = 'awaitRoll';
      this.deadline = this.timeMs + TIMEOUT;
      sndYourTurn();
      this.showTurnSplash(this.cur(), isBonus);
      if (this.gmAutoPlay) {
        this.after(700, () => this.runGmAutoRoll());
      }
      // 玩家思考期间，旁观 AI 按性格概率延后或分批闲聊/催促
      const aiWatchers = this.players
        .map((pl, idx) => ({ pl, idx }))
        .filter((x) => x.pl.type === 'ai');
      if (aiWatchers.length > 0) {
        const watcher = aiWatchers[Math.floor(this.rng.next() * aiWatchers.length)];
        this.emitAiEmote(watcher.idx, 'watchHuman', 3400, undefined, {
          probMult: 0.9,
          delayMinMs: 2600,
          delayMaxMs: 7400,
          requireTurnSeq: curTurnSeq,
          allowFollowUp: true,
        });
      }
    }
  }

  private simulateMoveOutcome(p: PlaneData, die: number) {
    return aiBrain.simulateMoveOutcome(p, die);
  }

  private aiPick(cands: { plane: PlaneData }[]) {
    return aiBrain.aiPick(this.ctx, cands);
  }

  private getFinishRank(pid: number): number | null {
    if (!this.finishedOrder.includes(pid)) return null;
    const r = this.finishedRound[pid];
    if (r === null || r === undefined) {
      return this.finishedOrder.indexOf(pid) + 1;
    }
    let earlierCount = 0;
    for (const otherPid of this.finishedOrder) {
      const or = this.finishedRound[otherPid];
      if (or !== null && or !== undefined && or < r) {
        earlierCount += 1;
      }
    }
    return earlierCount + 1;
  }

  private hasPendingRoundFinishers(): boolean {
    const finishLimit = Math.min(3, Math.max(1, this.players.length - 1));
    if (this.finishedOrder.length < finishLimit) return true;
    if (this.finishedOrder.length >= this.players.length) return false;
    const firstPid = this.finishedOrder[0];
    const firstFinishRound =
      firstPid !== undefined ? (this.finishedRound[firstPid] ?? 0) : 0;
    // 若第1名刚好在本轮完赛且仍有未完赛真人玩家尚未在本轮行动，则等待该真人玩家完成本轮行动以判定是否并列第1
    const hasHumanFirstContender = this.players.some(
      (pl, pid) =>
        pl.type === 'human' &&
        !this.finishedOrder.includes(pid) &&
        (this.playerTurnCount[pid] ?? 0) < firstFinishRound,
    );
    if (hasHumanFirstContender) return true;
    // 2人局保留同轮并列第1名判定；3~4人局达成完赛席位（第3名完赛）直接弹出结算
    if (this.players.length <= 2) {
      return this.players.some(
        (_, pid) =>
          !this.finishedOrder.includes(pid) &&
          (this.playerTurnCount[pid] ?? 0) < firstFinishRound,
      );
    }
    return false;
  }

  private getRankings(): number[] {
    const remaining = this.players
      .map((_, i) => i)
      .filter((i) => !this.finishedOrder.includes(i))
      .sort((a, b) => {
        const da = this.planesOf(a).filter((p) => p.pos === HOME_END).length;
        const db = this.planesOf(b).filter((p) => p.pos === HOME_END).length;
        return db - da;
      });
    return [...this.finishedOrder, ...remaining];
  }

  private showWin(pid: number): void {
    this.phase = 'over';
    this.winnerPid = pid;
    this.clearHL();
    sndWin();
    this.message = null;
    if (this.msgTimer !== null) window.clearTimeout(this.msgTimer);
    this.emitSnapshot();
  }

  /* ================= Render Loop ================= */
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      this.stepFrame();
      if (!this.isContextLost) this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.stepFrame();
      if (!this.isContextLost) this.renderer.render(this.scene, this.camera);
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private syncTimeOfDay(): void {
    timeofday.syncTimeOfDay(this.ctx);
  }

  private applyTimeOfDayLerp(k: number): void {
    timeofday.applyTimeOfDayLerp(this.ctx, k);
    if(this.visualReview){const picker=document.getElementById('visual-time-review');if(picker)picker.dataset.renderedTime=k>=1?this.timeOfDay:'';}
  }

  private stepFrame(): void {
    if (this.isContextLost) {
      this.clock.getDelta();
      return;
    }
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.visualReviewPhase ?? this.clock.elapsedTime;
    const environmentDt = this.visualReviewPhase === null ? dt : 0;
    this.frameCounter++;

    if (!this.paused && !this.isSoftwareGl && !this.renderer.shadowMap.autoUpdate) {
      // 高画质静止思考时按 4 帧节流重绘阴影，仅在棋子/骰子动画或天色渐变时每帧刷新
      const isIdle = this.anims.length === 0 && this.todBlend >= 1;
      const effInterval = isIdle
        ? this.quality === 'high'
          ? 4
          : this.quality === 'medium'
            ? 6
            : 8
        : this.shadowInterval;
      if (this.frameCounter % effInterval === 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }



    if (!this.paused) {
      // visualFrame freezes environment particles, not dice/boarding/stomp tweens.
      // Automatic timeout input is disabled separately on the review route.
      this.timeMs += dt*1000;
      fxParticles.stepTimeOfDayBlend(this.ctx, dt);
      worldLife.updateWorldEnvironmentAndTrees(this.ctx, environmentDt, t);

      if (t >= this.nextWeatherAudioAt) {
        playWeatherAmbientPulse(this.timeOfDay);
        this.nextWeatherAudioAt = t + (this.timeOfDay === 'evening' ? 5.2 : 6.8) + this.rng.next() * 4.5;
      }
      if (!this.visualReview&&this.deadline !== null && this.timeMs >= this.deadline && !this.itemBusy) {
        this.deadline = null;
        if (this.phase === 'awaitRoll' && !this.isAI()) {
          if (this.pendingItemTarget !== null) {
            this.cancelItemTarget();
          }
          this.doRoll();
          this.setMsg('⏱️ 超时未操作，自动掷骰');
        } else if (this.phase === 'awaitMove' && this.movable.length && this.die !== null) {
          this.performMove(this.aiPick(this.movable).plane, this.die);
          this.setMsg('⏱️ 超时未操作，自动移动');
        }
      }
      if (this.phase === 'shopChoice' && this.shopDeadline !== null && this.timeMs >= this.shopDeadline) {
        this.shopDeadline = null;
        const autoItem = this.shopOffer?.[0] ?? 'shield';
        this.pickShopItem(autoItem);
      }
      if (
        this.phase === 'honeyPotPlace' &&
        this.honeyPotDeadline !== null &&
        this.timeMs >= this.honeyPotDeadline
      ) {
        this.honeyPotDeadline = null;
        const valid = Array.from(this.validHoneyPotRingSet);
        const randRing =
          valid.length > 0 ? valid[Math.floor(this.rng.next() * valid.length)] : -1;
        this.resolveHoneyPotPlacement(randRing, true);
      }
      if (
        this.phase === 'fireworksGame' &&
        this.fireworksDeadline !== null &&
        this.timeMs >= this.fireworksDeadline &&
        this.fireworksState?.status === 'rolling'
      ) {
        this.fireworksDeadline = null;
        this.fireworksState.seats.forEach((s) => {
          if (s.value === null && !s.rolling && this.players[s.pid]?.type === 'human') {
            this.rollFireworksSeat(s.pid, false);
          }
        });
      }

      for (let i = this.pending.length - 1; i >= 0; i--) {
        if (this.timeMs >= this.pending[i].at) {
          const f = this.pending[i];
          this.pending.splice(i, 1);
          f.fn();
        }
      }

      worldLife.updateRideToysAndBoardProps(this.ctx, dt, t);

      boardPieces.updateBoardPieces(this.ctx, t);

      worldLife.updateWaterLotusWillowAndPetals(this.ctx, environmentDt, t);
      crittersBoats.updateMoatKoisAndDucks(this.ctx, environmentDt, t);

      worldLife.updateBoardVisualMarkers(this.ctx, dt, t);
      worldLife.updateCourtFencesPulse(this.ctx, t);
      fxParticles.updateFxAndDiceParticles(this.ctx, dt, t);

      crittersBoats.updateCrittersAndBoats(this.ctx, dt, t);


    }

    fxParticles.stepActiveAnimsAndHighlights(this.ctx, t);

    // Update countdown timer every second
    const showTimer =
      this.deadline !== null &&
      !this.paused &&
      !this.isAI() &&
      (this.phase === 'awaitRoll' || this.phase === 'awaitMove');
    const sec = showTimer
      ? Math.max(0, Math.ceil((this.deadline! - this.timeMs) / 1000))
      : -1;
    const shopSec =
      this.phase === 'shopChoice' && this.shopDeadline !== null && !this.paused
        ? Math.max(0, Math.ceil((this.shopDeadline - this.timeMs) / 1000))
        : -1;
    const honeyPotSec =
      this.phase === 'honeyPotPlace' && this.honeyPotDeadline !== null && !this.paused
        ? Math.max(0, Math.ceil((this.honeyPotDeadline - this.timeMs) / 1000))
        : -1;
    const fireworksSec =
      this.phase === 'fireworksGame' && this.fireworksDeadline !== null && !this.paused
        ? Math.max(0, Math.ceil((this.fireworksDeadline - this.timeMs) / 1000))
        : -1;
    if (
      sec !== this.lastSec ||
      shopSec !== this.lastShopSec ||
      honeyPotSec !== this.lastHoneyPotSec ||
      fireworksSec !== this.lastFireworksSec
    ) {
      this.lastSec = sec;
      this.lastShopSec = shopSec;
      this.lastHoneyPotSec = honeyPotSec;
      this.lastFireworksSec = fireworksSec;
      this.emitSnapshot();
    }

    this.updateCameraRig(dt);
    this.controls.update();
    this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x, -14, 14);
    this.controls.target.y = THREE.MathUtils.clamp(this.controls.target.y, -0.3, 2.5);
    this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z, -14, 14);

    stage0Story.updateStage0AndStage1Stories(this.ctx, dt, t);
    this.updatePoemBubbles();
  }

  private spawnBoatBlossomBurst(boatIdx: number, count: number): void {
    effects.spawnBoatBlossomBurst(this.ctx, boatIdx, count);
  }

  private triggerBoatInteraction(boatIdx: number): void {
    ensureAudio();
    emotes.triggerBoatInteraction(this.ctx, boatIdx);
  }

  private updatePoemBubbles(): void {
    emotes.updatePoemBubbles(this.ctx);
  }

  private updateCameraRig(dt: number): void {
    cameraRig.updateCameraRig(this.ctx, dt);
  }

  /** WebGL 上下文从后台丢失恢复后：重建 PMREM 环境光贴图并强制重传全部纹理与阴影 */
  private restoreGpuResources(): void {
    if (this.disposed) return;
    try {
      this.envRT.dispose();
    } catch {
      // ignore
    }
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const markTex = (tex: THREE.Texture | null | undefined) => {
      if (tex) tex.needsUpdate = true;
    };

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          markTex(std.map);
          markTex(std.normalMap);
          markTex(std.roughnessMap);
          markTex(std.metalnessMap);
          markTex(std.emissiveMap);
          markTex(std.alphaMap);
          m.needsUpdate = true;
        }
      }
    });

    this.badgeTexCache.forEach((tex) => {
      tex.needsUpdate = true;
    });
    this.honeyBadgeTexCache.forEach((tex) => {
      tex.needsUpdate = true;
    });
    if (this.world.heartTreeNight) {
      this.world.heartTreeNight.projTex.needsUpdate = true;
      this.world.heartTreeNight.lastProjDraw = -1;
    }
    this.applyTimeOfDayLerp(this.todBlend);
    this.renderer.shadowMap.needsUpdate = true;
    this.clock.getDelta();
    this.renderer.render(this.scene, this.camera);
  }

  /** 仅释放临时物体的几何体，不误伤 world.ts / pieces.ts 中跨实例共享的材质与贴图 */
  private disposeGeometryOnly(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
    });
  }

  private disposeObject3D(root: THREE.Object3D): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          if (std.map) std.map.dispose();
          if (std.normalMap) std.normalMap.dispose();
          if (std.roughnessMap) std.roughnessMap.dispose();
          if (std.metalnessMap) std.metalnessMap.dispose();
          if (std.emissiveMap) std.emissiveMap.dispose();
          if (std.alphaMap) std.alphaMap.dispose();
          m.dispose();
        }
      }
    });
  }

  /** P1: 获取演出事件队列，供外层播放器或回放录制器订阅 */
  public getEventQueue(): PresentationEventQueue {
    return this.eventQueue;
  }

  /** P0: 获取本局确定性随机种子 */
  public getRngSeed(): number {
    return this.rng.getSeed();
  }

  /** P1: 计算当前棋盘纯状态哈希，用于 Web 原型与 Cocos Creator 3.8.8 回放一致性校验 */
  public getStateHash(): string {
    return computePlanesStateHash(
      this.planes.map((p) => toPlaneState(p)),
      this.turn,
      this.die,
    );
  }

  /** P3: 统一指令入口（Web HUD 与 Cocos Creator 3.8.8 UI 共享同一份 GameCommand 契约） */
  public dispatch(cmd: GameCommand): void {
    switch (cmd.type) {
      case 'START_MATCH':
        this.startMatch();
        break;
      case 'TRIGGER_ACTION_POD':
        this.triggerActionPod();
        break;
      case 'PICK_MOVABLE_INDEX':
        this.pickMovableIndex(cmd.index);
        break;
      case 'USE_ITEM':
        this.useItem(cmd.item);
        break;
      case 'CANCEL_ITEM_TARGET':
        this.cancelItemTarget();
        break;
      case 'PICK_ITEM_TARGET':
        this.pickItemTarget(cmd.pid, cmd.planeIdx);
        break;
      case 'PICK_SHOP_ITEM':
        this.pickShopItem(cmd.item);
        break;
      case 'ROLL_FIREWORKS_SEAT':
        this.rollFireworksSeat(cmd.pid, cmd.useCake);
        break;
      case 'REACT_TO_HUMAN_EMOTE':
        this.reactToHumanEmote(cmd.pid);
        break;
      case 'TOGGLE_PAUSE':
        this.togglePause();
        break;
      case 'SET_PAUSED':
        this.setPaused(cmd.paused);
        break;
      case 'SET_GAME_SPEED':
        this.setGameSpeed(cmd.speed, cmd.gmMode);
        break;
      case 'SET_QUALITY':
        this.setQuality(cmd.quality);
        break;
      case 'SET_CAM_MODE':
        this.setCamMode(cmd.mode);
        break;
      case 'CYCLE_CAM_MODE':
        this.cycleCamMode();
        break;
      case 'RESET_VIEW':
        this.resetView();
        break;
      case 'GM_SET_DIE':
        this.setGmDie(cmd.value);
        break;
      case 'GM_GRANT_ITEM':
        this.gmGrantItem(cmd.item);
        break;
      case 'GM_CLEAR_ITEMS':
        this.gmClearItems();
        break;
      case 'GM_TELEPORT_PLANE':
        this.gmTeleportPlane(cmd.pid, cmd.planeIdx, cmd.pos);
        break;
      case 'GM_SET_TIME_OF_DAY':
        this.setGmTimeOfDay(cmd.timeOfDay);
        break;
      case 'GM_TOGGLE_AUTO_PLAY':
        this.toggleGmAutoPlay();
        break;
      case 'GM_TRIGGER_FIREWORKS':
        this.gmTriggerFireworksGame();
        break;
      case 'GM_TRIGGER_RANDOM_EVENT':
        this.gmTriggerRandomEvent(cmd.eventId);
        break;
      case 'GM_RESPAWN_LANTERNS':
        this.gmRespawnLanterns();
        break;
      case 'GM_SPAWN_LANTERN_AHEAD':
        this.gmSpawnLanternAhead(cmd.kind, cmd.steps);
        break;
      case 'GM_CLEAR_RANDOM_EVENT':
        this.gmClearRandomEvent();
        break;
      default:
        assertNever(cmd, 'GameCommand');
    }
    this.replayRecorder.record(cmd, this.timeMs, this.getStateHash());
  }

  /** P3: 导出当前对局回放日志（[seed, GameCommand[], finalStateHash]） */
  public exportReplayLog(): ReplayLog {
    return this.replayRecorder.exportLog(this.getStateHash());
  }

  /** P3: 按录制指令流自动重放并比对终局 stateHash */
  public async replayLog(
    log: ReplayLog,
    stepDelayMs = 120,
  ): Promise<{ finalStateHash: string; matched: boolean | null }> {
    for (let i = 0; i < log.entries.length; i++) {
      if (this.disposed) break;
      this.dispatch(log.entries[i].command);
      if (stepDelayMs > 0) {
        await this.sleepRaw(stepDelayMs);
      }
    }
    const finalStateHash = this.getStateHash();
    const matched = log.finalStateHash ? finalStateHash === log.finalStateHash : null;
    return { finalStateHash, matched };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    cancelAnimationFrame(this.splashRaf);
    if (this.msgTimer !== null) window.clearTimeout(this.msgTimer);
    if (this.splashTimer !== null) window.clearTimeout(this.splashTimer);
    if (this.giftQuestTimer !== null) window.clearTimeout(this.giftQuestTimer);
    if (this.killBannerTimer !== null) window.clearTimeout(this.killBannerTimer);
    if (this.randomEventBannerTimer !== null) window.clearTimeout(this.randomEventBannerTimer);
    this.eventFxList = [];
    this.lanternBurstFx = [];

    window.removeEventListener('resize', this.boundResize);
    document.removeEventListener('visibilitychange', this.boundVisibilityChange);
    this.controls.removeEventListener('start', this.boundControlsStart);
    this.controls.removeEventListener('end', this.boundControlsEnd);
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.boundPointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.boundPointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.boundContextLost);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.boundContextRestored,
    );

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    this.clearHL();
    if (this.honeyPotPlaceResolver) {
      const res = this.honeyPotPlaceResolver;
      this.honeyPotPlaceResolver = null;
      res(-1);
    }
    this.fireworksState = null;
    this.fireworksDeadline = null;
    this.zzzTexCache?.dispose();
    this.zzzTexCache = null;
    this.world.heartTreeNight?.projTex.dispose();
    this.badgeTexCache.forEach((tex) => tex.dispose());
    this.badgeTexCache.clear();
    this.honeyBadgeTexCache.forEach((tex) => tex.dispose());
    this.honeyBadgeTexCache.clear();
    this.world.onDispose?.();
    this.controls.dispose();
    this.envRT.dispose();

    this.disposeObject3D(this.scene);

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    if (this.poemLayer.parentNode === this.container) {
      this.container.removeChild(this.poemLayer);
    }
  }

  private createEngineCtx(): EngineCtx {
    const self = this;
    return {
      get rng() { return self.rng; },
      get audio() { return self.audio; },
      get storage() { return self.storage; },
      get time() { return self.time; },
      get eventQueue() { return self.eventQueue; },
      get planeVisuals() { return self.planeVisuals; },
      get container() { return self.container; },
      get mapConfig() { return self.mapConfig; },
      get renderer() { return self.renderer; },
      get scene() { return self.scene; },
      get camera() { return self.camera; },
      get controls() { return self.controls; },
      get clock() { return self.clock; },
      get hemiLight() { return self.hemiLight; },
      get sunLight() { return self.sunLight; },
      get fillLight() { return self.fillLight; },
      get world() { return self.world; },
      get diceRig() { return self.diceRig; },
      get campfireRig() { return self.campfireRig; },
      get pickHints() { return self.pickHints; },
      get turnArrow() { return self.turnArrow; },
      get hlRings() { return self.hlRings; },
      get isSoftwareGl() { return self.isSoftwareGl; },
      get anisotropy() { return self.anisotropy; },
      get quality() { return self.quality; },
      get frameCounter() { return self.frameCounter; },
      set frameCounter(v: number) { self.frameCounter = v; },
      get shadowInterval() { return self.shadowInterval; },
      get badgeTexCache() { return self.badgeTexCache; },
      get honeyBadgeTexCache() { return self.honeyBadgeTexCache; },
      get zzzTexCache() { return self.zzzTexCache; },
      set zzzTexCache(v: THREE.CanvasTexture | null) { self.zzzTexCache = v; },
      get impactRingGeo() { return self.impactRingGeo; },
      set impactRingGeo(v: THREE.RingGeometry | null) { self.impactRingGeo = v; },
      get impactOuterRingGeo() { return self.impactOuterRingGeo; },
      set impactOuterRingGeo(v: THREE.RingGeometry | null) { self.impactOuterRingGeo = v; },
      get impactSparkGeo() { return self.impactSparkGeo; },
      set impactSparkGeo(v: THREE.SphereGeometry | null) { self.impactSparkGeo = v; },

      get players() { return self.players; },
      get planes() { return self.planes; },
      get anims() { return self.anims; },
      get pending() { return self.pending; },
      get disposed() { return self.disposed; },
      get timeMs() { return self.timeMs; },
      set timeMs(v: number) { self.timeMs = v; },
      get paused() { return self.paused; },
      set paused(v: boolean) { self.paused = v; },
      get phase() { return self.phase; },
      set phase(v: GamePhase) { self.phase = v; },
      get turn() { return self.turn; },
      set turn(v: number) { self.turn = v; },
      get die() { return self.die; },
      set die(v: number | null) { self.die = v; },
      get twinDice() { return self.twinDice; },
      get twinDiceUsedForRoll() { return self.twinDiceUsedForRoll; },
      get movable() { return self.movable; },
      set movable(v: { plane: PlaneData }[]) { self.movable = v; },
      get targetChoices() { return self.targetChoices; },
      get deadline() { return self.deadline; },
      set deadline(v: number | null) { self.deadline = v; },
      get lastSec() { return self.lastSec; },
      set lastSec(v: number) { self.lastSec = v; },
      get gameSpeed() { return self.gameSpeed; },
      set gameSpeed(v: number) { self.gameSpeed = v; },
      get gmNextDie() { return self.gmNextDie; },
      set gmNextDie(v: number | null) { self.gmNextDie = v; },
      get gmAutoPlay() { return self.gmAutoPlay; },
      set gmAutoPlay(v: boolean) { self.gmAutoPlay = v; },
      get itemBusy() { return self.itemBusy; },
      set itemBusy(v: boolean) { self.itemBusy = v; },
      get diceHovered() { return self.diceHovered; },
      set diceHovered(v: boolean) { self.diceHovered = v; },

      get timeOfDay() { return self.timeOfDay; },
      set timeOfDay(v: TimeOfDay) { self.timeOfDay = v; },
      get todFrom() { return self.todFrom; },
      set todFrom(v: TimeOfDayPreset) { self.todFrom = v; },
      get todTo() { return self.todTo; },
      set todTo(v: TimeOfDayPreset) { self.todTo = v; },
      get todBlend() { return self.todBlend; },
      set todBlend(v: number) { self.todBlend = v; },
      get maxDoneStage() { return self.maxDoneStage; },
      set maxDoneStage(v: number) { self.maxDoneStage = v; },
      get stage4CampfireActive() { return self.stage4CampfireActive; },
      set stage4CampfireActive(v: boolean) { self.stage4CampfireActive = v; },
      get campfireBlend() { return self.campfireBlend; },
      set campfireBlend(v: number) { self.campfireBlend = v; },
      get nextGlobalCakeEatAt() { return self.nextGlobalCakeEatAt; },
      set nextGlobalCakeEatAt(v: number) { self.nextGlobalCakeEatAt = v; },
      get nextWeatherAudioAt() { return self.nextWeatherAudioAt; },
      set nextWeatherAudioAt(v: number) { self.nextWeatherAudioAt = v; },

      get camMode() { return self.camMode; },
      set camMode(v: CameraMode) { self.camMode = v; },
      get camGoalActive() { return self.camGoalActive; },
      set camGoalActive(v: boolean) { self.camGoalActive = v; },
      get camGoalTarget() { return self.camGoalTarget; },
      get camGoalSpherical() { return self.camGoalSpherical; },
      get camFollowPlane() { return self.camFollowPlane; },
      set camFollowPlane(v: PlaneData | null) { self.camFollowPlane = v; },
      get camFollowObj() { return self.camFollowObj; },
      set camFollowObj(v: THREE.Object3D | null) { self.camFollowObj = v; },
      get camFollowCloseup() { return self.camFollowCloseup; },
      set camFollowCloseup(v: boolean) { self.camFollowCloseup = v; },
      get camDualFocusActive() { return self.camDualFocusActive; },
      set camDualFocusActive(v: boolean) { self.camDualFocusActive = v; },
      get camUserInteracting() { return self.camUserInteracting; },
      set camUserInteracting(v: boolean) { self.camUserInteracting = v; },

      get shopRingSet() { return self.shopRingSet; },
      get playerItems() { return self.playerItems; },
      get playerQuests() { return self.playerQuests; },
      get talentCharges() { return self.talentCharges; },
      get offenseScores() { return self.offenseScores; },
      get playerTurnCount() { return self.playerTurnCount; },
      get itemLastGainedTurn() { return self.itemLastGainedTurn; },
      get chillSpreeActive() { return self.chillSpreeActive; },
      get lastAiEmoteAt() { return self.lastAiEmoteAt; },
      get turnUsedAtkDef() { return self.turnUsedAtkDef; },
      set turnUsedAtkDef(v: boolean) { self.turnUsedAtkDef = v; },
      get turnUsedDef() { return self.turnUsedDef; },
      set turnUsedDef(v: boolean) { self.turnUsedDef = v; },
      get armedSixDie() { return self.armedSixDie; },
      set armedSixDie(v: boolean) { self.armedSixDie = v; },
      get armedTwinDice() { return self.armedTwinDice; },
      set armedTwinDice(v: boolean) { self.armedTwinDice = v; },
      get armedRefuel() { return self.armedRefuel; },
      set armedRefuel(v: boolean) { self.armedRefuel = v; },
      get refuelCarriedOver() { return self.refuelCarriedOver; },
      set refuelCarriedOver(v: boolean) { self.refuelCarriedOver = v; },
      get pendingLanternExtraRoll() { return self.pendingLanternExtraRoll; },
      set pendingLanternExtraRoll(v: boolean) { self.pendingLanternExtraRoll = v; },
      get lastCaptureRecoilTriggered() { return self.lastCaptureRecoilTriggered; },
      set lastCaptureRecoilTriggered(v: boolean) { self.lastCaptureRecoilTriggered = v; },
      get pendingItemTarget() { return self.pendingItemTarget; },
      set pendingItemTarget(v: 'shield' | 'missile' | null) { self.pendingItemTarget = v; },
      get shopOffer() { return self.shopOffer; },
      set shopOffer(v: ItemType[] | null) { self.shopOffer = v; },
      get shopDeadline() { return self.shopDeadline; },
      set shopDeadline(v: number | null) { self.shopDeadline = v; },
      get shopPid() { return self.shopPid; },
      set shopPid(v: number | null) { self.shopPid = v; },
      get lastShopSec() { return self.lastShopSec; },
      set lastShopSec(v: number) { self.lastShopSec = v; },
      get turnStompKills() { return self.turnStompKills; },
      set turnStompKills(v: number) { self.turnStompKills = v; },
      get turnSeq() { return self.turnSeq; },
      set turnSeq(v: number) { self.turnSeq = v; },
      get totalCompletedTurns() { return self.totalCompletedTurns; },
      set totalCompletedTurns(v: number) { self.totalCompletedTurns = v; },
      get latestEmote() { return self.latestEmote; },
      set latestEmote(v: HudEmoteEvent | null) { self.latestEmote = v; },
      get emoteKeySeq() { return self.emoteKeySeq; },
      set emoteKeySeq(v: number) { self.emoteKeySeq = v; },
      get giftQuestEvent() { return self.giftQuestEvent; },
      set giftQuestEvent(v: GiftQuestEvent | null) { self.giftQuestEvent = v; },
      get giftQuestKey() { return self.giftQuestKey; },
      set giftQuestKey(v: number) { self.giftQuestKey = v; },
      get giftQuestTimer() { return self.giftQuestTimer; },
      set giftQuestTimer(v: number | null) { self.giftQuestTimer = v; },
      get killBanner() { return self.killBanner; },
      set killBanner(v: KillBannerEvent | null) { self.killBanner = v; },
      get killBannerKey() { return self.killBannerKey; },
      set killBannerKey(v: number) { self.killBannerKey = v; },
      get killBannerTimer() { return self.killBannerTimer; },
      set killBannerTimer(v: number | null) { self.killBannerTimer = v; },

      get megaStackMissileBoostTurns() { return self.megaStackMissileBoostTurns; },
      set megaStackMissileBoostTurns(v: number) { self.megaStackMissileBoostTurns = v; },
      get megaStackOwnerPid() { return self.megaStackOwnerPid; },
      set megaStackOwnerPid(v: number | null) { self.megaStackOwnerPid = v; },
      get eventStage() { return self.eventStage; },
      set eventStage(v: number) { self.eventStage = v; },
      get stageRounds() { return self.stageRounds; },
      set stageRounds(v: number) { self.stageRounds = v; },
      get globalEventTriggerSeq() { return self.globalEventTriggerSeq; },
      set globalEventTriggerSeq(v: number) { self.globalEventTriggerSeq = v; },
      get activeGlobalEvents() { return self.activeGlobalEvents; },
      set activeGlobalEvents(v: ActiveGlobalEvent[]) { self.activeGlobalEvents = v; },
      get randomEventBanner() { return self.randomEventBanner; },
      set randomEventBanner(v: RandomEventBannerSnapshot | null) { self.randomEventBanner = v; },
      get randomEventBannerKey() { return self.randomEventBannerKey; },
      set randomEventBannerKey(v: number) { self.randomEventBannerKey = v; },
      get randomEventBannerTimer() { return self.randomEventBannerTimer; },
      set randomEventBannerTimer(v: number | null) { self.randomEventBannerTimer = v; },
      get lanternSpawnNotice() { return self.lanternSpawnNotice; },
      set lanternSpawnNotice(v: LanternSpawnNotice | null) { self.lanternSpawnNotice = v; },
      get lanternSpawnNoticeKey() { return self.lanternSpawnNoticeKey; },
      set lanternSpawnNoticeKey(v: number) { self.lanternSpawnNoticeKey = v; },
      get honeyNapSkip() { return self.honeyNapSkip; },
      set honeyNapSkip(v: Record<number, boolean>) { self.honeyNapSkip = v; },
      get honeyPots() { return self.honeyPots; },
      set honeyPots(v: HoneyPotState[]) { self.honeyPots = v; },
      get honeyPotIdSeq() { return self.honeyPotIdSeq; },
      set honeyPotIdSeq(v: number) { self.honeyPotIdSeq = v; },
      get honeyPotMeshes() { return self.honeyPotMeshes; },
      get honeyPotHintMeshes() { return self.honeyPotHintMeshes; },
      get honeyPotDeadline() { return self.honeyPotDeadline; },
      set honeyPotDeadline(v: number | null) { self.honeyPotDeadline = v; },
      get lastHoneyPotSec() { return self.lastHoneyPotSec; },
      set lastHoneyPotSec(v: number) { self.lastHoneyPotSec = v; },
      get honeyPotPlacerPid() { return self.honeyPotPlacerPid; },
      set honeyPotPlacerPid(v: number | null) { self.honeyPotPlacerPid = v; },
      get honeyPotFromGm() { return self.honeyPotFromGm; },
      set honeyPotFromGm(v: boolean) { self.honeyPotFromGm = v; },
      get honeyPotPrevPhase() { return self.honeyPotPrevPhase; },
      set honeyPotPrevPhase(v: GamePhase) { self.honeyPotPrevPhase = v; },
      get honeyPotPlaceResolver() { return self.honeyPotPlaceResolver; },
      set honeyPotPlaceResolver(v: ((ringIdx: number) => void) | null) { self.honeyPotPlaceResolver = v; },
      get validHoneyPotRingSet() { return self.validHoneyPotRingSet; },
      get hoveredHoneyPotRingIdx() { return self.hoveredHoneyPotRingIdx; },
      set hoveredHoneyPotRingIdx(v: number) { self.hoveredHoneyPotRingIdx = v; },
      get boardLanterns() { return self.boardLanterns; },
      set boardLanterns(v: { ringIdx: number; kind: LanternKind }[]) { self.boardLanterns = v; },
      get lanternsUnlocked() { return self.lanternsUnlocked; },
      set lanternsUnlocked(v: boolean) { self.lanternsUnlocked = v; },
      get lastEventRoundTicked() { return self.lastEventRoundTicked; },
      set lastEventRoundTicked(v: number) { self.lastEventRoundTicked = v; },
      get fireworksDiceRig() { return self.fireworksDiceRig; },
      set fireworksDiceRig(v: FireworksDiceRig | null) { self.fireworksDiceRig = v; },
      get fireworksDeadline() { return self.fireworksDeadline; },
      set fireworksDeadline(v: number | null) { self.fireworksDeadline = v; },
      get lastFireworksSec() { return self.lastFireworksSec; },
      set lastFireworksSec(v: number) { self.lastFireworksSec = v; },
      get fireworksState() { return self.fireworksState; },
      set fireworksState(v: FireworksState | null) { self.fireworksState = v; },
      get lanternBurstFx() { return self.lanternBurstFx; },
      set lanternBurstFx(v: LanternBurstFx[]) { self.lanternBurstFx = v; },
      get eventFxList() { return self.eventFxList; },
      set eventFxList(v: EventFxEntry[]) { self.eventFxList = v; },

      get poemState() { return self.poemState; },
      set poemState(v: 'cruising' | 'slowing' | 'verse1' | 'verse2' | 'departing') { self.poemState = v; },
      get poemTimer() { return self.poemTimer; },
      set poemTimer(v: number) { self.poemTimer = v; },
      get poemCooldown() { return self.poemCooldown; },
      set poemCooldown(v: number) { self.poemCooldown = v; },
      get activePoemIdx() { return self.activePoemIdx; },
      set activePoemIdx(v: number) { self.activePoemIdx = v; },
      get lastPoemIdx() { return self.lastPoemIdx; },
      set lastPoemIdx(v: number) { self.lastPoemIdx = v; },
      get poemBubbles() { return self.poemBubbles; },
      get stage0Bubbles() { return self.stage0Bubbles; },
      get talentBubbles() { return self.talentBubbles; },
      get openingTalentItems() { return self.openingTalentItems; },
      get openingTalentsAnnounced() { return self.openingTalentsAnnounced; },
      set openingTalentsAnnounced(v: boolean) { self.openingTalentsAnnounced = v; },
      get stage1YierBubble() { return self.stage1YierBubble; },
      get photoReviewBubble() { return self.photoReviewBubble; },
      get stage0RunState() { return self.stage0RunState; },
      get stage1FishState() { return self.stage1FishState; },
      get stage1SkipState() { return self.stage1SkipState; },
      get actionSpeechUntilMs() { return self.actionSpeechUntilMs; },
      set actionSpeechUntilMs(v: number) { self.actionSpeechUntilMs = v; },

      cur: () => self.cur(),
      isAI: () => self.isAI(),
      planesOf: (pid) => self.planesOf(pid),
      slotPlayer: (j) => self.slotPlayer(j),
      getAnchorPlayer: () => self.getAnchorPlayer(),
      posToCell: (P, pos) => self.posToCell(P, pos),
      ringIndexOf: (plane) => self.ringIndexOf(plane),
      cellKey: (plane) => self.cellKey(plane),
      faceTravelDir: (plane) => self.faceTravelDir(plane),
      compareArrivalOrder: (a, b) => self.compareArrivalOrder(a, b),
      stampArrival: (plane) => self.stampArrival(plane),
      getPlaneBoardScale: (plane, stackOverride) => self.getPlaneBoardScale(plane, stackOverride),
      getStackStepY: (meshScale) => self.getStackStepY(meshScale),
      relayout: () => self.relayout(),
      syncShieldVisuals: () => self.syncShieldVisuals(),
      emitSnapshot: () => self.emitSnapshot(),
      setMsg: (t, color, duration) => self.setMsg(t, color, duration),
      after: (ms, fn) => self.after(ms, fn),
      sleep: (ms) => self.sleep(ms),
      tween: (dur, fn) => self.tween(dur, fn),
      getEventAnimSpeed: () => self.getEventAnimSpeed(),
      sleepEvent: (ms) => self.sleepEvent(ms),
      tweenEvent: (dur, fn) => self.tweenEvent(dur, fn),
      waitForActionSpeech: (extraTailMs) => self.waitForActionSpeech(extraTailMs),
      highlight: (list, ringHex) => self.highlight(list, ringHex),
      clearHL: () => self.clearHL(),
      cancelItemTarget: () => self.cancelItemTarget(),
      doRoll: () => self.doRoll(),
      performMove: (rawPlane, die) => self.performMove(rawPlane, die),
      pickShopItem: (item) => self.pickShopItem(item),
      buildTargetChoices: (kind, actorPid) => self.buildTargetChoices(kind, actorPid),
      fireMissile: (attackerPid, rawTarget) => self.fireMissile(attackerPid, rawTarget),
      captureAt: (plane, creditPidOverride) => self.captureAt(plane, creditPidOverride),
      runSameColorAndFlightForStack: (plane, stack, includeCaomeiTalent) =>
        self.runSameColorAndFlightForStack(plane, stack, includeCaomeiTalent),
      disposeGeometryOnly: (root) => self.disposeGeometryOnly(root),
      disposeObject3D: (root) => self.disposeObject3D(root),

      getHomeCameraPose: () => self.getHomeCameraPose(),
      setCamGoal: (tx, ty, tz, radius, phi, theta) => self.setCamGoal(tx, ty, tz, radius, phi, theta),
      syncCameraGoalPreserveAzimuth: (tx, ty, tz, radius, phi) =>
        cameraRig.syncCameraGoalPreserveAzimuth(self.ctx, tx, ty, tz, radius, phi),
      focusDualSwapView: (a, b) => self.focusDualSwapView(a, b),
      focusTurn: () => self.focusTurn(),
      onEnterTimeOfDay: (tod) => self.onEnterTimeOfDay(tod),
      syncTimeOfDay: () => self.syncTimeOfDay(),
      applyTimeOfDayLerp: (k) => self.applyTimeOfDayLerp(k),
      showItemSplash: (P, item, detail, durationMs, targetPlayer) =>
        self.showItemSplash(P, item, detail, durationMs, targetPlayer),
      showPieceSpeech: (plane, text, durationMs, waitBeforeFinish) =>
        self.showPieceSpeech(plane, text, durationMs, waitBeforeFinish),
      emitAiEmote: (pid, kind, cooldownMs, targetName, opts) =>
        self.emitAiEmote(pid, kind, cooldownMs, targetName, opts),
      getProgressStage: () => self.getProgressStage(),
      pickWeightedItem: (weights, exclude) => self.pickWeightedItem(weights, exclude),
      isMegaStackMissileBoostActiveFor: (pid) => self.isMegaStackMissileBoostActiveFor(pid),
      grantRandomItem: (pid) => self.grantRandomItem(pid),
      getZzzTexture: () => self.getZzzTexture(),
      getValidHoneyPotRingIndices: () => self.getValidHoneyPotRingIndices(),
      pickAiHoneyPotTile: (placerPid, validRings) => self.pickAiHoneyPotTile(placerPid, validRings),
      placeHoneyPotAt: (ringIdx, placerPid, skipFirstTurnTick) =>
        self.placeHoneyPotAt(ringIdx, placerPid, skipFirstTurnTick),
      waitForHoneyPotPlacement: (placerPid, validRings, fromGm) =>
        self.waitForHoneyPotPlacement(placerPid, validRings, fromGm),
      resolveHoneyPotPlacement: (ringIdx, timedOut) => self.resolveHoneyPotPlacement(ringIdx, timedOut),
      checkHoneyPotLanding: (actorPlane) => self.checkHoneyPotLanding(actorPlane),
      syncHoneyPotMeshes: () => self.syncHoneyPotMeshes(),
      syncFlightRouteVisuals: () => self.syncFlightRouteVisuals(),
      syncBoardLanternMeshes: () => self.syncBoardLanternMeshes(),
      addLanternBatch: (kinds, opts) => self.addLanternBatch(kinds, opts),
      endCityFireworks: (actorName, actorCharKey, actionLabel) =>
        self.endCityFireworks(actorName, actorCharKey, actionLabel),
      showRandomEventBanner: (id, lanternKind, actorName, actorCharKey, detailText, overrides) =>
        self.showRandomEventBanner(id, lanternKind, actorName, actorCharKey, detailText, overrides),
      triggerMysteryEvent: (eventId, lanternKind, actorPlane, actorStack, fromGm, chainDepth) =>
        self.triggerMysteryEvent(eventId, lanternKind, actorPlane, actorStack, fromGm, chainDepth),
      spawnShieldBreak: (x, z) => self.spawnShieldBreak(x, z),
      spawnLanternBurst: (x, z, kind) => self.spawnLanternBurst(x, z, kind),
      spawnBeeSwarmFx: (x, z, blockedByShield) => self.spawnBeeSwarmFx(x, z, blockedByShield),
      spawnBeeChaseFx: (pts, durMs) => self.spawnBeeChaseFx(pts, durMs),
      spawnHoneySplashFx: (x, z) => self.spawnHoneySplashFx(x, z),
      spawnGardenBoxFx: (x, z, gotItem) => self.spawnGardenBoxFx(x, z, gotItem),
      spawnSwapArcFx: (x1, z1, x2, z2) => self.spawnSwapArcFx(x1, z1, x2, z2),
      spawnWindVortexFx: (x, z, hexColor, isBoardWide) => self.spawnWindVortexFx(x, z, hexColor, isBoardWide),
      spawnLuckyStarFx: (x, z) => self.spawnLuckyStarFx(x, z),
      spawnBoardBlessingWaveFx: (hexColor) => self.spawnBoardBlessingWaveFx(hexColor),
      spawnFireworksVolleyFx: () => self.spawnFireworksVolleyFx(),
      spawnBoatBlossomBurst: (boatIdx, count) => self.spawnBoatBlossomBurst(boatIdx, count),
      setBearFace: (plane, opts) => self.setBearFace(plane, opts),
      resetBearRig: (plane, yaw) => self.resetBearRig(plane, yaw),
      applyGoalCheerIdle: (p, pt, t, baseScale) => self.applyGoalCheerIdle(p, pt, t, baseScale),
      animateSilkRibbon: (pivot, phase, sideSign) => self.animateSilkRibbon(pivot, phase, sideSign),
      applyCheekSquishDeform: (plane, contactPlanesLocal, mouthVariant) =>
        self.applyCheekSquishDeform(plane, contactPlanesLocal, mouthVariant),
      simulateMoveOutcome: (p, die) => self.simulateMoveOutcome(p, die),
      aiChooseShopItem: (offer, pid) => self.aiChooseShopItem(offer, pid),
      aiTryUseItems: () => self.aiTryUseItems(),
      aiPick: (cands) => self.aiPick(cands),
      pickNextPoem: () => self.pickNextPoem(),
      getPoem: (idx) => self.getPoem(idx),
      updatePoemBubbles: () => self.updatePoemBubbles(),
      hasGlobalEvent: (id) => self.hasGlobalEvent(id),
    };
  }
}
