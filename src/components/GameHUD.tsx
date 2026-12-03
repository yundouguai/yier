import React, { useEffect, useRef, useState } from 'react';
import { beep } from '../game/audio';
import {
  CameraMode,
  GameHudSnapshot,
  GraphicsQuality,
  HUD_PIPS,
  ITEM_ORDER,
  ItemType,
  LanternKind,
  RandomEventId,
  TimeOfDay,
} from '../game/constants';
import { ActionDock } from './hud/ActionDock';
import { EventOverlays } from './hud/EventOverlays';
import { PlayerPanel } from './hud/PlayerPanel';
import { RulesModal } from './hud/RulesModal';
import { ShopPanel } from './hud/ShopPanel';
import { TopToastItem } from './hud/TalentSvg';
import { ToastQueue } from './hud/ToastQueue';
import { TopBarControls } from './hud/TopBarControls';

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
  onPickItemTarget: _onPickItemTarget,
  onCancelItemTarget,
  onPickShopItem,
  onSetCamMode,
  onResetView: _onResetView,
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

  // 回合切换时自动切到当前行动玩家；点击任意玩家卡片直接切过去看
  useEffect(() => {
    setInspectedPid(null);
  }, [snap.turn]);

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

      <ToastQueue
        snap={snap}
        showSetup={showSetup}
        giftOpenedKey={giftOpenedKey}
        giftDismissedKey={giftDismissedKey}
        giftCountdown={giftCountdown}
        onOpenGiftBox={(key) => setGiftOpenedKey(key)}
        topToasts={topToasts}
      />

      <div className="pointer-events-none fixed inset-0 z-10">
        <PlayerPanel
          players={snap.players}
          activeEmotes={activeEmotes}
          effectiveQuestPid={effectiveQuestPid}
          questPlayer={questPlayer}
          partyExpanded={partyExpanded}
          questExpanded={questExpanded}
          leftTab={leftTab}
          selectedQuestKey={selectedQuestKey}
          selectedItemKey={selectedItemKey}
          leftQuestDockRef={leftQuestDockRef}
          onSelectPlayer={(pid) => {
            setInspectedPid(pid);
            setQuestExpanded(true);
            setSelectedQuestKey(null);
            setSelectedItemKey(null);
          }}
          onSetPartyExpanded={setPartyExpanded}
          onClickLeftTab={(tab) => {
            setSelectedQuestKey(null);
            setSelectedItemKey(null);
            if (questExpanded && leftTab === tab) {
              setQuestExpanded(false);
            } else {
              setLeftTab(tab);
              setQuestExpanded(true);
            }
          }}
          onToggleSelectedQuestKey={(key) =>
            setSelectedQuestKey((curKey) => (curKey === key ? null : key))
          }
          onToggleSelectedItemKey={(key) =>
            setSelectedItemKey((curKey) => (curKey === key ? null : key))
          }
        />

        <ActionDock
          snap={snap}
          cur={cur}
          humanTurn={humanTurn}
          isOpponent={isOpponent}
          curHumanNum={curHumanNum}
          curOppNum={curOppNum}
          topPrompt={topPrompt}
          rollDisabled={rollDisabled}
          rollLabel={rollLabel}
          rollVariant={rollVariant}
          activePips={activePips}
          redFace={redFace}
          rollingSecondFace={rollingSecondFace}
          secondDieFace={secondDieFace}
          secondPips={secondPips}
          secondRedFace={secondRedFace}
          activeGlobals={activeGlobals}
          deckPlayer={deckPlayer}
          heldItemEntries={heldItemEntries}
          bottomDockExpanded={bottomDockExpanded}
          gmOpen={gmOpen}
          emoteOpen={emoteOpen}
          gmTpPid={gmTpPid}
          gmTpIdx={gmTpIdx}
          gmTpPos={gmTpPos}
          onSetBottomDockExpanded={setBottomDockExpanded}
          onCloseGm={() => setGmOpen(false)}
          onSetGmTpPid={setGmTpPid}
          onSetGmTpIdx={setGmTpIdx}
          onSetGmTpPos={setGmTpPos}
          onSetGmDie={onSetGmDie}
          onGmGrantItem={onGmGrantItem}
          onGmClearItems={onGmClearItems}
          onToggleGmAutoPlay={onToggleGmAutoPlay}
          onSetGmTimeOfDay={onSetGmTimeOfDay}
          onSetGameSpeed={onSetGameSpeed}
          onGmTeleportPlane={onGmTeleportPlane}
          onGmSpawnLanternAhead={onGmSpawnLanternAhead}
          onGmRespawnLanterns={onGmRespawnLanterns}
          onGmTriggerFireworksGame={onGmTriggerFireworksGame}
          onGmClearRandomEvent={onGmClearRandomEvent}
          onGmTriggerRandomEvent={onGmTriggerRandomEvent}
          onSendEmote={handleSendEmote}
          onToggleEmote={() => setEmoteOpen((v) => !v)}
          onCloseEmote={() => setEmoteOpen(false)}
          onSecretTap={handleSecretTap}
          onActionPod={onActionPod}
          onUseItem={onUseItem}
          onCancelItemTarget={onCancelItemTarget}
        />

        <TopBarControls
          camMode={snap.camMode}
          camMenuOpen={camMenuOpen}
          rulesOpen={rulesOpen}
          muted={muted}
          settingsMenuOpen={settingsMenuOpen}
          quality={quality}
          gameSpeed={snap.gameSpeed}
          paused={snap.paused}
          onToggleCamMenu={() => {
            setCamMenuOpen((v) => !v);
            setSettingsMenuOpen(false);
          }}
          onCloseCamMenu={() => setCamMenuOpen(false)}
          onSetCamMode={onSetCamMode}
          onOpenRules={() => {
            setCamMenuOpen(false);
            setSettingsMenuOpen(false);
            setEmoteOpen(false);
            setRulesOpen(true);
          }}
          onToggleMute={onToggleMute}
          onToggleSettingsMenu={() => {
            setSettingsMenuOpen((v) => !v);
            setCamMenuOpen(false);
          }}
          onCloseSettingsMenu={() => setSettingsMenuOpen(false)}
          onChangeQuality={onChangeQuality}
          onSetGameSpeed={onSetGameSpeed}
          onReturnSetup={onReturnSetup}
          onTogglePause={onTogglePause}
        />

        <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />

        <ShopPanel
          visible={snap.phase === 'shopChoice' && !showSetup}
          shopOffer={snap.shopOffer}
          shopPlayer={shopPlayer}
          shopSecondsLeft={snap.shopSecondsLeft}
          onPickShopItem={onPickShopItem}
        />

        <EventOverlays
          snap={snap}
          showSetup={showSetup}
          activeGlobals={activeGlobals}
          expandedGlobalEventId={expandedGlobalEventId}
          openGlobalBubbleId={openGlobalBubbleId}
          globalEventDockRef={globalEventDockRef}
          onSetExpandedGlobalEventId={setExpandedGlobalEventId}
          onToggleGlobalBubbleId={(id) =>
            setOpenGlobalBubbleId((curId) => (curId === id ? null : id))
          }
          onRollFireworksDice={onRollFireworksDice}
        />
      </div>
    </>
  );
};
