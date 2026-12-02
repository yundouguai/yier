import React, { useEffect, useRef, useState } from 'react';
import { beep } from '../game/audio';
import {
  CHAR_TALENTS,
  CameraMode,
  CharKey,
  GameHudSnapshot,
  GraphicsQuality,
  HUD_PIPS,
  ITEM_DEFS,
  ITEM_ORDER,
  ItemType,
  LanternKind,
  RANDOM_EVENT_DEFS,
  RANDOM_EVENT_ORDER,
  RandomEventId,
  RandomEventTheme,
  TimeOfDay,
} from '../game/constants';
import { CharacterAvatar } from './CharacterAvatar';
import { ItemIcon } from './ItemIcon';

const QUICK_EMOTES = [
  { icon: '😄', text: '开心!' },
  { icon: '😜', text: '略略略' },
  { icon: '🔥', text: '冲鸭!' },
  { icon: '💦', text: '慌了慌了' },
  { icon: '👏', text: '666!' },
  { icon: '💤', text: '快点呀~' },
];

// 头像框与道具列表固定排序（优先级从高到低：泡泡罩、炸弹、饼干、蛋糕、奶茶）
const ITEM_PRIORITY_ORDER: ItemType[] = ['shield', 'missile', 'refuel', 'sixDie', 'twinDice'];

const SKILL_HEX_CLIP: React.CSSProperties = {
  clipPath: 'polygon(50% 2%, 95% 26%, 95% 74%, 50% 98%, 5% 74%, 5% 26%)',
};

function renderTalentSvg(charKey: CharKey) {
  switch (charKey) {
    case 'yier':
      // 甜梦先发：弯月与启程星
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.5 4.2a7.8 7.8 0 1 0 5.3 12.1 6.4 6.4 0 0 1-5.3-12.1z" fill="currentColor" opacity="0.22" />
          <path d="M14.5 4.2a7.8 7.8 0 1 0 5.3 12.1 6.4 6.4 0 0 1-5.3-12.1z" />
          <path d="M18 5.2v3M16.5 6.7h3" strokeWidth="2.1" />
        </svg>
      );
    case 'caomei':
      // 元气蹦跳：弹跳弧线箭头
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 16.5c2.2-6 5.5-8.5 8-8.5s4.8 2.5 6.8 7" />
          <polyline points="15.5 14 19.3 15.2 20.2 11.3" />
          <circle cx="4.5" cy="17.5" r="1.6" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'xiangyu':
      // 星愿百宝袋：双卡礼包
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4.5" y="7" width="9.5" height="12.5" rx="2" fill="currentColor" opacity="0.16" />
          <rect x="4.5" y="7" width="9.5" height="12.5" rx="2" />
          <rect x="10.2" y="4.5" width="9.5" height="12.5" rx="2" fill="#ffffff" />
          <path d="M15 8.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8.8-1.7z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'bubu':
      // 三盾守门：守护盾牌
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3.5l7 2.8v5.4c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6.3l7-2.8z" fill="currentColor" opacity="0.2" />
          <path d="M12 3.5l7 2.8v5.4c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6.3l7-2.8z" />
          <path d="M9.3 11.8l1.9 2 3.6-3.8" />
        </svg>
      );
    case 'mocha':
      // 茶香反震：反冲震荡波
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3.1" fill="currentColor" />
          <path d="M7.2 7.2a6.8 6.8 0 0 0 0 9.6M16.8 7.2a6.8 6.8 0 0 1 0 9.6" />
          <path d="M4.3 4.8a10.4 10.4 0 0 0 0 14.4M19.7 4.8a10.4 10.4 0 0 1 0 14.4" opacity="0.72" />
        </svg>
      );
    case 'haiyan':
      // 顺风破蛋：疾风羽翼
      return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 9.5h11.5a2.5 2.5 0 1 0-2.3-3.5" />
          <path d="M3.5 13.5h14.5a2.4 2.4 0 1 1-2.2 3.3" />
          <path d="M6 17.5h6.5" />
        </svg>
      );
  }
}

interface TopToastItem {
  id: string;
  kind: 'gift' | 'splash' | 'lantern';
  charKey: CharKey;
  item?: ItemType | null;
  playerName?: string;
  questType?: 'gift' | 'bubu';
  actorName?: string | null;
  detail?: string | null;
  targetCharKey?: CharKey | null;
  targetName?: string | null;
  text?: string | null;
  exiting?: boolean;
}

interface GameHUDProps {
  snap: GameHudSnapshot;
  showSetup: boolean;
  muted: boolean;
  quality: GraphicsQuality;
  onToggleMute: () => void;
  onChangeQuality: (q: GraphicsQuality) => void;
  onSetGmDie: (val: number | null) => void;
  onGmGrantItem: (item: ItemType) => void;
  onGmClearItems: () => void;
  onGmTeleportPlane: (pid: number, idx: number, pos: number) => void;
  onGmTriggerRandomEvent: (eventId: RandomEventId) => void;
  onGmRespawnLanterns: () => void;
  onGmSpawnLanternAhead: (kind: LanternKind, steps?: number) => void;
  onGmClearRandomEvent: () => void;
  onGmTriggerFireworksGame: () => void;
  onRollFireworksDice: (pid: number, useCake?: boolean) => void;
  onSetGmTimeOfDay: (tod: TimeOfDay) => void;
  onToggleGmAutoPlay: () => void;
  onSetGameSpeed: (speed: number, gmMode?: boolean) => void;
  onActionPod: () => void;
  onUseItem: (item: ItemType) => void;
  onPickItemTarget: (pid: number, idx: number) => void;
  onCancelItemTarget: () => void;
  onPickShopItem: (item: ItemType) => void;
  onSetCamMode: (mode: CameraMode) => void;
  onResetView: () => void;
  onReturnSetup: () => void;
  onTogglePause: () => void;
  onHumanEmote?: (senderPid: number) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  snap,
  showSetup,
  muted,
  quality,
  onToggleMute,
  onChangeQuality,
  onSetGmDie,
  onGmGrantItem,
  onGmClearItems,
  onGmTeleportPlane,
  onGmTriggerRandomEvent,
  onGmRespawnLanterns,
  onGmSpawnLanternAhead,
  onGmClearRandomEvent,
  onGmTriggerFireworksGame,
  onRollFireworksDice,
  onSetGmTimeOfDay,
  onToggleGmAutoPlay,
  onSetGameSpeed,
  onActionPod,
  onUseItem,
  onPickItemTarget,
  onCancelItemTarget,
  onPickShopItem,
  onSetCamMode,
  onResetView,
  onReturnSetup,
  onTogglePause,
  onHumanEmote,
}) => {
  const [rulesOpen, setRulesOpen] = useState(false);
  const [camMenuOpen, setCamMenuOpen] = useState(false);
  const [gmOpen, setGmOpen] = useState(false);
  const [gmTpPid, setGmTpPid] = useState(0);
  const [gmTpIdx, setGmTpIdx] = useState(0);
  const [gmTpPos, setGmTpPos] = useState(0);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [partyExpanded, setPartyExpanded] = useState(true);
  const [questExpanded, setQuestExpanded] = useState(true);
  const [leftTab, setLeftTab] = useState<'quest' | 'items'>('quest');
  const [selectedQuestKey, setSelectedQuestKey] = useState<'talent' | 'gift' | 'bubu' | null>(null);
  const [selectedItemKey, setSelectedItemKey] = useState<ItemType | null>(null);
  const [bottomDockExpanded, setBottomDockExpanded] = useState(true);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [activeEmotes, setActiveEmotes] = useState<Record<number, string>>({});
  const [inspectedPid, setInspectedPid] = useState<number | null>(null);
  const [giftOpenedKey, setGiftOpenedKey] = useState<number | null>(null);
  const [giftDismissedKey, setGiftDismissedKey] = useState<number | null>(null);
  const [giftCountdown, setGiftCountdown] = useState<number>(3);
  const [expandedGlobalEventId, setExpandedGlobalEventId] = useState<RandomEventId | null>(null);
  const [openGlobalBubbleId, setOpenGlobalBubbleId] = useState<RandomEventId | null>(null);
  const lastGlobalTriggerSeqRef = useRef<number>(0);
  const [topToasts, setTopToasts] = useState<TopToastItem[]>([]);
  const lastTopGiftKeyRef = useRef<number | null>(null);
  const lastTopSplashKeyRef = useRef<number | null>(null);
  const lastTopLanternKeyRef = useRef<number | null>(null);
  const topToastTimersRef = useRef<number[]>([]);
  const lastHumanPidRef = useRef(0);
  const leftQuestDockRef = useRef<HTMLDivElement | null>(null);
  const globalEventDockRef = useRef<HTMLDivElement | null>(null);
  const emoteTimers = useRef<Record<number, number>>({});
  const secretTapCount = useRef(0);
  const secretTapTimer = useRef<number | null>(null);

  useEffect(() => {
    if (selectedQuestKey === null && selectedItemKey === null) return;
    const onPointerDown = (e: PointerEvent) => {
      if (leftQuestDockRef.current && !leftQuestDockRef.current.contains(e.target as Node)) {
        setSelectedQuestKey(null);
        setSelectedItemKey(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [selectedQuestKey, selectedItemKey]);

  // 全局奇遇：新触发时播放 10 秒，之后自动收起为顶部图标，点击任意图标可弹出气泡查看（支持多个全局奇遇同时生效）
  const activeGlobals = snap.activeGlobalEvents ?? [];
  const maxGlobalSeq = activeGlobals.reduce((m, e) => Math.max(m, e.triggerSeq ?? 0), 0);
  useEffect(() => {
    if (activeGlobals.length === 0) {
      setExpandedGlobalEventId(null);
      setOpenGlobalBubbleId(null);
      lastGlobalTriggerSeqRef.current = 0;
      return;
    }
    if (expandedGlobalEventId && !activeGlobals.some((e) => e.id === expandedGlobalEventId)) {
      setExpandedGlobalEventId(null);
    }
    if (openGlobalBubbleId && !activeGlobals.some((e) => e.id === openGlobalBubbleId)) {
      setOpenGlobalBubbleId(null);
    }
  }, [activeGlobals, expandedGlobalEventId, openGlobalBubbleId]);

  useEffect(() => {
    if (maxGlobalSeq <= 0 || maxGlobalSeq === lastGlobalTriggerSeqRef.current) return;
    lastGlobalTriggerSeqRef.current = maxGlobalSeq;
    const newest = activeGlobals.reduce(
      (best, curEv) => ((curEv.triggerSeq ?? 0) >= (best?.triggerSeq ?? 0) ? curEv : best),
      activeGlobals[0],
    );
    if (!newest) return;
    setExpandedGlobalEventId(newest.id);
    setOpenGlobalBubbleId(null);
    const timer = window.setTimeout(() => {
      setExpandedGlobalEventId((curId) => (curId === newest.id ? null : curId));
    }, 10000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxGlobalSeq]);

  useEffect(() => {
    if (!openGlobalBubbleId) return;
    const onPointerDown = (e: PointerEvent) => {
      if (globalEventDockRef.current && !globalEventDockRef.current.contains(e.target as Node)) {
        setOpenGlobalBubbleId(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [openGlobalBubbleId]);

  // 本地玩家任务奖励：先出现礼盒，3 秒内点击或自动打开后，再展示表情包与获得提示
  const giftEventKey = snap.giftQuestEvent?.key ?? null;
  const giftIsHuman = snap.giftQuestEvent?.isLocalHuman ?? false;
  useEffect(() => {
    if (giftEventKey === null || !giftIsHuman) return;
    setGiftCountdown(3);
    const cdInterval = window.setInterval(() => {
      setGiftCountdown((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);
    const autoOpenTimer = window.setTimeout(() => {
      setGiftOpenedKey((cur) => (cur === giftEventKey ? cur : giftEventKey));
    }, 3000);
    return () => {
      window.clearInterval(cdInterval);
      window.clearTimeout(autoOpenTimer);
    };
  }, [giftEventKey, giftIsHuman]);

  useEffect(() => {
    if (giftEventKey === null || !giftIsHuman || giftOpenedKey !== giftEventKey) return;
    const dismissTimer = window.setTimeout(() => {
      setGiftDismissedKey(giftEventKey);
    }, 5400);
    return () => window.clearTimeout(dismissTimer);
  }, [giftEventKey, giftIsHuman, giftOpenedKey]);

  const pushTopToast = (item: TopToastItem, stayMs: number) => {
    setTopToasts((prev) => {
      if (prev.some((t) => t.id === item.id)) return prev;
      const next = [...prev, item];
      return next.length > 4 ? next.slice(next.length - 4) : next;
    });
    const fadeTimer = window.setTimeout(() => {
      setTopToasts((prev) => prev.map((t) => (t.id === item.id ? { ...t, exiting: true } : t)));
    }, Math.max(400, stayMs - 260));
    const rmTimer = window.setTimeout(() => {
      setTopToasts((prev) => prev.filter((t) => t.id !== item.id));
    }, stayMs);
    topToastTimersRef.current.push(fadeTimer, rmTimer);
  };

  useEffect(() => {
    return () => {
      topToastTimersRef.current.forEach((id) => window.clearTimeout(id));
      topToastTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const ev = snap.giftQuestEvent;
    if (!ev || ev.isLocalHuman || showSetup) return;
    if (lastTopGiftKeyRef.current === ev.key) return;
    lastTopGiftKeyRef.current = ev.key;
    pushTopToast(
      {
        id: `gift-${ev.key}`,
        kind: 'gift',
        charKey: ev.playerCharKey,
        item: ev.item,
        playerName: ev.playerName,
        questType: ev.questType,
      },
      4200,
    );
  }, [snap.giftQuestEvent, showSetup]);

  useEffect(() => {
    if (showSetup || !snap.splashVisible) return;
    if (snap.splashIsHuman || snap.splashItem === 'missile') return;
    if (lastTopSplashKeyRef.current === snap.splashKey) return;
    lastTopSplashKeyRef.current = snap.splashKey;
    pushTopToast(
      {
        id: `splash-${snap.splashKey}`,
        kind: 'splash',
        charKey: snap.splashCharKey,
        item: snap.splashItem,
        actorName: snap.splashActorName,
        detail: snap.splashDetail,
        targetCharKey: snap.splashTargetCharKey,
        targetName: snap.splashTargetName,
        text: snap.splashText,
      },
      3600,
    );
  }, [
    snap.splashVisible,
    snap.splashKey,
    snap.splashIsHuman,
    snap.splashItem,
    snap.splashCharKey,
    snap.splashActorName,
    snap.splashDetail,
    snap.splashTargetCharKey,
    snap.splashTargetName,
    snap.splashText,
    showSetup,
  ]);

  useEffect(() => {
    const ln = snap.lanternSpawnNotice;
    if (!ln || showSetup) return;
    if (lastTopLanternKeyRef.current === ln.key) return;
    lastTopLanternKeyRef.current = ln.key;
    pushTopToast(
      {
        id: `lantern-${ln.key}`,
        kind: 'lantern',
        charKey: snap.players[snap.turn]?.charKey ?? 'yier',
        text: ln.text,
      },
      3800,
    );
  }, [snap.lanternSpawnNotice?.key, showSetup]);

  // 启动时预加载全部 7 张轻量 WebP 表情包到内存，触发时零等待秒开
  useEffect(() => {
    const urls = [
      './assets/yier_gift_box_closed.webp',
      './assets/bubu_gift_box_closed.webp',
      './assets/yier_gift_box.webp',
      './assets/bubu_gift_box.webp',
      './assets/item_sixDie.webp',
      './assets/item_twinDice.webp',
      './assets/item_refuel.webp',
      './assets/item_shield.webp',
      './assets/item_missile.webp',
    ];
    urls.forEach((url) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
  }, []);

  const curTurnPlayerType = snap.players[snap.turn]?.type;
  useEffect(() => {
    if (showSetup) {
      setInspectedPid(null);
      return;
    }
    if (curTurnPlayerType === 'human') {
      lastHumanPidRef.current = snap.turn;
      setInspectedPid(null);
    }
  }, [showSetup, snap.turn, curTurnPlayerType]);

  const showEmoteBubble = (playerIdx: number, content: string) => {
    if (emoteTimers.current[playerIdx]) {
      window.clearTimeout(emoteTimers.current[playerIdx]);
    }
    setActiveEmotes((prev) => ({ ...prev, [playerIdx]: content }));
    emoteTimers.current[playerIdx] = window.setTimeout(() => {
      setActiveEmotes((prev) => {
        const next = { ...prev };
        delete next[playerIdx];
        return next;
      });
    }, 5600);
  };

  useEffect(() => {
    if (!snap.latestEmote || showSetup) return;
    showEmoteBubble(snap.latestEmote.pid, snap.latestEmote.text);
  }, [snap.latestEmote?.key, showSetup]);

  const handleSendEmote = (icon: string, text: string) => {
    const curPlayer = snap.players[snap.turn];
    const senderIdx =
      curPlayer && curPlayer.type === 'human'
        ? snap.turn
        : Math.max(
            0,
            snap.players.findIndex((p) => p.type === 'human'),
          );
    showEmoteBubble(senderIdx, `${icon} ${text}`);
    beep(680, 0.06, 'sine', 0.1);
    setEmoteOpen(false);
    onHumanEmote?.(senderIdx);
  };

  useEffect(() => {
    return () => {
      Object.values(emoteTimers.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const handleSecretTap = () => {
    secretTapCount.current += 1;
    if (secretTapTimer.current !== null) {
      window.clearTimeout(secretTapTimer.current);
    }
    if (secretTapCount.current >= 5) {
      secretTapCount.current = 0;
      setGmOpen((v) => !v);
      return;
    }
    secretTapTimer.current = window.setTimeout(() => {
      secretTapCount.current = 0;
    }, 1400);
  };

  useEffect(() => {
    if (!rulesOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRulesOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rulesOpen]);

  const cur = snap.players[snap.turn] ?? snap.players[0];
  if (!cur) return null;

  const isOpponent = cur.type === 'ai';
  const humanTurn = !isOpponent && snap.phase !== 'over' && !showSetup;
  const curHumanNum = snap.players
    .slice(0, snap.turn + 1)
    .filter((p) => p.type === 'human').length;
  const curOppNum = snap.players
    .slice(0, snap.turn + 1)
    .filter((p) => p.type === 'ai').length;

  let actionText = '准备中…';
  if (snap.phase === 'over') actionText = '🏆 对局结束';
  else if (snap.phase === 'fireworksGame' && snap.fireworksGame) {
    actionText = `🎆 合力投骰子冲烟火 (${snap.fireworksGame.totalSum}/${snap.fireworksGame.targetSum})`;
  } else if (snap.phase === 'honeyPotPlace') {
    actionText = `🍯 请点击棋盘任意格子放置蜂蜜罐 (${snap.honeyPotSecondsLeft ?? 15}s)`;
  } else if (snap.phase === 'shopChoice') {
    actionText = `🏪 请选择 1 张道具卡 (${snap.shopSecondsLeft ?? 15}s)`;
  } else if (snap.phase === 'rolling') {
    actionText =
      snap.die !== null && !snap.hudDieRolling ? `掷出 ${snap.die} 点` : '掷骰中…';
  } else if (snap.phase === 'moving') actionText = '移动中…';
  else if (isOpponent) actionText = '对手思考中…';
  else if (snap.pendingItemTarget === 'shield') actionText = '🛡️ 请点选己方棋子开启护盾';
  else if (snap.pendingItemTarget === 'missile') actionText = '🚀 请点选敌方棋子发射导弹';
  else if (snap.phase === 'awaitRoll') actionText = '请掷骰子（可使用道具）';
  else if (snap.phase === 'awaitMove') {
    actionText =
      snap.movableCount === 1
        ? `掷出 ${snap.die} 点 · 点击小人移动`
        : `掷出 ${snap.die} 点 · 请点选棋子`;
  }
  const topPrompt = snap.message ?? actionText;

  const timeSuffix = snap.secondsLeft !== null ? ` (${snap.secondsLeft}s)` : '';

  let rollDisabled = true;
  let rollLabel = '🏆 对局已结束';
  let rollVariant: 'green' | 'pick' | 'disabled' = 'disabled';

  if (snap.phase === 'awaitRoll' && !isOpponent) {
    rollDisabled = false;
    rollLabel = `🎲 掷骰子${timeSuffix}`;
    rollVariant = 'green';
  } else if (snap.phase === 'awaitMove' && !isOpponent) {
    if (snap.movableCount === 1) {
      rollDisabled = false;
      rollLabel = `⚡ 移动棋子${timeSuffix}`;
      rollVariant = 'pick';
    } else {
      rollDisabled = true;
      rollLabel = `👆 请选棋子${timeSuffix}`;
      rollVariant = 'pick';
    }
  } else if (snap.phase === 'fireworksGame') {
    rollLabel = `🎆 烟火投骰中…`;
  } else if (snap.phase === 'honeyPotPlace') {
    rollLabel = `🍯 请点选棋盘 (${snap.honeyPotSecondsLeft ?? 15}s)`;
  } else if (snap.phase === 'shopChoice') {
    rollLabel = `🏪 选购中 (${snap.shopSecondsLeft ?? 15}s)`;
  } else if (snap.phase === 'rolling') {
    rollLabel = '🎲 投掷中…';
  } else if (snap.phase === 'moving') {
    rollLabel = '✈️ 移动中…';
  } else if (isOpponent) {
    rollLabel = '⏳ 对手行动中…';
  }

  const activePips = HUD_PIPS[snap.hudDieFace] ?? [];
  const redFace = snap.hudDieFace === 1 || snap.hudDieFace === 4;
  const rollingSecondFace = snap.twinDice ? ((snap.hudDieFace + 2) % 6) + 1 : null;
  const secondDieFace = snap.hudDieRolling
    ? rollingSecondFace
    : snap.twinDice
      ? snap.twinDice[1]
      : null;
  const secondPips = secondDieFace ? (HUD_PIPS[secondDieFace] ?? []) : [];
  const secondRedFace = secondDieFace === 1 || secondDieFace === 4;

  // 回合切换时自动切到当前行动玩家；点击任意玩家卡片直接切过去看
  useEffect(() => {
    setInspectedPid(null);
  }, [snap.turn]);

  const effectiveQuestPid =
    inspectedPid !== null && snap.players[inspectedPid] ? inspectedPid : snap.turn;
  const questPlayer = snap.players[effectiveQuestPid] ?? cur;
  // 底部道具栏展示当前回合人类玩家的背包（AI 回合时隐藏主动使用条）
  const deckPlayer = cur.type === 'human' ? cur : null;
  const heldItemEntries = deckPlayer
    ? ITEM_ORDER.filter((t) => (deckPlayer.items?.[t] ?? 0) > 0)
    : [];
  const shopPlayer =
    snap.shopPid !== null ? (snap.players[snap.shopPid] ?? cur) : cur;

  return (
    <>
      {/* Screen-edge glow on human turn */}
      <div
        className="pointer-events-none fixed inset-0 z-[9] transition-opacity duration-300"
        style={{
          opacity:
            humanTurn && (snap.phase === 'awaitRoll' || snap.phase === 'awaitMove') ? 0.9 : 0,
          boxShadow: `inset 0 0 64px 8px ${cur.uiColor}52`,
        }}
      />

      {/* 单回合连踩击杀播报（Double Kill / Triple Kill ...） */}
      {snap.killBanner && !showSetup && (
        <div
          key={snap.killBanner.key}
          className="pointer-events-none fixed left-1/2 top-24 md:top-28 z-[24] -translate-x-1/2 max-w-[calc(100vw-24px)]"
        >
          <div
            className="anim-card-pop flex items-center gap-2.5 rounded-2xl border-2 border-amber-300/90 bg-gradient-to-r from-slate-900/92 via-rose-950/92 to-slate-900/92 px-4 py-2 text-white shadow-[0_14px_34px_rgba(0,0,0,0.35)] backdrop-blur-md"
            style={{
              boxShadow: `0 12px 32px rgba(0,0,0,0.36), 0 0 0 3px ${snap.killBanner.playerColor}55`,
            }}
          >
            <CharacterAvatar charKey={snap.killBanner.playerCharKey} size={34} />
            <div className="leading-tight">
              <div className="bg-gradient-to-r from-amber-200 via-yellow-300 to-rose-300 bg-clip-text text-base md:text-xl font-black tracking-wider text-transparent drop-shadow-sm">
                {snap.killBanner.title}
              </div>
              <div className="text-[11px] md:text-xs font-bold text-amber-100/95">
                {snap.killBanner.subtitle}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 一二的馈赠 / 布布不烦恼：本地玩家先弹出可点击礼盒（3秒自动打开），再展示居中表情包+获得提示；AI仅显示弱化顶部小提示 */}
      {snap.giftQuestEvent && !showSetup && giftDismissedKey !== snap.giftQuestEvent.key && (
        snap.giftQuestEvent.isLocalHuman ? (
          giftOpenedKey !== snap.giftQuestEvent.key ? (
            <div
              key={`gift-box-${snap.giftQuestEvent.key}`}
              className="pointer-events-none fixed inset-0 z-[22] flex items-center justify-center p-4"
            >
              <div className="hud-gift-toast-inner flex max-w-[calc(100vw-24px)] flex-col items-center">
                <div
                  className="mb-2 flex flex-col items-center justify-center gap-0.5 max-w-[calc(100vw-28px)] rounded-3xl bg-white/75 px-5 py-2 text-center text-sm sm:text-base font-extrabold text-slate-900 shadow-[0_6px_18px_rgba(0,0,0,0.14)] backdrop-blur-sm anim-card-pop"
                  style={{
                    border: `1.5px solid ${snap.giftQuestEvent.playerColor}99`,
                    textShadow: '0 1px 2px rgba(255,255,255,0.85)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-center gap-x-1.5">
                    <CharacterAvatar charKey={snap.giftQuestEvent.playerCharKey} size={22} />
                    <span>
                      {snap.giftQuestEvent.playerName} 完成
                      {snap.giftQuestEvent.questType === 'bubu' ? '「布布不烦恼」' : '「一二宝的馈赠」'}
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-amber-700">
                    点击礼盒开启奖励（{giftCountdown}秒后自动打开）
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGiftOpenedKey(snap.giftQuestEvent!.key)}
                  aria-label="点击礼盒开启奖励"
                  className="pointer-events-auto relative flex h-40 w-40 md:h-48 md:w-48 items-center justify-center bg-transparent border-0 p-0 cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none"
                >
                  <div
                    className="anim-gift-rays absolute inset-1 rounded-full opacity-70 blur-[2px]"
                    style={{
                      background:
                        snap.giftQuestEvent.questType === 'bubu'
                          ? 'repeating-conic-gradient(from 0deg, rgba(253,224,71,0.55) 0deg 15deg, rgba(147,197,253,0.12) 15deg 30deg)'
                          : 'repeating-conic-gradient(from 0deg, rgba(253,224,71,0.58) 0deg 15deg, rgba(244,114,182,0.14) 15deg 30deg)',
                      maskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
                      WebkitMaskImage: 'radial-gradient(circle, black 35%, transparent 72%)',
                    }}
                  />
                  <div
                    className="absolute inset-4 rounded-full opacity-75 blur-md animate-pulse"
                    style={{
                      background:
                        snap.giftQuestEvent.questType === 'bubu'
                          ? 'radial-gradient(circle, #fef08a 0%, #93c5fd 60%, transparent 100%)'
                          : 'radial-gradient(circle, #fef08a 0%, #f9a8d4 60%, transparent 100%)',
                    }}
                  />
                  <span className="absolute left-3 top-3 text-base text-amber-400 animate-ping" style={{ animationDuration: '1.8s' }}>✦</span>
                  <span className="absolute right-3 top-4 text-sm text-amber-500 animate-pulse">✦</span>
                  <span className="absolute left-4 bottom-4 text-sm text-yellow-400 animate-pulse">✦</span>
                  <img
                    src={`./assets/${snap.giftQuestEvent.questType === 'bubu' ? 'bubu_gift_box_closed.webp' : 'yier_gift_box_closed.webp'}`}
                    alt={snap.giftQuestEvent.questType === 'bubu' ? '布布不烦恼礼盒' : '一二的馈赠礼盒'}
                    loading="eager"
                    decoding="sync"
                    className="anim-gift-wiggle relative h-36 w-36 md:h-44 md:w-44 shrink-0 object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.28)]"
                  />
                  <div className="pointer-events-none absolute bottom-2 right-2 flex items-center justify-center">
                    <span className="absolute h-8 w-8 rounded-full border-2 border-amber-400/85 animate-ping" />
                    <span className="anim-gift-tap relative text-2xl drop-shadow-[0_2px_6px_rgba(0,0,0,0.32)]">👆</span>
                  </div>
                </button>
              </div>
            </div>
          ) : (
          <div
            key={`gift-open-${snap.giftQuestEvent.key}`}
            className="pointer-events-none fixed inset-0 z-[22] flex items-center justify-center p-4"
          >
            <div className="hud-gift-toast-inner flex max-w-[calc(100vw-24px)] flex-col items-center">
              <div
                className="anim-gift-float mb-1.5 flex flex-col items-center justify-center gap-0.5 max-w-[calc(100vw-28px)] rounded-3xl bg-white/68 px-5 py-2 text-center text-sm sm:text-base md:text-lg font-extrabold text-slate-900 shadow-[0_6px_18px_rgba(0,0,0,0.14)] backdrop-blur-sm"
                style={{
                  border: `1.5px solid ${snap.giftQuestEvent.playerColor}99`,
                  textShadow: '0 1px 2px rgba(255,255,255,0.85)',
                }}
              >
                <div className="flex flex-wrap items-center justify-center gap-x-1.5">
                  <span>恭喜</span>
                  <CharacterAvatar charKey={snap.giftQuestEvent.playerCharKey} size={24} />
                  <span>
                    {snap.giftQuestEvent.playerName} 完成
                    {snap.giftQuestEvent.questType === 'bubu' ? '「布布不烦恼」' : '「一二宝的馈赠」'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-x-1.5">
                  <span>获得</span>
                  <span
                    className="inline-flex items-center gap-1"
                    style={{ color: ITEM_DEFS[snap.giftQuestEvent.item].accentColor }}
                  >
                    <ItemIcon item={snap.giftQuestEvent.item} size={22} />
                    <span>{ITEM_DEFS[snap.giftQuestEvent.item].name}</span>
                  </span>
                </div>
              </div>
              <img
                src={`./assets/${snap.giftQuestEvent.questType === 'bubu' ? 'bubu_gift_box.webp' : 'yier_gift_box.webp'}?k=${snap.giftQuestEvent.key}`}
                alt={snap.giftQuestEvent.questType === 'bubu' ? '布布不烦恼' : '一二的馈赠'}
                loading="eager"
                decoding="sync"
                className="anim-gift-sticker h-36 w-36 md:h-44 md:w-44 shrink-0 object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.28)]"
              />
            </div>
          </div>
          )
        ) : null
      )}

      {/* Turn / Item splash：本地玩家居中展示表情包+提示；非本地AI使用奶油派炸弹时同规格大提示但不显示表情包，其余仅顶部弱化提示 */}
      {snap.splashIsHuman || snap.splashItem === 'missile' ? (
        <div
          className={`pointer-events-none fixed inset-0 z-[20] flex items-center justify-center p-4 transition-opacity duration-200 ${
            snap.splashVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            className={`hud-item-splash-inner flex max-w-[calc(100vw-24px)] flex-col items-center gap-1.5 transition-transform duration-200 ${
              snap.splashVisible ? 'scale-100' : 'scale-90'
            }`}
          >
            {snap.splashVisible && snap.splashItem && snap.splashIsHuman && (
              <img
                key={`item-sticker-${snap.splashKey}`}
                src={`./assets/item_${snap.splashItem}.webp`}
                alt={ITEM_DEFS[snap.splashItem].name}
                loading="eager"
                decoding="sync"
                className="h-28 w-28 md:h-32 md:w-32 shrink-0 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.24)]"
              />
            )}
            <div
              className="flex flex-wrap items-center justify-center gap-2 rounded-full bg-white/88 px-5 py-2 text-sm sm:text-base md:text-lg font-extrabold text-slate-800 backdrop-blur-sm"
              style={{
                border: `2.5px solid ${snap.splashColor}`,
                boxShadow: `0 12px 32px rgba(0,0,0,0.2), 0 0 0 4px ${snap.splashColor}28`,
              }}
            >
              <CharacterAvatar charKey={snap.splashCharKey} size={28} />
              {snap.splashItem && snap.splashItem !== 'shield' && snap.splashActorName ? (
                <>
                  <span>{snap.splashActorName} 使用</span>
                  <span
                    className="inline-flex items-center gap-1"
                    style={{ color: ITEM_DEFS[snap.splashItem].accentColor }}
                  >
                    <ItemIcon item={snap.splashItem} size={22} />
                    <span>「{ITEM_DEFS[snap.splashItem].name}」</span>
                  </span>
                  {snap.splashDetail && <span>· {snap.splashDetail}</span>}
                  {snap.splashTargetCharKey && snap.splashTargetName && (
                    <span className="inline-flex items-center gap-1.5">
                      <CharacterAvatar charKey={snap.splashTargetCharKey} size={26} />
                      <span>{snap.splashTargetName}！</span>
                    </span>
                  )}
                </>
              ) : snap.splashItem === 'shield' ? (
                <>
                  <ItemIcon item="shield" size={22} />
                  <span>{snap.splashText}</span>
                </>
              ) : (
                <span>{snap.splashText}</span>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* 顶部多行滚动提示队列：先来的播完淡出后，下方消息自动顶上，杜绝重叠 */}
      {!showSetup && topToasts.length > 0 && (
        <div className="pointer-events-none fixed left-1/2 top-14 md:top-16 z-[18] -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[calc(100vw-32px)]">
          {topToasts.map((toast) => (
            <div
              key={toast.id}
              className={`anim-msg-pop flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-white/65 bg-white/74 px-3.5 py-1 text-[11px] md:text-xs font-bold text-slate-700 shadow-xs backdrop-blur-sm transition-all duration-250 ${
                toast.exiting ? 'opacity-0 -translate-y-2 scale-95' : 'opacity-95 translate-y-0 scale-100'
              }`}
            >
              {toast.kind === 'lantern' ? (
                <span className="inline-flex items-center gap-1 font-extrabold text-amber-800">
                  <span>{toast.text}</span>
                </span>
              ) : (
                <>
                  <CharacterAvatar charKey={toast.charKey} size={18} />
                  {toast.kind === 'gift' && toast.item ? (
                <>
                  <span>
                    {toast.playerName} 完成
                    {toast.questType === 'bubu' ? '「布布不烦恼」' : '「一二宝的馈赠」'}，获得
                  </span>
                  <span
                    className="inline-flex items-center gap-1 font-extrabold"
                    style={{ color: ITEM_DEFS[toast.item].accentColor }}
                  >
                    <ItemIcon item={toast.item} size={15} />
                    <span>{ITEM_DEFS[toast.item].name}</span>
                  </span>
                </>
              ) : toast.item && toast.item !== 'shield' && toast.actorName ? (
                <>
                  <span>{toast.actorName} 使用</span>
                  <span
                    className="inline-flex items-center gap-1 font-extrabold"
                    style={{ color: ITEM_DEFS[toast.item].accentColor }}
                  >
                    <ItemIcon item={toast.item} size={15} />
                    <span>「{ITEM_DEFS[toast.item].name}」</span>
                  </span>
                  {toast.detail && <span>· {toast.detail}</span>}
                  {toast.targetCharKey && toast.targetName && (
                    <span className="inline-flex items-center gap-1">
                      <CharacterAvatar charKey={toast.targetCharKey} size={18} />
                      <span>{toast.targetName}！</span>
                    </span>
                  )}
                </>
              ) : toast.item === 'shield' ? (
                <>
                  <ItemIcon item="shield" size={15} />
                  <span>{toast.text}</span>
                </>
              ) : (
                <span>{toast.text}</span>
              )}
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="pointer-events-none fixed inset-0 z-10">
        {/* Party / Player list + minimal transparent Quest text below */}
        <div
          className="hud-left-corner absolute left-2.5 top-2.5 md:left-3.5 md:top-3.5 flex flex-col items-start gap-1.5"
          style={{ paddingTop: 'env(safe-area-inset-top)', paddingLeft: 'env(safe-area-inset-left)' }}
        >
          <div className="flex items-start gap-1">
            {partyExpanded ? (
              <>
                <div className="flex w-[124px] md:w-[152px] flex-col gap-1">
            {snap.players.map((pl, i) => {
              const humanNum = snap.players
                .slice(0, i + 1)
                .filter((p) => p.type === 'human').length;
              const oppNum = snap.players
                .slice(0, i + 1)
                .filter((p) => p.type === 'ai').length;
              const bubble = activeEmotes[i];
              const allHeldItems = ITEM_PRIORITY_ORDER.filter((t) => (pl.items?.[t] ?? 0) > 0);
              const heldItems = allHeldItems.slice(0, 2);
              const hasMoreItems = allHeldItems.length > 2;
              const isQuestSelected = effectiveQuestPid === i;
              return (
                <div key={i} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectedPid(i);
                      setQuestExpanded(true);
                      setSelectedQuestKey(null);
                      setSelectedItemKey(null);
                    }}
                    title={`点击查看 ${pl.name} 的任务与道具详情`}
                    className={`pointer-events-auto flex w-full items-start gap-1.5 rounded-[11px] px-2 py-1 md:px-2.5 md:py-1.5 text-left transition-all duration-200 cursor-pointer hover:bg-white ${
                      pl.active
                        ? 'bg-white opacity-100 translate-x-1'
                        : isQuestSelected
                          ? 'bg-white/95 opacity-100'
                          : 'bg-white/85 opacity-90'
                    }`}
                    style={{
                      border: `2px solid ${
                        pl.active
                          ? pl.uiColor
                          : isQuestSelected
                            ? `${pl.uiColor}99`
                            : 'rgba(255,255,255,0.8)'
                      }`,
                      boxShadow: pl.active
                        ? `0 8px 22px rgba(0,0,0,0.16), 0 0 0 3px ${pl.uiColor}2e`
                        : isQuestSelected
                          ? `0 6px 16px rgba(60,80,110,0.16), 0 0 0 2px ${pl.uiColor}24`
                          : '0 4px 12px rgba(60,80,110,0.14)',
                    }}
                  >
                    <div className="relative mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center">
                      <CharacterAvatar charKey={pl.charKey} size={24} />
                      <span
                        className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-white shadow-sm"
                        style={{ backgroundColor: pl.colorHex }}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <b className="truncate text-[10px] md:text-[11px] text-slate-800">
                          {pl.name}
                        </b>
                        {pl.finishRank !== null ? (() => {
                          const isTiedRank =
                            snap.players.filter((x) => x.finishRank === pl.finishRank).length > 1;
                          return (
                            <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[8px] md:text-[9px] font-extrabold text-amber-800 whitespace-nowrap">
                              {pl.finishRank === 1
                                ? isTiedRank ? '🥇 并列第1' : '🥇 第1名'
                                : pl.finishRank === 2
                                  ? isTiedRank ? '🥈 并列第2' : '🥈 第2名'
                                  : pl.finishRank === 3
                                    ? isTiedRank ? '🥉 并列第3' : '🥉 第3名'
                                    : isTiedRank ? `并列第${pl.finishRank}` : `第${pl.finishRank}名`}
                            </span>
                          );
                        })() : (
                          <span
                            className="shrink-0 rounded px-1.5 py-0.5 text-[8px] md:text-[9px] font-bold whitespace-nowrap"
                            style={{
                              backgroundColor: pl.active ? pl.uiColor : '#eef1f5',
                              color: pl.active ? '#ffffff' : '#64748b',
                            }}
                          >
                            {pl.active
                              ? pl.type === 'ai'
                                ? '思考中'
                                : '行动中'
                              : pl.type === 'ai'
                                ? `对手${oppNum}`
                                : `玩家${humanNum}`}
                          </span>
                        )}
                      </div>
                      <div
                        className="mt-0.5 flex items-center gap-1 text-[9px] font-semibold text-slate-500 tabular-nums leading-tight"
                        title={`踩人 ${pl.kda?.stomps ?? 0} / 被踩 ${pl.kda?.stomped ?? 0} / 击破护盾 ${pl.kda?.shieldBreaks ?? 0}`}
                      >
                        <span className="text-slate-400">K/D/A</span>
                        <span>
                          {pl.kda?.stomps ?? 0}/{pl.kda?.stomped ?? 0}/{pl.kda?.shieldBreaks ?? 0}
                        </span>
                      </div>

                      {/* 持有道具（固定优先级最多展示 2 个，超出显示省略号） */}
                      {heldItems.length > 0 && (
                        <div className="mt-1 flex flex-nowrap items-center gap-0.5">
                          {heldItems.map((itemKey) => {
                            const def = ITEM_DEFS[itemKey];
                            const cnt = pl.items[itemKey];
                            return (
                              <span
                                key={itemKey}
                                title={`${def.name} ×${cnt}（${def.shortEffect}）`}
                                className="inline-flex shrink-0 items-center gap-0.5 rounded border px-[3px] md:px-1 py-0.5 text-[8.5px] md:text-[9px] font-bold leading-none tabular-nums"
                                style={{
                                  borderColor: `${def.accentColor}45`,
                                  backgroundColor: `${def.accentColor}14`,
                                  color: def.accentColor,
                                }}
                              >
                                <ItemIcon item={itemKey} size={10} />
                                <span>×{cnt}</span>
                              </span>
                            );
                          })}
                          {hasMoreItems && (
                            <span
                              title={`共持有 ${allHeldItems.length} 种道具，点击查看全部`}
                              className="shrink-0 px-0.5 text-[10px] font-extrabold leading-none text-slate-400"
                            >
                              ···
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>

                  {(bubble || (pl.personalBuffs && pl.personalBuffs.length > 0)) && (
                    <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2 z-30 flex flex-col items-start gap-1">
                      {pl.personalBuffs && pl.personalBuffs.map((pb) => (
                        <div
                          key={pb.id}
                          className="flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1 text-[10px] md:text-[11px] font-extrabold text-white shadow-lg"
                          style={{
                            background: `linear-gradient(135deg, ${pb.accentColor}, #3a2318)`,
                            border: '1.5px solid rgba(255, 232, 178, 0.85)',
                          }}
                        >
                          <span>{pb.icon}</span>
                          <span>{pb.name}</span>
                          <span className="rounded bg-black/25 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-100">
                            {pb.detail}
                          </span>
                        </div>
                      ))}
                      {bubble && (
                        <div className="anim-msg-pop whitespace-nowrap rounded-full border border-amber-200 bg-white/98 px-2.5 py-1 text-[11px] font-extrabold text-slate-800 shadow-md">
                          {bubble}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
                </div>
                <button
                  type="button"
                  onClick={() => setPartyExpanded(false)}
                  title="向左收起队伍栏"
                  aria-label="向左收起队伍栏"
                  className="pointer-events-auto mt-1.5 -ml-0.5 flex h-5 w-4 shrink-0 items-center justify-center rounded-full bg-white/35 text-[9px] font-bold text-slate-500/80 backdrop-blur-[2px] transition-all hover:bg-white/75 hover:text-slate-800 cursor-pointer"
                >
                  ◂
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setPartyExpanded(true)}
                title="展开队伍栏"
                aria-label="展开队伍栏"
                className="pointer-events-auto flex h-8 w-8 md:h-[34px] md:w-[34px] items-center justify-center rounded-xl border border-white/80 bg-white/68 text-slate-600/90 shadow-[0_6px_16px_rgba(60,80,110,0.16)] backdrop-blur-md transition-all hover:bg-white/95 hover:text-slate-900 cursor-pointer"
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="3.5" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a3.5 3.5 0 0 1 0 6.74" />
                </svg>
              </button>
            )}
          </div>

          {/* 队伍栏下方：金铲铲式左侧竖排切换（任务 / 道具）+ 点击弹出气泡详情 */}
          {(() => {
            const questHeldItems = ITEM_PRIORITY_ORDER.filter((it) => (questPlayer.items?.[it] ?? 0) > 0);
            const questTotalItemCount = questHeldItems.reduce(
              (sum, it) => sum + (questPlayer.items?.[it] ?? 0),
              0,
            );
            const td = questPlayer ? CHAR_TALENTS[questPlayer.charKey] : undefined;
            const talentRem = questPlayer.talentCharges ?? 0;
            const r1 = questPlayer.quest?.roll1 ?? 0;
            const r2 = questPlayer.quest?.roll2 ?? 0;
            const giftMet = (r1 >= 1 ? 1 : 0) + (r2 >= 1 ? 1 : 0);
            const stompedCnt = questPlayer.quest?.stomped ?? 0;

            return (
              <div ref={leftQuestDockRef} className="pointer-events-none flex items-start gap-2">
                {/* 最左侧竖排 2选1 图标切换条（保持浅白磨砂风格，纯图标） */}
                <div className="pointer-events-auto flex w-8 md:w-[34px] shrink-0 flex-col divide-y divide-slate-400/20 overflow-hidden rounded-xl border border-white/80 bg-white/68 shadow-[0_6px_16px_rgba(60,80,110,0.16)] backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedQuestKey(null);
                      setSelectedItemKey(null);
                      if (questExpanded && leftTab === 'quest') {
                        setQuestExpanded(false);
                      } else {
                        setLeftTab('quest');
                        setQuestExpanded(true);
                      }
                    }}
                    title={questExpanded && leftTab === 'quest' ? '收起任务栏' : '查看任务与技能'}
                    aria-label="任务"
                    className={`flex h-9 md:h-10 w-full items-center justify-center transition-all cursor-pointer ${
                      questExpanded && leftTab === 'quest'
                        ? 'bg-white/95 text-[#b57c45] shadow-[inset_0_0_0_1px_rgba(181,124,69,0.2)]'
                        : 'text-slate-600/90 hover:bg-white/45 hover:text-slate-900'
                    }`}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polygon points="12 2.5 20.5 7.2 20.5 16.8 12 21.5 3.5 16.8 3.5 7.2" />
                      <circle cx="12" cy="12" r="3.1" fill="currentColor" stroke="none" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedQuestKey(null);
                      setSelectedItemKey(null);
                      if (questExpanded && leftTab === 'items') {
                        setQuestExpanded(false);
                      } else {
                        setLeftTab('items');
                        setQuestExpanded(true);
                      }
                    }}
                    title={questExpanded && leftTab === 'items' ? '收起道具栏' : '查看道具'}
                    aria-label="道具"
                    className={`flex min-h-[38px] md:min-h-[42px] w-full flex-col items-center justify-center gap-0.5 py-1 transition-all cursor-pointer ${
                      questExpanded && leftTab === 'items'
                        ? 'bg-white/95 text-[#b57c45] shadow-[inset_0_0_0_1px_rgba(181,124,69,0.2)]'
                        : 'text-slate-600/90 hover:bg-white/45 hover:text-slate-900'
                    }`}
                  >
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M8 7V5a4 4 0 0 1 8 0v2" />
                      <rect x="4" y="7" width="16" height="13" rx="3.5" />
                      <path d="M4 12h16" />
                      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
                    </svg>
                    {questTotalItemCount > 0 && (
                      <span className="rounded bg-[#d69a4e] px-1 py-[1px] text-[8.5px] font-black leading-none text-white tabular-nums">
                        {questTotalItemCount}
                      </span>
                    )}
                  </button>
                </div>

                {/* 右侧透明浮动列表：无背景框，仅圆形图标可点击，名称与进度透明且不可点击 */}
                {questExpanded && (
                  <div className="pointer-events-none flex flex-col items-start gap-2 pt-0.5">
                    {leftTab === 'quest' ? (
                      <>
                        {/* 天赋技能（柔和浅紫边框，与任务区分） */}
                        {td && (
                          <div className="pointer-events-none flex items-center gap-2">
                            <div className="pointer-events-auto relative shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedQuestKey((curKey) =>
                                    curKey === 'talent' ? null : 'talent',
                                  )
                                }
                                aria-label={`查看技能 ${td.name}`}
                                className={`flex h-[35px] w-[35px] md:h-[38px] md:w-[38px] items-center justify-center drop-shadow-[0_3px_6px_rgba(30,41,59,0.24)] transition-transform cursor-pointer hover:scale-105 active:scale-95 ${
                                  selectedQuestKey === 'talent' ? 'scale-105 drop-shadow-[0_0_6px_rgba(255,255,255,0.95)]' : ''
                                }`}
                                style={{
                                  ...SKILL_HEX_CLIP,
                                  backgroundColor: '#9b84bf',
                                }}
                              >
                                <span
                                  className="flex h-[30px] w-[30px] md:h-[33px] md:w-[33px] items-center justify-center"
                                  style={{
                                    ...SKILL_HEX_CLIP,
                                    backgroundColor: td.accentBg,
                                    color: td.accentText,
                                  }}
                                >
                                  {renderTalentSvg(questPlayer.charKey)}
                                </span>
                              </button>

                              {selectedQuestKey === 'talent' && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="anim-card-pop pointer-events-auto absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-40 w-[202px] md:w-[232px] max-w-[calc(100vw-112px)] rounded-2xl border border-white/95 bg-white/96 p-2.5 text-[10.5px] leading-snug text-slate-700 shadow-[0_12px_28px_rgba(15,23,42,0.26)] backdrop-blur-md"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="absolute -left-1.5 top-1/2 -translate-y-1/2 h-3 w-3 rotate-45 border-l border-b border-white/95 bg-white/96"
                                  />
                                  <div className="relative">
                                    <div
                                      className="mb-1 flex items-center justify-between gap-1 font-extrabold"
                                      style={{ color: td.accentText }}
                                    >
                                      <span>✨ {td.name}</span>
                                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-600">
                                        {questPlayer.name} · 技能
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-slate-700">{td.desc}</div>
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="pointer-events-none select-none leading-tight [text-shadow:0_1px_3px_rgba(0,0,0,0.92),0_0_6px_rgba(0,0,0,0.55)]">
                              <div className="text-[11px] md:text-[11.5px] font-extrabold text-white whitespace-nowrap">
                                {td.name}
                              </div>
                              <div className="mt-0.5 text-[9.5px] font-bold text-amber-100 tabular-nums whitespace-nowrap">
                                {questPlayer.charKey === 'mocha'
                                  ? `${talentRem}/1·常驻`
                                  : td.maxCharges > 0
                                    ? `${talentRem}/${td.maxCharges}`
                                    : '已生效'}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* 一二的馈赠（柔和水粉卡其/鼠尾草任务边框，圆形） */}
                        <div className="pointer-events-none flex items-center gap-2">
                          <div className="pointer-events-auto relative shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedQuestKey((curKey) => (curKey === 'gift' ? null : 'gift'))
                              }
                              aria-label="查看任务 一二的馈赠"
                              className={`flex h-[34px] w-[34px] md:h-[37px] md:w-[37px] items-center justify-center rounded-full border-2 border-[#bfa07a] bg-[#fbf7f0] text-[#9c7850] shadow-[0_3px_8px_rgba(30,41,59,0.22)] transition-transform cursor-pointer hover:scale-105 active:scale-95 ${
                                selectedQuestKey === 'gift' ? 'scale-105 ring-2 ring-white/90' : ''
                              }`}
                            >
                              <svg
                                width="17"
                                height="17"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.1"
                                strokeLinejoin="round"
                                aria-hidden="true"
                              >
                                <rect x="3.5" y="3.5" width="17" height="17" rx="4" fill="#fffdf8" />
                                <circle cx="8.8" cy="8.8" r="1.5" fill="currentColor" stroke="none" />
                                <circle cx="15.2" cy="15.2" r="1.5" fill="currentColor" stroke="none" />
                              </svg>
                            </button>

                            {selectedQuestKey === 'gift' && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="anim-card-pop pointer-events-auto absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-40 w-[202px] md:w-[232px] max-w-[calc(100vw-112px)] rounded-2xl border border-amber-200 bg-white/96 p-2.5 text-[10.5px] leading-snug text-slate-700 shadow-[0_12px_28px_rgba(15,23,42,0.26)] backdrop-blur-md"
                              >
                                <span
                                  aria-hidden="true"
                                  className="absolute -left-1.5 top-1/2 -translate-y-1/2 h-3 w-3 rotate-45 border-l border-b border-amber-200 bg-white/96"
                                />
                                <div className="relative space-y-1.5">
                                  <div className="flex items-center justify-between gap-1 font-extrabold text-amber-800">
                                    <span>🎲 一二的馈赠</span>
                                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px]">
                                      🎁 随机卡×1
                                    </span>
                                  </div>
                                  <div className="space-y-0.5 rounded-lg bg-amber-50/75 px-2 py-1 text-[10px] tabular-nums">
                                    <div className="flex items-center justify-between">
                                      <span>骰子摇出 1 点</span>
                                      <span className={r1 >= 1 ? 'font-extrabold text-emerald-700' : 'font-bold'}>
                                        {r1}/1
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                      <span>骰子摇出 2 点</span>
                                      <span className={r2 >= 1 ? 'font-extrabold text-emerald-700' : 'font-bold'}>
                                        {r2}/1
                                      </span>
                                    </div>
                                  </div>
                                  <div className="text-[9.5px] text-slate-600">
                                    同时满足后自动消耗各 1 次，兑换 1 张随机道具卡。
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="pointer-events-none select-none leading-tight [text-shadow:0_1px_3px_rgba(0,0,0,0.92),0_0_6px_rgba(0,0,0,0.55)]">
                            <div className="text-[11px] md:text-[11.5px] font-extrabold text-white whitespace-nowrap">
                              一二的馈赠
                            </div>
                            <div
                              className={`mt-0.5 text-[9.5px] font-bold tabular-nums whitespace-nowrap ${
                                giftMet > 0 ? 'text-emerald-200' : 'text-amber-100'
                              }`}
                            >
                              {giftMet} / 2
                            </div>
                          </div>
                        </div>

                        {/* 布布不烦恼（柔和雾蓝灰任务边框，圆形） */}
                        <div className="pointer-events-none flex items-center gap-2">
                          <div className="pointer-events-auto relative shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedQuestKey((curKey) => (curKey === 'bubu' ? null : 'bubu'))
                              }
                              aria-label="查看任务 布布不烦恼"
                              className={`flex h-[34px] w-[34px] md:h-[37px] md:w-[37px] items-center justify-center rounded-full border-2 border-[#7fa3b8] bg-[#f3f8fb] text-[#587e96] shadow-[0_3px_8px_rgba(30,41,59,0.22)] transition-transform cursor-pointer hover:scale-105 active:scale-95 ${
                                selectedQuestKey === 'bubu' ? 'scale-105 ring-2 ring-white/90' : ''
                              }`}
                            >
                              <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                aria-hidden="true"
                              >
                                <circle cx="10.5" cy="13" r="6.2" fill="#e6f1f8" />
                                <circle cx="17.5" cy="7.5" r="2.8" fill="#d5e9f5" />
                                <path d="M8.3 10.6a2.5 2.5 0 0 1 2.4-1.5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
                              </svg>
                            </button>

                            {selectedQuestKey === 'bubu' && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="anim-card-pop pointer-events-auto absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-40 w-[202px] md:w-[232px] max-w-[calc(100vw-112px)] rounded-2xl border border-sky-200 bg-white/96 p-2.5 text-[10.5px] leading-snug text-slate-700 shadow-[0_12px_28px_rgba(15,23,42,0.26)] backdrop-blur-md"
                              >
                                <span
                                  aria-hidden="true"
                                  className="absolute -left-1.5 top-1/2 -translate-y-1/2 h-3 w-3 rotate-45 border-l border-b border-sky-200 bg-white/96"
                                />
                                <div className="relative space-y-1.5">
                                  <div className="flex items-center justify-between gap-1 font-extrabold text-sky-800">
                                    <span>🫧 布布不烦恼</span>
                                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[9px]">
                                      🎁 泡泡/奶茶×1
                                    </span>
                                  </div>
                                  <div className="rounded-lg bg-sky-50/75 px-2 py-1 text-[10px]">
                                    累计被对手踩中 <b className="text-sky-800">{stompedCnt}/2</b> 次后，自动消耗 2 次随机获得软绵绵泡泡罩或双倍珍珠奶茶。
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="pointer-events-none select-none leading-tight [text-shadow:0_1px_3px_rgba(0,0,0,0.92),0_0_6px_rgba(0,0,0,0.55)]">
                            <div className="text-[11px] md:text-[11.5px] font-extrabold text-white whitespace-nowrap">
                              布布不烦恼
                            </div>
                            <div
                              className={`mt-0.5 text-[9.5px] font-bold tabular-nums whitespace-nowrap ${
                                stompedCnt > 0 ? 'text-sky-200' : 'text-white/85'
                              }`}
                            >
                              {stompedCnt} / 2
                            </div>
                          </div>
                        </div>
                      </>
                    ) : questHeldItems.length > 0 ? (
                      questHeldItems.map((itemKey) => {
                        const def = ITEM_DEFS[itemKey];
                        const cnt = questPlayer.items[itemKey];
                        const isOpen = selectedItemKey === itemKey;
                        return (
                          <div key={itemKey} className="pointer-events-none flex items-center gap-2">
                            <div className="pointer-events-auto relative shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedItemKey((curKey) =>
                                    curKey === itemKey ? null : itemKey,
                                  )
                                }
                                aria-label={`查看道具 ${def.name}`}
                                className={`flex h-[34px] w-[34px] md:h-[37px] md:w-[37px] items-center justify-center rounded-xl border-2 bg-white/88 shadow-[0_3px_10px_rgba(30,41,59,0.22)] backdrop-blur-xs transition-transform cursor-pointer hover:scale-105 active:scale-95 ${
                                  isOpen ? 'scale-105 ring-2 ring-white/90' : ''
                                }`}
                                style={{ borderColor: `${def.accentColor}88` }}
                              >
                                <ItemIcon item={itemKey} size={23} />
                              </button>

                              {isOpen && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="anim-card-pop pointer-events-auto absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-40 w-[202px] md:w-[232px] max-w-[calc(100vw-112px)] rounded-2xl border bg-white/96 p-2.5 text-[10.5px] leading-snug text-slate-700 shadow-[0_12px_28px_rgba(15,23,42,0.26)] backdrop-blur-md"
                                  style={{ borderColor: `${def.accentColor}66` }}
                                >
                                  <span
                                    aria-hidden="true"
                                    className="absolute -left-1.5 top-1/2 -translate-y-1/2 h-3 w-3 rotate-45 border-l border-b bg-white/96"
                                    style={{ borderColor: `${def.accentColor}66` }}
                                  />
                                  <div className="relative space-y-1">
                                    <div
                                      className="flex items-center justify-between gap-1 font-extrabold"
                                      style={{ color: def.accentColor }}
                                    >
                                      <span className="inline-flex items-center gap-1">
                                        <ItemIcon item={itemKey} size={16} />
                                        <span>{def.name}</span>
                                      </span>
                                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] text-slate-600">
                                        {def.categoryLabel}
                                      </span>
                                    </div>
                                    <div className="text-[10.5px] font-medium text-slate-700">
                                      功能：{def.desc}
                                    </div>
                                    <div className="text-[9.5px] font-semibold text-amber-700/90">
                                      限制：{def.limitNote}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="pointer-events-none select-none leading-tight [text-shadow:0_1px_3px_rgba(0,0,0,0.92),0_0_6px_rgba(0,0,0,0.55)]">
                              <div className="text-[11px] md:text-[11.5px] font-extrabold text-white whitespace-nowrap">
                                {def.name}
                              </div>
                              <div className="mt-0.5 text-[9.5px] font-bold text-amber-100 tabular-nums whitespace-nowrap">
                                ×{cnt}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="pointer-events-none select-none py-1.5 leading-snug [text-shadow:0_1px_3px_rgba(0,0,0,0.92),0_0_6px_rgba(0,0,0,0.55)]">
                        <div className="text-[11px] md:text-[11.5px] font-extrabold text-white">
                          小兜兜空空如也 ~
                        </div>
                        <div className="mt-0.5 text-[9.5px] font-bold text-amber-100/95">
                          去踩花灯或小店淘零食吧 🎒
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Bottom-center focal point: Turn Owner + Action/Event Pills side-by-side above Dice Pod */}
        <div className="hud-bottom-dock pointer-events-auto absolute bottom-2.5 md:bottom-4 left-1/2 -translate-x-1/2 flex max-w-[calc(100vw-20px)] flex-col items-center gap-1.5" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          {!bottomDockExpanded ? (
            <button
              type="button"
              onClick={() => setBottomDockExpanded(true)}
              title="展开骰子与消息栏"
              aria-label="展开骰子与消息栏"
              className="flex items-center gap-1.5 rounded-t-xl rounded-b-lg border border-white/80 bg-white/88 px-3.5 py-1 text-xs font-extrabold text-slate-700 shadow-[0_6px_18px_rgba(30,40,55,0.16)] backdrop-blur-sm transition-colors hover:bg-white cursor-pointer"
            >
              <span>▴ 展开操作</span>
            </button>
          ) : (
            <>
          {gmOpen && (
            <div className="anim-card-pop mb-0.5 flex flex-col gap-1.5 rounded-2xl border border-emerald-400/40 bg-slate-900/92 px-3 py-2 text-xs text-white shadow-2xl backdrop-blur-md">
              <div className="flex items-center gap-1.5">
                <span className="w-[58px] shrink-0 text-center rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300 border border-emerald-400/30">
                  GM 控骰
                </span>
                <button
                  type="button"
                  onClick={() => onSetGmDie(null)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                    snap.gmDie === null
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  随机
                </button>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onSetGmDie(n)}
                    className={`h-7 w-7 rounded-lg font-mono text-xs font-extrabold transition cursor-pointer ${
                      snap.gmDie === n
                        ? 'bg-emerald-500 text-white ring-2 ring-emerald-300 shadow-sm'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setGmOpen(false)}
                  className="ml-auto flex h-6 w-6 items-center justify-center rounded-lg bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white cursor-pointer"
                  title="关闭 GM 面板"
                >
                  ✕
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="w-[58px] shrink-0 text-center rounded-md bg-amber-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-300 border border-amber-400/30">
                  道具
                </span>
                {ITEM_ORDER.map((itemKey) => {
                  const def = ITEM_DEFS[itemKey];
                  return (
                    <button
                      key={itemKey}
                      type="button"
                      onClick={() => onGmGrantItem(itemKey)}
                      title={`GM 获得 +1「${def.name}」`}
                      aria-label={`GM 获得 ${def.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 transition hover:bg-slate-700 hover:scale-105 active:scale-95 cursor-pointer"
                    >
                      <ItemIcon item={itemKey} size={18} />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={onGmClearItems}
                  title="清空当前玩家所有道具"
                  className="ml-auto rounded-lg border border-rose-400/35 bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-200 transition hover:bg-rose-500/35 hover:text-white active:scale-95 cursor-pointer"
                >
                  清空
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="w-[58px] shrink-0 text-center rounded-md bg-violet-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-violet-300 border border-violet-400/30">
                  托管
                </span>
                <button
                  type="button"
                  onClick={onToggleGmAutoPlay}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    snap.gmAutoPlay
                      ? 'bg-violet-500 text-white ring-2 ring-violet-300 shadow-sm'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <span>🤖</span>
                  <span>自动游戏：{snap.gmAutoPlay ? '已开启' : '关闭'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="w-[58px] shrink-0 text-center rounded-md bg-sky-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-sky-300 border border-sky-400/30">
                  天气
                </span>
                {(
                  [
                    ['morning', '🌅', '清晨'],
                    ['noon', '☀️', '中午'],
                    ['afternoon', '🌇', '下午'],
                    ['evening', '🌙', '夜晚'],
                  ] as [TimeOfDay, string, string][]
                ).map(([tod, icon, label]) => (
                  <button
                    key={tod}
                    type="button"
                    onClick={() => onSetGmTimeOfDay(tod)}
                    title={`切换天气：${label}`}
                    className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                      snap.timeOfDay === tod
                        ? 'bg-sky-500 text-white shadow-sm'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <span>{icon}</span>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="w-[58px] shrink-0 text-center rounded-md bg-amber-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-300 border border-amber-400/30">
                  倍速
                </span>
                <input
                  type="range"
                  min={1.0}
                  max={8.0}
                  step={0.5}
                  value={snap.gameSpeed}
                  onChange={(e) => onSetGameSpeed(parseFloat(e.target.value), true)}
                  aria-label="GM 倍速"
                  className="h-1.5 flex-1 min-w-0 cursor-pointer accent-amber-400"
                />
                <span className="w-10 shrink-0 text-right font-mono text-[11px] font-bold tabular-nums text-amber-300">
                  {snap.gameSpeed.toFixed(1)}x
                </span>
              </div>
              <div className="flex flex-col gap-1.5 border-t border-slate-700/70 pt-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="w-[58px] shrink-0 text-center rounded-md bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-cyan-300 border border-cyan-400/30">
                    瞬移
                  </span>
                  <select
                    value={Math.min(gmTpPid, Math.max(0, snap.players.length - 1))}
                    onChange={(e) => setGmTpPid(Number(e.target.value))}
                    aria-label="选择玩家"
                    className="h-7 rounded-lg bg-slate-800 px-1.5 text-[11px] font-bold text-slate-100 border border-slate-700 outline-none cursor-pointer"
                  >
                    {snap.players.map((pl, i) => (
                      <option key={i} value={i}>
                        {i + 1}P {pl.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={gmTpIdx}
                    onChange={(e) => setGmTpIdx(Number(e.target.value))}
                    aria-label="选择棋子编号"
                    className="h-7 rounded-lg bg-slate-800 px-1.5 text-[11px] font-bold text-slate-100 border border-slate-700 outline-none cursor-pointer"
                  >
                    {[0, 1, 2, 3].map((k) => (
                      <option key={k} value={k}>
                        #{k + 1}号熊
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={-1}
                    max={56}
                    value={gmTpPos}
                    onChange={(e) => setGmTpPos(Math.max(-1, Math.min(56, parseInt(e.target.value || '0', 10) || 0)))}
                    aria-label="目标格子编号"
                    title="-1基地 / 0起点 / 1~50外圈 / 51~55走廊 / 56终点"
                    className="h-7 w-14 rounded-lg bg-slate-800 px-2 text-center font-mono text-[11px] font-bold text-cyan-200 border border-slate-700 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onGmTeleportPlane(Math.min(gmTpPid, Math.max(0, snap.players.length - 1)), gmTpIdx, gmTpPos)}
                    className="ml-auto rounded-lg bg-cyan-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 transition hover:bg-cyan-400 active:scale-95 cursor-pointer"
                  >
                    执行瞬移
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1 pl-[64px]">
                  {(
                    [
                      ['基地', -1],
                      ['起点', 0],
                      ['航线18', 18],
                      ['商店38', 38],
                      ['入口50', 50],
                      ['终点56', 56],
                    ] as [string, number][]
                  ).map(([lbl, pVal]) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => {
                        setGmTpPos(pVal);
                        onGmTeleportPlane(Math.min(gmTpPid, Math.max(0, snap.players.length - 1)), gmTpIdx, pVal);
                      }}
                      className="rounded-md bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-bold text-slate-300 transition hover:bg-cyan-500/25 hover:text-cyan-200 cursor-pointer"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-2 border-t border-white/10 pt-2">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
                  <span className="text-[10px] font-bold text-amber-200">🏮 奇遇事件 GM 指令</span>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => onGmSpawnLanternAhead('good', 1)}
                      className="rounded border border-amber-400/50 bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 hover:bg-amber-500/40 cursor-pointer"
                      title="在当前玩家在场小熊前方1格放一盏金色好事件灯笼"
                    >
                      前方+1金灯
                    </button>
                    <button
                      type="button"
                      onClick={() => onGmSpawnLanternAhead('random', 1)}
                      className="rounded border border-purple-400/50 bg-purple-500/25 px-1.5 py-0.5 text-[10px] font-bold text-purple-100 hover:bg-purple-500/40 cursor-pointer"
                      title="在当前玩家在场小熊前方1格放一盏星紫纯随机灯笼"
                    >
                      前方+1紫灯
                    </button>
                    <button
                      type="button"
                      onClick={onGmRespawnLanterns}
                      className="rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                    >
                      重刷4灯
                    </button>
                    <button
                      type="button"
                      onClick={onGmTriggerFireworksGame}
                      className="rounded border border-rose-400/50 bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-100 hover:bg-rose-500/40 cursor-pointer"
                      title="立刻触发全员合力投4骰点燃满城烟火小游戏"
                    >
                      🎆烟火投骰
                    </button>
                    <button
                      type="button"
                      onClick={onGmClearRandomEvent}
                      className="rounded border border-slate-400/35 bg-slate-500/20 px-1.5 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-slate-500/35 cursor-pointer"
                    >
                      清事件
                    </button>
                  </div>
                </div>
                <div className="mb-1 flex flex-wrap gap-1">
                  {([
                    ['koiTailwind', '🎏锦鲤衔风'],
                    ['wishDirect', '🏮花灯许愿'],
                    ['headwind', '🍃穿堂风'],
                    ['flightRest', '☁️仙鹤歇翅'],
                    ['cityFireworks', '🎆满城烟火'],
                  ] as [RandomEventId, string][]).map(([evId, evLabel]) => (
                    <button
                      key={evId}
                      type="button"
                      onClick={() => onGmTriggerRandomEvent(evId)}
                      className="rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-100 hover:bg-amber-500/30 cursor-pointer"
                    >
                      {evLabel}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  {([
                    ['swapPos', '✨星光换位'],
                    ['windBoost', '🌪️清风踏云'],
                    ['luckyExtra', '🎲吉星连掷'],
                    ['gardenBox', '🎁百宝箱'],
                    ['beeDetour', '🐝小黄蜂'],
                    ['honeyNap', '🍯蜂蜜罐'],
                  ] as [RandomEventId, string][]).map(([evId, evLabel]) => (
                    <button
                      key={evId}
                      type="button"
                      onClick={() => onGmTriggerRandomEvent(evId)}
                      className="rounded border border-purple-400/40 bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-100 hover:bg-purple-500/30 cursor-pointer"
                    >
                      {evLabel}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {emoteOpen && (
            <div className="anim-card-pop mb-0.5 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2 shadow-xl backdrop-blur-md">
              {QUICK_EMOTES.map((em) => (
                <button
                  key={em.text}
                  type="button"
                  onClick={() => handleSendEmote(em.icon, em.text)}
                  className="flex items-center gap-1 rounded-xl bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                >
                  <span>{em.icon}</span>
                  <span>{em.text}</span>
                </button>
              ))}
            </div>
          )}



          <div
            className="flex items-center gap-2.5 md:gap-3 rounded-[20px] bg-white/95 px-3.5 py-2.5 transition-shadow"
            style={{
              border: `2.5px solid ${humanTurn ? cur.uiColor : 'rgba(255,255,255,0.95)'}`,
              boxShadow:
                humanTurn &&
                (snap.phase === 'awaitRoll' || snap.phase === 'awaitMove')
                  ? `0 12px 32px rgba(30,40,55,0.24), 0 0 0 4px ${cur.uiColor}40`
                  : '0 10px 28px rgba(30,40,55,0.20)',
            }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={rollDisabled}
                onClick={() => {
                  setEmoteOpen(false);
                  onActionPod();
                }}
                title={snap.lanternExtraRoll ? '吉星连掷！免费再掷一次' : '点击掷骰子'}
                key={`die-${snap.hudDiePopKey}`}
                className={`relative grid h-12 w-12 md:h-[52px] md:w-[52px] shrink-0 grid-cols-3 grid-rows-3 gap-1 rounded-[13px] border-2 bg-gradient-to-b from-[#fffdf9] to-[#f3ebdc] p-1.5 transition-transform hover:scale-105 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100 ${
                  snap.lanternExtraRoll
                    ? 'border-amber-400 ring-2 ring-amber-300/80 shadow-[0_0_18px_rgba(245,158,11,0.55),inset_0_-3px_0_#dfd2bc]'
                    : 'border-[#d5c7b0] shadow-[inset_0_-3px_0_#dfd2bc,0_3px_8px_rgba(0,0,0,0.12)]'
                } ${
                  snap.hudDieRolling
                    ? 'anim-die-spin'
                    : snap.hudDiePopKey > 0
                      ? 'anim-die-pop'
                      : ''
                }`}
              >
                {Array.from({ length: 9 }, (_, i) => (
                  <span
                    key={i}
                    className={`h-full w-full rounded-full transition-all duration-100 ${
                      activePips.includes(i)
                        ? `opacity-100 scale-100 ${redFace ? 'bg-[#dc3c32]' : 'bg-[#2e2824]'}`
                        : 'opacity-0 scale-50'
                    }`}
                  />
                ))}
                {snap.lanternExtraRoll && (
                  <span className="pointer-events-none absolute -top-2 -right-2 rounded-full border border-amber-200 bg-gradient-to-r from-amber-500 to-orange-500 px-1.5 py-0.5 text-[9px] font-black text-white shadow">
                    吉星
                  </span>
                )}
              </button>

              {secondDieFace !== null && (
                <div
                  key={`die2-${snap.hudDiePopKey}`}
                  className={`grid h-10 w-10 md:h-[46px] md:w-[46px] shrink-0 grid-cols-3 grid-rows-3 gap-0.5 rounded-[11px] border-2 border-[#d5c7b0] bg-gradient-to-b from-[#fffdf9] to-[#f3ebdc] p-1.5 shadow-[inset_0_-2px_0_#dfd2bc,0_2px_6px_rgba(0,0,0,0.12)] ${
                    snap.hudDiePopKey > 0 ? 'anim-die-pop' : ''
                  }`}
                >
                  {Array.from({ length: 9 }, (_, i) => (
                    <span
                      key={i}
                      className={`h-full w-full rounded-full transition-all duration-100 ${
                        secondPips.includes(i)
                          ? `opacity-100 scale-100 ${secondRedFace ? 'bg-[#dc3c32]' : 'bg-[#2e2824]'}`
                          : 'opacity-0 scale-50'
                      }`}
                    />
                  ))}
                </div>
              )}

              <div
                onClick={handleSecretTap}
                className="min-w-[56px] text-xs leading-snug text-slate-600 tabular-nums select-none cursor-default"
              >
                <b className="flex items-center gap-1 text-[15px] text-slate-900">
                  <span>
                    {snap.hudDieRolling
                      ? snap.twinDice && rollingSecondFace !== null
                        ? `${snap.hudDieFace}+${rollingSecondFace}=${snap.hudDieFace + rollingSecondFace}`
                        : `点数 ${snap.hudDieFace}`
                      : snap.twinDice && snap.die !== null
                        ? `${snap.twinDice[0]}+${snap.twinDice[1]}=${snap.die}`
                        : snap.die !== null
                          ? `点数 ${snap.die}`
                          : '点数 -'}
                  </span>
                  {activeGlobals.some((e) => e.id === 'koiTailwind') && (
                    <span
                      title="锦鲤衔风：外圈移动额外 +2 步"
                      className="shrink-0 rounded-md border border-amber-300 bg-amber-100 px-1 py-0.5 text-[10px] font-extrabold text-amber-800 whitespace-nowrap"
                    >
                      +2步
                    </span>
                  )}
                  {activeGlobals.some((e) => e.id === 'cityFireworks') && (
                    <span
                      title="满城烟火起：外圈移动额外 +2 步"
                      className="shrink-0 rounded-md border border-rose-300 bg-rose-100 px-1 py-0.5 text-[10px] font-extrabold text-rose-700 whitespace-nowrap"
                    >
                      +2步
                    </span>
                  )}
                  {activeGlobals.some((e) => e.id === 'headwind') && (
                    <span
                      title="穿堂风：外圈步数 -1"
                      className="shrink-0 rounded-md border border-sky-300 bg-sky-100 px-1 py-0.5 text-[10px] font-extrabold text-sky-700 whitespace-nowrap"
                    >
                      -1步
                    </span>
                  )}
                  {cur.personalBuffs?.some((b) => b.id === 'honeyNap') && (
                    <span
                      title="蜂蜜醉昏昏：下回合跳过投骰子"
                      className="shrink-0 rounded-md border border-amber-300 bg-amber-50 px-1 py-0.5 text-[10px] font-extrabold text-amber-700 whitespace-nowrap"
                    >
                      下轮跳过
                    </span>
                  )}
                  {snap.gmDie !== null && (
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  )}
                </b>
                连6 ×{snap.sixChain}
              </div>
            </div>

            <button
              type="button"
              disabled={rollDisabled}
              onClick={onActionPod}
              className={`min-w-[132px] md:min-w-[160px] whitespace-nowrap rounded-[14px] px-4 md:px-6 py-2.5 md:py-3 text-sm md:text-[15px] font-extrabold text-white tabular-nums transition-transform active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 disabled:grayscale cursor-pointer ${
                rollVariant === 'pick'
                  ? 'bg-gradient-to-b from-amber-500 to-amber-600 shadow-[0_4px_0_#b45309]'
                  : rollVariant === 'green'
                    ? 'bg-gradient-to-b from-[#42b878] to-[#2c9a60] shadow-[0_4px_0_#1f7a49]'
                    : 'bg-slate-500 shadow-[0_3px_0_#475569]'
              }`}
            >
              {rollLabel}
            </button>

            <button
              type="button"
              onClick={() => setEmoteOpen((v) => !v)}
              title="发送快捷表情"
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] border text-lg transition-colors cursor-pointer ${
                emoteOpen
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              💬
            </button>
            <button
              type="button"
              onClick={() => {
                setEmoteOpen(false);
                setBottomDockExpanded(false);
              }}
              title="向下收起操作栏"
              aria-label="向下收起操作栏"
              className="flex h-11 w-7 shrink-0 items-center justify-center rounded-[11px] border border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
            >
              ▾
            </button>
          </div>

          {/* 己方道具卡栏（未选中仅显示图标，选中后展示全名与功能） */}
          {deckPlayer && (heldItemEntries.length > 0 || (snap.armedRefuel && snap.turnUsedAtkDef)) && (
            <div className="max-w-[calc(100vw-20px)] overflow-x-auto rounded-2xl border border-white/90 bg-white/92 px-1.5 py-1 shadow-[0_6px_16px_rgba(30,40,55,0.14)] backdrop-blur-md">
              <div className="flex w-max items-center gap-1.5">
                {snap.armedRefuel && snap.turnUsedAtkDef && (
                  <span
                    title={
                      snap.lanternExtraRoll
                        ? '再来一口小饼干（已备好 · 吉星连掷后触发）'
                        : '再来一口小饼干（已备好 · 奖励连掷后触发）'
                    }
                    className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-xl border border-emerald-400 bg-emerald-50 px-2.5 py-1 text-emerald-900 whitespace-nowrap"
                  >
                    <ItemIcon item="refuel" size={16} />
                    <span className="flex flex-col items-start leading-tight">
                      <span className="text-[10.5px] font-black">再来一口小饼干</span>
                      <span className="text-[9px] font-semibold text-emerald-700">
                        额外多一次投骰（待连掷后触发）
                      </span>
                    </span>
                  </span>
                )}

                {heldItemEntries.map((itemKey) => {
                  const def = ITEM_DEFS[itemKey];
                  const count = deckPlayer.items[itemKey];
                  const isDefenseCard = itemKey === 'shield';
                  const blockedByCap = isDefenseCard ? snap.turnUsedDef : snap.turnUsedAtkDef;
                  const canUseNow = snap.phase === 'awaitRoll' && !blockedByCap;
                  const isPickingThis = snap.pendingItemTarget === itemKey;
                  const isArmedDiceThis =
                    !snap.turnUsedAtkDef &&
                    ((itemKey === 'sixDie' && snap.armedSixDie) ||
                      (itemKey === 'twinDice' && snap.armedTwinDice) ||
                      (itemKey === 'refuel' && snap.armedRefuel));
                  const isSelected = isPickingThis || isArmedDiceThis;
                  const statusNote = isArmedDiceThis
                    ? '已选中 · 再点取消'
                    : blockedByCap
                      ? isDefenseCard
                        ? '下回合再用'
                        : '本回合已用过攻击/投骰卡'
                      : def.shortEffect;
                  return (
                    <button
                      key={itemKey}
                      type="button"
                      disabled={!canUseNow}
                      onClick={() => onUseItem(itemKey)}
                      aria-label={`${def.name} ×${count}（${statusNote}）`}
                      title={`${def.name}（${statusNote}）：${def.desc}`}
                      className={`relative flex shrink-0 items-center transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                        isSelected
                          ? `min-h-8 gap-1.5 rounded-xl border px-2.5 py-1 whitespace-nowrap ${
                              isPickingThis
                                ? 'border-sky-500 bg-sky-50 text-sky-950 ring-1 ring-sky-300'
                                : 'border-amber-500 bg-amber-50 text-amber-950 ring-1 ring-amber-300'
                            }`
                          : `h-8 w-8 justify-center rounded-xl border ${
                              canUseNow
                                ? 'border-slate-200/90 bg-white hover:border-amber-400 hover:bg-amber-50/70 hover:scale-105 active:scale-95'
                                : 'border-slate-200 bg-slate-50'
                            }`
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <ItemIcon item={itemKey} size={18} />
                          <div className="flex flex-col items-start text-left leading-tight">
                            <div className="flex items-center gap-1 text-[10.5px] font-black whitespace-nowrap">
                              <span>{def.name}</span>
                              <span
                                className="rounded-full px-1 py-[0.5px] text-[8.5px] font-bold text-white tabular-nums"
                                style={{ backgroundColor: def.accentColor }}
                              >
                                ×{count}
                              </span>
                              <span
                                className={`text-[9.5px] font-black ${
                                  isPickingThis ? 'text-sky-600' : 'text-amber-600'
                                }`}
                              >
                                ✓
                              </span>
                            </div>
                            <div className="text-[9px] font-semibold opacity-85 whitespace-nowrap">
                              {def.shortEffect}
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <ItemIcon item={itemKey} size={19} />
                          <span
                            className="pointer-events-none absolute -bottom-0.5 -right-0.5 rounded-full px-1 text-[8px] font-black leading-[1.2] text-white tabular-nums shadow-xs"
                            style={{ backgroundColor: def.accentColor }}
                          >
                            {count}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}


          <div className="flex max-w-full items-center justify-center gap-1.5 md:gap-2">
            <div
              className="flex h-9 md:h-10 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-300/90 bg-white/95 px-2.5 md:px-3 text-[12px] md:text-[13px] font-extrabold text-slate-700 whitespace-nowrap tabular-nums"
              style={{ boxShadow: '0 6px 18px rgba(0,0,0,0.12)' }}
              title="当前大轮数"
            >
              第 {snap.roundNumber ?? 1} 轮
            </div>



            <div
              className="flex h-9 md:h-10 shrink-0 items-center gap-1.5 md:gap-2 rounded-2xl bg-white/95 px-2.5 md:px-3.5 text-[12px] md:text-[14px] font-bold text-slate-800 whitespace-nowrap transition-colors"
              style={{
                border: `2px solid ${cur.uiColor}`,
                boxShadow: humanTurn
                  ? `0 6px 18px rgba(0,0,0,0.16), 0 0 0 3px ${cur.uiColor}2e`
                  : '0 6px 20px rgba(0,0,0,0.14)',
              }}
            >
              <CharacterAvatar charKey={cur.charKey} size={24} />
              <span>{cur.name}</span>
              <span
                className="rounded-md px-1.5 py-0.5 text-[10px] md:text-[11px] font-extrabold text-white whitespace-nowrap"
                style={{ backgroundColor: cur.uiColor }}
              >
                {isOpponent ? `对手${curOppNum}` : `玩家${curHumanNum}`}
              </span>
            </div>

            <div
              aria-live="polite"
              className="flex h-9 md:h-10 min-w-0 items-center gap-1.5 md:gap-2 rounded-2xl bg-white/95 px-3 md:px-4 text-[12px] md:text-[14px] font-bold text-slate-800 transition-colors"
              style={{
                border: `2px solid ${cur.uiColor}`,
                boxShadow: '0 6px 20px rgba(0,0,0,0.14)',
              }}
            >
              <span className="truncate text-[12px] md:text-[14px] font-bold text-slate-700">
                {topPrompt}
              </span>
              {snap.pendingItemTarget !== null && (
                <button
                  type="button"
                  onClick={onCancelItemTarget}
                  className="pointer-events-auto ml-1 shrink-0 rounded-full bg-rose-500 px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-xs transition-colors hover:bg-rose-600 cursor-pointer"
                >
                  ✕ 取消选择
                </button>
              )}
            </div>
          </div>

            </>
          )}
        </div>

        {/* Top-Right Pill Bar: 天色时段 | 视角下拉 | 游戏规则 | 声音 | 设置齿轮 */}
        <div
          className="hud-right-corner pointer-events-auto absolute right-2.5 top-2.5 md:right-3.5 md:top-3.5 flex items-center gap-1 rounded-full border border-white/55 bg-white/52 p-1 shadow-[0_6px_18px_rgba(30,40,55,0.12)] backdrop-blur-md"
          style={{ paddingTop: 'env(safe-area-inset-top)', paddingRight: 'env(safe-area-inset-right)' }}
          role="group"
          aria-label="天色、视角、规则、声音与设置"
        >

          {/* 视角下拉按钮 */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setCamMenuOpen((v) => !v);
                setSettingsMenuOpen(false);
              }}
              title="切换视角（快捷键 V）"
              aria-expanded={camMenuOpen}
              className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] md:text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                camMenuOpen
                  ? 'bg-white/55 text-slate-900 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.65)]'
                  : 'text-slate-700 hover:bg-white/40'
              }`}
            >
              <span>
                {snap.camMode === 'follow' ? '跟随' : snap.camMode === 'top' ? '俯视' : '自由'}
              </span>
              <span className="text-[10px] text-slate-500">{camMenuOpen ? '▴' : '▾'}</span>
            </button>

            {camMenuOpen && (
              <div className="anim-card-pop absolute right-0 top-full mt-2 w-28 rounded-2xl border border-white/70 bg-white/75 p-1.5 shadow-[0_12px_30px_rgba(15,23,42,0.16)] backdrop-blur-md">
                {(
                  [
                    ['follow', '跟随视角'],
                    ['top', '俯视视角'],
                    ['free', '自由视角'],
                  ] as [CameraMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      onSetCamMode(mode);
                      setCamMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      snap.camMode === mode
                        ? 'bg-emerald-500/16 text-emerald-800 ring-1 ring-emerald-500/25'
                        : 'text-slate-700 hover:bg-white/60'
                    }`}
                  >
                    <span>{label}</span>
                    {snap.camMode === mode && (
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-emerald-600"
                        aria-hidden="true"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <span className="h-4 w-px bg-slate-700/15" aria-hidden="true" />

          {/* 游戏规则按钮 */}
          <button
            type="button"
            onClick={() => {
              setCamMenuOpen(false);
              setSettingsMenuOpen(false);
              setEmoteOpen(false);
              setRulesOpen(true);
            }}
            className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] md:text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
              rulesOpen
                ? 'bg-emerald-500/16 text-emerald-800'
                : 'text-slate-700 hover:bg-white/40'
            }`}
          >
            <span>规则</span>
          </button>

          <span className="h-4 w-px bg-slate-700/15" aria-hidden="true" />

          {/* 声音按钮（统一矢量线框图标） */}
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? '开启全局音效' : '关闭全局音效'}
            aria-label={muted ? '开启音效' : '静音'}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
              muted
                ? 'bg-rose-500/14 text-rose-600 hover:bg-rose-500/20'
                : 'text-slate-600 hover:bg-white/40 hover:text-slate-900'
            }`}
          >
            {muted ? (
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </svg>
            ) : (
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>

          <span className="h-4 w-px bg-slate-700/15" aria-hidden="true" />

          {/* 齿轮设置按钮（收纳返回设置与暂停） */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setSettingsMenuOpen((v) => !v);
                setCamMenuOpen(false);
              }}
              title="设置"
              aria-label="设置"
              aria-expanded={settingsMenuOpen}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-all cursor-pointer ${
                settingsMenuOpen
                  ? 'bg-white/55 text-emerald-700 rotate-45 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.65)]'
                  : 'text-slate-600 hover:bg-white/40 hover:text-slate-900'
              }`}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3.2" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>

            {settingsMenuOpen && (
              <div className="anim-card-pop absolute right-0 top-full mt-2 w-48 rounded-2xl border border-white/80 bg-white/95 p-1.5 shadow-[0_12px_30px_rgba(15,23,42,0.18)] backdrop-blur-md">
                <div className="px-2 py-1.5">
                  <div className="mb-1 text-[11px] font-bold text-slate-600">🎨 画质</div>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-0.5">
                    {(
                      [
                        ['high', '高'],
                        ['medium', '中'],
                        ['low', '低'],
                      ] as [GraphicsQuality, string][]
                    ).map(([q, label]) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => onChangeQuality(q)}
                        className={`rounded-md py-1 text-[11px] font-extrabold transition-colors cursor-pointer ${
                          quality === q
                            ? 'bg-[#2c9a60] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="my-1 h-px bg-slate-100" />
                <div className="px-2 py-1.5">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-600">
                    <span>⚡ 节奏倍速</span>
                    <span className="tabular-nums text-emerald-700">{snap.gameSpeed.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={1.5}
                    step={0.1}
                    value={Math.min(1.5, snap.gameSpeed)}
                    onChange={(e) => onSetGameSpeed(parseFloat(e.target.value))}
                    aria-label="游戏倍速"
                    className="mb-1.5 h-1.5 w-full cursor-pointer accent-emerald-600"
                  />
                  <div className="grid grid-cols-4 gap-1">
                    {[1.0, 1.2, 1.3, 1.5].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => onSetGameSpeed(sp)}
                        className={`rounded-md py-1 text-[10px] font-bold tabular-nums transition-colors cursor-pointer ${
                          Math.abs(snap.gameSpeed - sp) < 0.05
                            ? 'bg-[#2c9a60] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {sp.toFixed(1)}x
                      </button>
                    ))}
                  </div>
                </div>
                <div className="my-1 h-px bg-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    setSettingsMenuOpen(false);
                    onReturnSetup();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
                >
                  <span>🔄 返回设置</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSettingsMenuOpen(false);
                    onTogglePause();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
                >
                  <span>{snap.paused ? '▶️ 继续游戏' : '⏸️ 暂停游戏'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Rules Modal */}
        {rulesOpen && (
          <div
            className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/45 p-4"
            onClick={() => setRulesOpen(false)}
          >
            <div
              className="anim-card-pop w-full max-w-[540px] max-h-[84vh] overflow-y-auto rounded-[20px] bg-white p-6 text-slate-700 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">玩法规则说明</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    经典 7 格边环道 · 4 架棋子全部抵达中心终点即获胜
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRulesOpen(false)}
                  aria-label="关闭规则说明"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-sm text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="mt-4 space-y-5 text-[13px] leading-relaxed">
                <section>
                  <h4 className="mb-2 text-xs font-bold tracking-wide text-emerald-700">
                    01. 起飞与连掷规则
                  </h4>
                  <ul className="space-y-2 text-slate-600">
                    <li className="flex gap-2.5">
                      <span className="shrink-0 font-semibold text-slate-800">5 或 6 起飞</span>
                      <span>
                        掷出 <b className="text-slate-900">5</b> 或 <b className="text-slate-900">6</b>{' '}
                        点（或使用双倍珍珠奶茶掷出总和 <b className="text-slate-900">≥ 5</b>）时，可选择让停机坪棋子登上 <b className="text-slate-900">START 起点台</b>，或移动场上已有棋子。
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="shrink-0 font-semibold text-slate-800">仅 6 奖连掷</span>
                      <span>
                        只有自然掷出 <b className="text-slate-900">6</b> 点才可再掷一次（连续三个 6
                        后第三次只走子不再投；使用幸运草莓蛋糕或双倍珍珠奶茶不触发连投）；棋子抵达终点不额外奖励掷骰。
                      </span>
                    </li>
                  </ul>
                </section>

                <section className="border-t border-slate-100 pt-4">
                  <h4 className="mb-2 text-xs font-bold tracking-wide text-emerald-700">
                    02. 跳跃、航线与撞击
                  </h4>
                  <ul className="space-y-2 text-slate-600">
                    <li className="flex gap-2.5">
                      <span className="shrink-0 font-semibold text-slate-800">同色跳 +4</span>
                      <span>
                        外圈 52 格四色循环，落在己方同色格可顺延向前跳跃 <b className="text-slate-900">4 格</b>。
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="shrink-0 font-semibold text-slate-800">航线飞 +12</span>
                      <span>
                        落在带 <b className="text-slate-900">✈</b> 标记的己色斜角格，沿虚线直飞对岸{' '}
                        <b className="text-slate-900">12 格</b>，并击中航线穿过的对家终点通道第 4 格（终点前第 2 格）敌机（单熊送回基地，叠叠乐拆散分别退 6~9 格，有泡泡罩则抵挡；直飞后仍可顺风连跳）。
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="shrink-0 font-semibold text-slate-800">被踩与叠叠乐</span>
                      <span>
                        落点遇单只敌方小熊时直接将其送回基地；若敌方为<b className="text-slate-900">叠叠乐（≥2只同格）</b>，则伤害分摊并被拆散，分别后退 <b className="text-slate-900">6、7、8、9 格</b>（最多退至起点，不回基地）。若目标带有<b className="text-sky-700">软绵绵泡泡罩</b>，则消耗护盾抵挡 1 次踩踏并同格挤脸站立（大跳落点遇盾会先踩头破盾再越过头顶落位；每踩中 1 只敌熊，小熊体型还会长大 <b className="text-emerald-700">5%</b>，叠叠乐累加成长）；点数超出终点格会向后回弹。
                      </span>
                    </li>
                  </ul>
                </section>

                <section className="border-t border-slate-100 pt-4">
                  <h4 className="mb-2 text-xs font-bold tracking-wide text-emerald-700">
                    03. 道具、商店与悬赏任务
                  </h4>
                  <ul className="space-y-2 text-slate-600">
                    <li className="flex gap-2.5">
                      <span className="shrink-0 font-semibold text-slate-800">获取途径</span>
                      <span>
                        踩中棋盘上的 <b className="text-amber-700">🍰 草莓蛋糕商店格</b> 可在 15 秒内从 3
                        张不重复随机道具卡中挑选 1 张；完成左侧悬赏任务（<b>一二的馈赠</b>：1点与2点同时≥1次奖随机卡；<b>布布不烦恼</b>：累计被踩2次随机奖软绵绵泡泡罩或双倍珍珠奶茶）也可获得。
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="shrink-0 font-semibold text-slate-800">使用限制</span>
                      <span>
                        在回合内投骰前使用。单回合（含奖励连投）最多使用 <b className="text-slate-900">1 张进攻/加速道具 + 1 张软绵绵泡泡罩</b>（奶油派炸弹与幸运草莓蛋糕、双倍珍珠奶茶、再来一口小饼干共用每回合 1 次上限）。
                      </span>
                    </li>
                  </ul>
                  <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                          <th className="px-2.5 py-2 font-bold whitespace-nowrap">道具</th>
                          <th className="px-2.5 py-2 font-bold whitespace-nowrap">类型</th>
                          <th className="px-2.5 py-2 font-bold">效果与限制</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {ITEM_ORDER.map((itemKey) => {
                          const def = ITEM_DEFS[itemKey];
                          const isDefense = def.category === 'defense' || def.category === 'counter';
                          return (
                            <tr key={itemKey}>
                              <td className="px-2.5 py-2 font-bold text-slate-800 whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5"><ItemIcon item={itemKey} size={16} /><span>{def.name}</span></span>
                              </td>
                              <td className="px-2.5 py-2 whitespace-nowrap">
                                <span
                                  className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                    isDefense
                                      ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                                  }`}
                                >
                                  {isDefense ? '防御' : '攻击'}
                                </span>
                              </td>
                              <td className="px-2.5 py-2 text-slate-600 leading-snug">
                                {def.shortEffect}（{def.limitNote}）
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <ul className="hidden">
                  </ul>
                </section>

                <section className="border-t border-slate-100 pt-4">
                  <h4 className="mb-2 text-xs font-bold tracking-wide text-emerald-700">
                    04. 问号奇遇灯笼图鉴
                  </h4>
                  <ul className="space-y-1.5 text-slate-600">
                    <li className="flex gap-2.5">
                      <span className="shrink-0 font-semibold text-amber-700">出现与盲盒</span>
                      <span>
                        最早在第 8 轮或推进至阶段 1 时解锁刷出。<b className="text-amber-700">金色灯笼</b>必出好事（增益/祝福）；<b className="text-purple-700">紫色灯笼</b>为随机盲盒（增益、整蛊或全局事件均有机会出现）。
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="shrink-0 font-semibold text-slate-800">合力烟火赛</span>
                      <span>
                        战局胶着时，全员同时投掷中央 4 枚骰子（可用 🍰 草莓蛋糕稳出 6 点），总和 <b className="text-rose-700">≥ 18 点</b>即可点燃「满城烟火起」（外圈 +2 且终点免反弹）；未点燃则每过 3 轮再试一次。
                      </span>
                    </li>
                    <li className="flex gap-2.5">
                      <span className="shrink-0 font-semibold text-slate-800">生效范围</span>
                      <span>
                        <b className="text-slate-900">个人事件</b>仅对触发小熊生效；<b className="text-slate-900">全局事件</b>支持同时叠加生效（仅锦鲤、穿堂风、满城烟火互相排斥）。
                      </span>
                    </li>
                  </ul>
                  <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-slate-700 border-b border-slate-200">
                          <th className="px-2.5 py-2 font-bold whitespace-nowrap">奇遇</th>
                          <th className="px-2.5 py-2 font-bold whitespace-nowrap">性质</th>
                          <th className="px-2.5 py-2 font-bold">效果</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {RANDOM_EVENT_ORDER.map((evId) => {
                          const ev = RANDOM_EVENT_DEFS[evId];
                          const pillClass =
                            ev.scope === 'global'
                              ? ev.tendency === 'boost'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : ev.tendency === 'boost'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : ev.tendency === 'brake'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-purple-50 text-purple-700 border-purple-200';
                          return (
                            <tr key={evId}>
                              <td className="px-2.5 py-2 font-bold text-slate-800 whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5">
                                  <span>{ev.icon}</span>
                                  <span>{ev.name}</span>
                                </span>
                              </td>
                              <td className="px-2.5 py-2 whitespace-nowrap">
                                <span
                                  className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${pillClass}`}
                                >
                                  {ev.badgeText}
                                </span>
                              </td>
                              <td className="px-2.5 py-2 text-slate-600 leading-snug">
                                {ev.shortDesc}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="border-t border-slate-100 pt-4">
                  <h4 className="mb-2.5 text-xs font-bold tracking-wide text-emerald-700">
                    05. 快捷操控与视角
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs text-slate-600">
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <span>掷骰 / 单子直走</span>
                      <kbd className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        空格 / 回车
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <span>快速选棋子</span>
                      <kbd className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        数字键 1~4
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <span>切换 / 回正视角</span>
                      <kbd className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        V / R
                      </kbd>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <span>暂停或继续</span>
                      <kbd className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        P
                      </kbd>
                    </div>
                  </div>
                </section>
              </div>

              <div className="mt-5 flex justify-end border-t border-slate-100 pt-3.5">
                <button
                  type="button"
                  onClick={() => setRulesOpen(false)}
                  className="rounded-xl bg-[#2c9a60] px-6 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#258552] cursor-pointer"
                >
                  我知道了
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 15 秒道具商店三选一弹窗（卡通半透明精简版） */}
        {snap.phase === 'shopChoice' && snap.shopOffer && !showSetup && (
          <div role="dialog" aria-modal="true" aria-label="古城道具商店" className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-[2px]">
            <div
              className="anim-card-pop w-full max-w-[560px] rounded-[32px] border-[3px] border-white/80 bg-[#fff9f2]/72 p-4 md:p-5 backdrop-blur-md"
              style={{
                boxShadow: `0 20px 50px rgba(25,18,12,0.22), 0 0 0 4px ${shopPlayer.uiColor}55`,
              }}
            >
              <div className="flex items-center justify-between gap-3 px-1 pb-3">
                <div className="flex items-center gap-2.5">
                  <CharacterAvatar charKey={shopPlayer.charKey} size={36} />
                  <h3 className="text-base md:text-lg font-extrabold text-slate-800 drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]">
                    🏪 一二布布的小卖部 · 选 1 个
                  </h3>
                </div>
                <div aria-live="polite" className="shrink-0 rounded-full bg-amber-400/90 px-3.5 py-1 text-sm font-extrabold text-white tabular-nums shadow-sm">
                  ⏱️ {snap.shopSecondsLeft ?? 15}s
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 md:gap-3.5">
                {snap.shopOffer.map((itemKey) => {
                  const def = ITEM_DEFS[itemKey];
                  return (
                    <button
                      key={itemKey}
                      type="button"
                      onClick={() => onPickShopItem(itemKey)}
                      className="group relative flex flex-col items-center rounded-[24px] border-2 border-white/85 bg-white/65 px-2.5 py-4 text-center backdrop-blur-sm transition-all duration-200 hover:-translate-y-1.5 hover:scale-[1.03] hover:bg-white/92 hover:shadow-xl active:scale-95 cursor-pointer"
                    >
                      <div
                        className="mt-2 flex h-16 w-16 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110"
                        style={{ backgroundColor: `${def.accentColor}1c` }}
                      >
                        <ItemIcon item={itemKey} size={44} />
                      </div>

                      <h4 className="mt-2.5 text-sm md:text-base font-extrabold text-slate-800">
                        {def.name}
                      </h4>
                      <p className="mt-0.5 text-[11px] font-semibold text-slate-500 leading-tight">
                        {def.shortEffect}
                      </p>

                      <div
                        className="mt-3 rounded-full px-4 py-1 text-xs font-extrabold text-white shadow-sm transition-transform group-hover:scale-105"
                        style={{ backgroundColor: def.accentColor }}
                      >
                        选它！
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 15 秒放置「一二宝的蜂蜜罐」非阻塞引导横幅（pointer-events-none 不遮挡棋盘点击） */}
        {snap.phase === 'honeyPotPlace' && !showSetup && (
          <div
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 top-14 md:top-16 z-30 flex justify-center px-3"
            style={{ paddingTop: 'env(safe-area-inset-top)' }}
          >
            <div className="anim-card-pop flex max-w-[calc(100vw-24px)] items-center gap-2.5 rounded-2xl border-2 border-amber-300/95 bg-[#fff9ef]/94 px-4 py-2 text-slate-800 shadow-[0_12px_28px_rgba(180,83,9,0.22)] backdrop-blur-md">
              <span className="text-xl leading-none">🍯</span>
              <div className="min-w-0 leading-tight">
                <div className="text-xs md:text-sm font-black text-amber-900">
                  请点击棋盘任意格子放置蜂蜜罐
                </div>
                <div className="text-[10.5px] md:text-[11px] font-semibold text-amber-700/90">
                  持续 10 轮，踩中者下回合跳过投骰子（超时自动随机放置）
                </div>
              </div>
              <span className="shrink-0 rounded-xl bg-amber-500 px-2.5 py-1 text-xs md:text-sm font-black text-white tabular-nums shadow-xs">
                ⏱️ {snap.honeyPotSecondsLeft ?? 15}s
              </span>
            </div>
          </div>
        )}

        {/* 全员合力投骰点燃「满城烟火起」交互面板（顶部横幅 + 底部操控，不遮挡棋盘中央 4 枚 3D 骰子） */}
        {snap.phase === 'fireworksGame' && snap.fireworksGame && !showSetup && (() => {
          const fw = snap.fireworksGame!;
          const rollableHumans = fw.seats.filter((s) => s.isHuman && s.value === null && !s.rolling);
          const activeHuman = rollableHumans[0] ?? null;
          return (
            <>
              <div
                aria-live="polite"
                className="pointer-events-none fixed inset-x-0 top-14 md:top-16 z-30 flex justify-center px-3"
                style={{ paddingTop: 'env(safe-area-inset-top)' }}
              >
                <div
                  className="anim-card-pop pointer-events-auto flex w-full max-w-[480px] flex-col gap-2 rounded-2xl border-2 px-3.5 py-2.5 text-white shadow-[0_16px_40px_rgba(15,23,42,0.45)] backdrop-blur-md"
                  style={{
                    background:
                      fw.status === 'success'
                        ? 'linear-gradient(135deg, rgba(127,29,29,0.95), rgba(180,83,9,0.94))'
                        : 'linear-gradient(135deg, rgba(24,28,48,0.94), rgba(55,24,42,0.94))',
                    borderColor:
                      fw.status === 'success'
                        ? 'rgba(253,224,71,0.95)'
                        : fw.status === 'fail'
                          ? 'rgba(251,146,60,0.9)'
                          : 'rgba(251,113,133,0.85)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-lg leading-none">🎆</span>
                      <div className="min-w-0 leading-tight">
                        <div className="truncate text-xs md:text-sm font-black text-amber-100">
                          全员合力点燃「满城烟火起」
                        </div>
                        <div className="text-[10px] font-medium text-rose-100/85">
                          点击中央对应颜色骰子或下方按钮投掷，总和 ≥ {fw.targetSum} 点立刻触发
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="rounded-xl bg-white/15 px-2.5 py-1 text-xs font-black tabular-nums text-amber-200">
                        {fw.totalSum} / {fw.targetSum}
                      </span>
                      {fw.secondsLeft !== null && fw.status === 'rolling' && (
                        <span className="rounded-xl bg-rose-500 px-2 py-1 text-xs font-black tabular-nums text-white shadow-xs">
                          ⏱️ {fw.secondsLeft}s
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {fw.seats.map((seat) => {
                      const canClickSeat =
                        fw.status === 'rolling' && seat.isHuman && seat.value === null && !seat.rolling;
                      return (
                        <button
                          key={seat.pid}
                          type="button"
                          disabled={!canClickSeat}
                          onClick={() => canClickSeat && onRollFireworksDice(seat.pid, false)}
                          className={`flex items-center justify-between gap-1.5 rounded-xl border px-2 py-1 text-left transition ${
                            canClickSeat
                              ? 'border-amber-300/80 bg-white/15 hover:bg-white/25 cursor-pointer ring-1 ring-amber-300/40'
                              : 'border-white/12 bg-white/8 cursor-default'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-1.5">
                            <CharacterAvatar charKey={seat.charKey} size={20} />
                            <span className="truncate text-[10.5px] font-bold text-white/95">
                              {seat.name}
                            </span>
                          </div>
                          <span
                            className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-black tabular-nums"
                            style={{
                              backgroundColor:
                                seat.value !== null ? `${seat.uiColor}40` : 'rgba(255,255,255,0.1)',
                              color: seat.value !== null ? '#fef08a' : '#cbd5e1',
                            }}
                          >
                            {seat.rolling
                              ? '🎲…'
                              : seat.value !== null
                                ? `${seat.usedCake ? '🍰' : ''}${seat.value}`
                                : seat.isHuman
                                  ? '待投'
                                  : '准备'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {fw.status === 'rolling' && activeHuman && (
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onRollFireworksDice(activeHuman.pid, false)}
                        className="rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 px-3.5 py-1.5 text-xs font-black text-white shadow-md transition hover:brightness-110 active:scale-95 cursor-pointer"
                      >
                        🎲 {rollableHumans.length > 1 ? `${activeHuman.name} ` : ''}投掷中央骰子
                      </button>
                      {activeHuman.cakeCount > 0 && (
                        <button
                          type="button"
                          onClick={() => onRollFireworksDice(activeHuman.pid, true)}
                          className="rounded-xl border border-pink-200/70 bg-gradient-to-r from-pink-500 to-rose-500 px-3 py-1.5 text-xs font-black text-white shadow-md transition hover:brightness-110 active:scale-95 cursor-pointer"
                        >
                          🍰 草莓蛋糕稳出 6（×{activeHuman.cakeCount}）
                        </button>
                      )}
                    </div>
                  )}

                  {fw.status === 'success' && (
                    <div className="rounded-xl bg-amber-400/25 px-3 py-1 text-center text-xs font-black text-amber-100">
                      ✨ 点数达成！满城烟火璀璨绽放（外圈 +2 格 & 终点免反弹）！
                    </div>
                  )}
                  {fw.status === 'fail' && (
                    <div className="rounded-xl bg-orange-500/25 px-3 py-1 text-center text-xs font-black text-orange-100">
                      💨 总和 {fw.totalSum} 点未达 {fw.targetSum} 点，3 轮后再合力冲击烟火！
                    </div>
                  )}
                </div>
              </div>
            </>
          );
        })()}

        {/* 全局奇遇 BUFF（支持多条同时生效）：新触发播放 10 秒后收起为顶部图标，点击任意图标弹出详情气泡 */}
        {activeGlobals.length > 0 && (() => {
          const expandedEv = expandedGlobalEventId
            ? activeGlobals.find((e) => e.id === expandedGlobalEventId) ?? null
            : null;
          const iconEvents = expandedEv
            ? activeGlobals.filter((e) => e.id !== expandedEv.id)
            : activeGlobals;
          const bubbleEv = openGlobalBubbleId
            ? activeGlobals.find((e) => e.id === openGlobalBubbleId) ?? null
            : null;
          return (
            <div
              className={`pointer-events-none fixed inset-x-0 z-30 flex justify-center px-3 ${
                expandedEv ? 'top-12 sm:top-2.5 md:top-3' : 'top-2.5 md:top-3'
              }`}
              style={{ paddingTop: 'env(safe-area-inset-top)' }}
            >
              <div ref={globalEventDockRef} className="pointer-events-auto relative flex flex-col items-center gap-1.5">
                {iconEvents.length > 0 && (
                  <div className="flex items-center justify-center gap-2">
                    {iconEvents.map((ev) => {
                      const isOpen = openGlobalBubbleId === ev.id;
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setOpenGlobalBubbleId((curId) => (curId === ev.id ? null : ev.id))}
                          title={`${ev.name}（点击查看详情）`}
                          aria-label={`查看当前奇遇 ${ev.name}`}
                          className={`relative flex h-9 w-9 md:h-10 md:w-10 items-center justify-center rounded-full text-base md:text-lg text-white shadow-lg backdrop-blur-md transition-transform hover:scale-105 active:scale-95 cursor-pointer ${
                            isOpen ? 'scale-105 ring-2 ring-amber-200/90' : ''
                          }`}
                          style={{
                            background: 'rgba(18, 22, 34, 0.86)',
                            border: `1.5px solid ${ev.accentColor}dd`,
                            boxShadow: `0 6px 18px rgba(0,0,0,0.28), 0 0 12px ${ev.accentColor}45`,
                          }}
                        >
                          <span className="leading-none">{ev.icon}</span>
                          <span
                            className="absolute -bottom-1 -right-1 rounded-full px-1 py-[1px] text-[8.5px] font-black leading-none text-slate-950 shadow-xs tabular-nums"
                            style={{ backgroundColor: ev.isFallback ? '#fde68a' : '#f8fafc' }}
                          >
                            {ev.isFallback ? '⚡' : `${ev.remainingRounds}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {expandedEv && (
                  <button
                    type="button"
                    onClick={() => setExpandedGlobalEventId(null)}
                    title="点击收起为图标"
                    className="anim-card-pop flex w-fit max-w-[min(248px,calc(100vw-24px))] sm:max-w-[292px] flex-col items-start gap-1 rounded-2xl px-3 py-1.5 text-left text-white shadow-xl backdrop-blur-md transition-transform hover:scale-[1.01] active:scale-95 cursor-pointer"
                    style={{
                      background: 'rgba(18, 22, 34, 0.88)',
                      border: `1.5px solid ${expandedEv.accentColor}cc`,
                      boxShadow: `0 8px 24px rgba(0,0,0,0.28), 0 0 16px ${expandedEv.accentColor}38`,
                    }}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="shrink-0 text-sm sm:text-base leading-none">{expandedEv.icon}</span>
                        <span
                          className="shrink-0 text-[10px] font-bold tracking-wide"
                          style={{ color: expandedEv.accentColor }}
                        >
                          {expandedEv.isFallback ? '盛景奇遇' : '全局奇遇'}
                        </span>
                        <span aria-hidden="true" className="text-white/30">·</span>
                        <span className="truncate text-[11.5px] sm:text-xs font-black text-white">
                          {expandedEv.name}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-md bg-white/14 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-amber-200">
                        {expandedEv.isFallback ? '加速中' : `剩 ${expandedEv.remainingRounds} 轮`}
                      </span>
                    </div>
                    <div className="w-full whitespace-normal break-words text-[10.5px] sm:text-[11px] font-medium leading-snug text-slate-200/95">
                      {expandedEv.shortDesc}
                    </div>
                  </button>
                )}

                {bubbleEv && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="anim-card-pop absolute left-1/2 top-full mt-2 z-40 w-[236px] sm:w-[264px] max-w-[calc(100vw-24px)] -translate-x-1/2 rounded-2xl bg-slate-900/94 p-3 text-left text-white shadow-[0_14px_30px_rgba(15,23,42,0.4)] backdrop-blur-md"
                    style={{ border: `1.5px solid ${bubbleEv.accentColor}cc` }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 left-1/2 -translate-x-1/2 h-3 w-3 rotate-45 bg-slate-900/94"
                      style={{
                        borderLeft: `1.5px solid ${bubbleEv.accentColor}cc`,
                        borderTop: `1.5px solid ${bubbleEv.accentColor}cc`,
                      }}
                    />
                    <div className="relative space-y-1.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="text-base leading-none">{bubbleEv.icon}</span>
                          <span className="truncate text-xs font-black text-white">{bubbleEv.name}</span>
                        </div>
                        <span className="shrink-0 rounded-md bg-white/14 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-amber-200">
                          {bubbleEv.isFallback ? '加速中' : `全员剩 ${bubbleEv.remainingRounds} 轮`}
                        </span>
                      </div>
                      <div className="whitespace-normal break-words text-[11px] leading-snug text-slate-200">
                        {bubbleEv.shortDesc}
                      </div>
                      <div className="text-[9.5px] font-semibold" style={{ color: bubbleEv.accentColor }}>
                        {bubbleEv.isFallback ? '盛景奇遇' : '全局奇遇'}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* 问号奇遇灯笼 · 主题化非阻塞流光过场横幅（4套包装皮肤，绝不拦截点击） */}
        {snap.randomEventBanner && (() => {
          const b = snap.randomEventBanner;
          const themeMap: Record<
            RandomEventTheme,
            {
              bg: string;
              border: string;
              shadow: string;
              shimmer: string;
              line: string;
              orbBg: string;
              svgFill: string;
              svgStroke: string;
              qStroke: string;
              metaColor: string;
              textShadow: string;
              label: string;
            }
          > = {
            auspicious: {
              bg: 'linear-gradient(135deg, rgba(56, 29, 10, 0.94) 0%, rgba(96, 51, 14, 0.95) 52%, rgba(44, 22, 8, 0.94) 100%)',
              border: '1.5px solid rgba(255, 214, 102, 0.92)',
              shadow: '0 14px 36px rgba(0,0,0,0.36), 0 0 28px rgba(255, 196, 62, 0.42)',
              shimmer: 'linear-gradient(90deg, transparent, rgba(255, 240, 178, 0.44), transparent)',
              line: 'linear-gradient(90deg, transparent, #ffe28a, transparent)',
              orbBg: 'radial-gradient(circle, rgba(255, 214, 92, 0.36) 0%, rgba(255, 168, 38, 0.08) 72%)',
              svgFill: 'rgba(255, 212, 92, 0.5)',
              svgStroke: '#ffe285',
              qStroke: '#b86200',
              metaColor: '#ffe494',
              textShadow: '0 2px 10px rgba(255, 196, 62, 0.55)',
              label: '金色福运灯',
            },
            festival: {
              bg: 'linear-gradient(135deg, rgba(72, 16, 22, 0.95) 0%, rgba(118, 28, 34, 0.95) 52%, rgba(62, 18, 20, 0.95) 100%)',
              border: '1.5px solid rgba(255, 178, 128, 0.92)',
              shadow: '0 14px 36px rgba(0,0,0,0.4), 0 0 30px rgba(239, 68, 68, 0.48)',
              shimmer: 'linear-gradient(90deg, transparent, rgba(255, 220, 180, 0.45), transparent)',
              line: 'linear-gradient(90deg, transparent, #ffb4a2, #ffe08a, transparent)',
              orbBg: 'radial-gradient(circle, rgba(255, 130, 100, 0.38) 0%, rgba(235, 70, 70, 0.08) 72%)',
              svgFill: 'rgba(255, 118, 102, 0.52)',
              svgStroke: '#ffd3a8',
              qStroke: '#9c2020',
              metaColor: '#ffd2b8',
              textShadow: '0 2px 12px rgba(255, 115, 95, 0.6)',
              label: '盛景庆典灯',
            },
            weather: {
              bg: 'linear-gradient(135deg, rgba(19, 32, 58, 0.95) 0%, rgba(34, 58, 98, 0.95) 52%, rgba(20, 36, 62, 0.95) 100%)',
              border: '1.5px solid rgba(147, 197, 253, 0.88)',
              shadow: '0 14px 36px rgba(0,0,0,0.38), 0 0 26px rgba(96, 165, 250, 0.4)',
              shimmer: 'linear-gradient(90deg, transparent, rgba(191, 219, 254, 0.38), transparent)',
              line: 'linear-gradient(90deg, transparent, #93c5fd, #bae6fd, transparent)',
              orbBg: 'radial-gradient(circle, rgba(125, 185, 255, 0.34) 0%, rgba(96, 165, 250, 0.06) 72%)',
              svgFill: 'rgba(130, 182, 255, 0.46)',
              svgStroke: '#dbeafe',
              qStroke: '#1e3a8a',
              metaColor: '#bfdbfe',
              textShadow: '0 2px 10px rgba(96, 165, 250, 0.5)',
              label: '天象星灯',
            },
            mischief: {
              bg: 'linear-gradient(135deg, rgba(28, 19, 54, 0.95) 0%, rgba(56, 33, 98, 0.95) 50%, rgba(22, 42, 68, 0.95) 100%)',
              border: '1.5px solid rgba(190, 142, 255, 0.92)',
              shadow: '0 14px 36px rgba(0,0,0,0.38), 0 0 28px rgba(164, 112, 255, 0.46)',
              shimmer: 'linear-gradient(90deg, transparent, rgba(160, 232, 255, 0.38), transparent)',
              line: 'linear-gradient(90deg, transparent, #c79bff, #7ae6ff, transparent)',
              orbBg: 'radial-gradient(circle, rgba(186, 126, 255, 0.38) 0%, rgba(92, 216, 255, 0.08) 72%)',
              svgFill: 'rgba(176, 122, 255, 0.48)',
              svgStroke: '#b4f0ff',
              qStroke: '#4a2388',
              metaColor: '#dfc6ff',
              textShadow: '0 2px 10px rgba(164, 118, 255, 0.6)',
              label: '星紫奇遇灯',
            },
          };
          const st = themeMap[b.theme ?? (b.lanternKind === 'good' ? 'auspicious' : 'mischief')];
          return (
            <div
              key={b.key}
              className="pointer-events-none fixed inset-x-0 top-16 md:top-20 z-40 flex justify-center px-3"
            >
              <div
                className="relative overflow-hidden rounded-[20px] px-4 py-2.5 md:px-6 md:py-3.5 max-w-[92vw] md:max-w-[520px]"
                style={{
                  background: st.bg,
                  border: st.border,
                  boxShadow: st.shadow,
                  animation: `mysteryBannerEnter ${b.durationMs ?? 3300}ms cubic-bezier(0.22, 1, 0.36, 1) forwards`,
                }}
              >
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/3"
                  style={{
                    background: st.shimmer,
                    animation: `mysteryShimmerSweep ${Math.round((b.durationMs ?? 3300) * 0.65)}ms ease-out forwards`,
                  }}
                />
                <div
                  className="pointer-events-none absolute inset-x-6 top-1 h-[1.5px] opacity-65"
                  style={{ background: st.line }}
                />

                <div className="relative flex items-center gap-3 md:gap-4">
                  <div
                    className="relative flex h-12 w-12 md:h-14 md:w-14 shrink-0 items-center justify-center rounded-2xl"
                    style={{
                      background: st.orbBg,
                      animation: 'mysteryLanternSwing 1.4s ease-in-out infinite',
                    }}
                  >
                    <svg viewBox="0 0 48 56" className="h-11 w-10 md:h-12 md:w-11 drop-shadow">
                      <rect x="17" y="4" width="14" height="4" rx="2" fill="#5c3620" />
                      <ellipse
                        cx="24"
                        cy="26"
                        rx="16"
                        ry="18"
                        fill={st.svgFill}
                        stroke={st.svgStroke}
                        strokeWidth="2.2"
                      />
                      <rect x="17" y="43" width="14" height="4" rx="2" fill="#5c3620" />
                      <path d="M24 47 L21 54 L27 54 Z" fill="#e64942" />
                      <text
                        x="24"
                        y="32"
                        textAnchor="middle"
                        fontSize="20"
                        fontWeight="900"
                        fill="#fff9ec"
                        stroke={st.qStroke}
                        strokeWidth="1.2"
                      >
                        ?
                      </text>
                    </svg>
                    <span
                      className="absolute -right-0.5 -top-0.5 text-[11px]"
                      style={{ animation: 'mysterySparklePop 1.1s ease-in-out infinite' }}
                    >
                      ✦
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span style={{ color: st.metaColor }}>{b.labelOverride ?? st.label}</span>
                      <span aria-hidden="true" className="text-white/35">·</span>
                      <span style={{ color: st.metaColor }}>{b.badgeOverride ?? b.badgeText}</span>
                      <span aria-hidden="true" className="text-white/35">·</span>
                      <span className="inline-flex items-center gap-1 text-white/85">
                        <CharacterAvatar charKey={b.actorCharKey} size={15} />
                        {b.actorName} {b.actionLabel ?? '触发'}
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-1.5 text-[17px] md:text-[20px] font-black tracking-wide text-white"
                      style={{ textShadow: st.textShadow }}
                    >
                      <span>{b.icon}</span>
                      <span>{b.titleOverride ?? b.name}</span>
                    </div>
                    <div className="mt-0.5 text-[12px] md:text-[13px] font-semibold leading-snug text-amber-50/90">
                      {b.detailText}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </>
  );
};
