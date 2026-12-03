import React from 'react';
import {
  ActiveGlobalEventSnapshot,
  GameHudSnapshot,
  ITEM_DEFS,
  ITEM_ORDER,
  ItemType,
  LanternKind,
  HudPlayerSnapshot,
  RandomEventId,
  TimeOfDay,
} from '../../game/constants';
import { CharacterAvatar } from '../CharacterAvatar';
import { ItemIcon } from '../ItemIcon';
import { EmoteBar } from './EmoteBar';
import { ItemTray } from './ItemTray';

interface ActionDockProps {
  snap: GameHudSnapshot;
  cur: HudPlayerSnapshot;
  humanTurn: boolean;
  isOpponent: boolean;
  curHumanNum: number;
  curOppNum: number;
  topPrompt: string;
  rollDisabled: boolean;
  rollLabel: string;
  rollVariant: 'green' | 'pick' | 'disabled';
  activePips: number[];
  redFace: boolean;
  rollingSecondFace: number | null;
  secondDieFace: number | null;
  secondPips: number[];
  secondRedFace: boolean;
  activeGlobals: ActiveGlobalEventSnapshot[];
  deckPlayer: HudPlayerSnapshot | null;
  heldItemEntries: ItemType[];
  bottomDockExpanded: boolean;
  gmOpen: boolean;
  emoteOpen: boolean;
  gmTpPid: number;
  gmTpIdx: number;
  gmTpPos: number;
  onSetBottomDockExpanded: (expanded: boolean) => void;
  onCloseGm: () => void;
  onSetGmTpPid: (pid: number) => void;
  onSetGmTpIdx: (idx: number) => void;
  onSetGmTpPos: (pos: number) => void;
  onSetGmDie: (val: number | null) => void;
  onGmGrantItem: (item: ItemType) => void;
  onGmClearItems: () => void;
  onToggleGmAutoPlay: () => void;
  onSetGmTimeOfDay: (tod: TimeOfDay) => void;
  onSetGameSpeed: (speed: number, gmMode?: boolean) => void;
  onGmTeleportPlane: (pid: number, idx: number, pos: number) => void;
  onGmSpawnLanternAhead: (kind: LanternKind, steps?: number) => void;
  onGmRespawnLanterns: () => void;
  onGmTriggerFireworksGame: () => void;
  onGmClearRandomEvent: () => void;
  onGmTriggerRandomEvent: (eventId: RandomEventId) => void;
  onSendEmote: (icon: string, text: string) => void;
  onToggleEmote: () => void;
  onCloseEmote: () => void;
  onSecretTap: () => void;
  onActionPod: () => void;
  onUseItem: (item: ItemType) => void;
  onCancelItemTarget: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  snap,
  cur,
  humanTurn,
  isOpponent,
  curHumanNum,
  curOppNum,
  topPrompt,
  rollDisabled,
  rollLabel,
  rollVariant,
  activePips,
  redFace,
  rollingSecondFace,
  secondDieFace,
  secondPips,
  secondRedFace,
  activeGlobals,
  deckPlayer,
  heldItemEntries,
  bottomDockExpanded,
  gmOpen,
  emoteOpen,
  gmTpPid,
  gmTpIdx,
  gmTpPos,
  onSetBottomDockExpanded,
  onCloseGm,
  onSetGmTpPid,
  onSetGmTpIdx,
  onSetGmTpPos,
  onSetGmDie,
  onGmGrantItem,
  onGmClearItems,
  onToggleGmAutoPlay,
  onSetGmTimeOfDay,
  onSetGameSpeed,
  onGmTeleportPlane,
  onGmSpawnLanternAhead,
  onGmRespawnLanterns,
  onGmTriggerFireworksGame,
  onGmClearRandomEvent,
  onGmTriggerRandomEvent,
  onSendEmote,
  onToggleEmote,
  onCloseEmote,
  onSecretTap,
  onActionPod,
  onUseItem,
  onCancelItemTarget,
}) => {
  return (
    <div
      className="hud-bottom-dock pointer-events-auto absolute bottom-2.5 md:bottom-4 left-1/2 -translate-x-1/2 flex max-w-[calc(100vw-20px)] flex-col items-center gap-1.5"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {!bottomDockExpanded ? (
        <button
          type="button"
          onClick={() => onSetBottomDockExpanded(true)}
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
                    className={`font-display-num h-7 w-7 rounded-lg text-xs font-extrabold transition cursor-pointer ${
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
                  onClick={onCloseGm}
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
                <span className="font-display-num w-10 shrink-0 text-right text-[11px] font-bold tabular-nums text-amber-300">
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
                    onChange={(e) => onSetGmTpPid(Number(e.target.value))}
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
                    onChange={(e) => onSetGmTpIdx(Number(e.target.value))}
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
                    onChange={(e) => onSetGmTpPos(Math.max(-1, Math.min(56, parseInt(e.target.value || '0', 10) || 0)))}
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
                        onSetGmTpPos(pVal);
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

          <EmoteBar open={emoteOpen} onSendEmote={onSendEmote} />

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
                  onCloseEmote();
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
                  <span className="font-display-num pointer-events-none absolute -top-2 -right-2 rounded-full border border-amber-200 bg-gradient-to-r from-amber-500 to-orange-500 px-1.5 py-0.5 text-[9px] font-black text-white shadow">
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
                onClick={onSecretTap}
                className="min-w-[56px] text-xs leading-snug text-slate-600 tabular-nums select-none cursor-default"
              >
                <b className="font-display-num flex items-center gap-1 text-[16px] text-slate-900">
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
                      className="font-display-num shrink-0 rounded-md border border-amber-300 bg-amber-100 px-1 py-0.5 text-[10px] font-extrabold text-amber-800 whitespace-nowrap"
                    >
                      +2步
                    </span>
                  )}
                  {activeGlobals.some((e) => e.id === 'cityFireworks') && (
                    <span
                      title="满城烟火起：外圈移动额外 +2 步"
                      className="font-display-num shrink-0 rounded-md border border-rose-300 bg-rose-100 px-1 py-0.5 text-[10px] font-extrabold text-rose-700 whitespace-nowrap"
                    >
                      +2步
                    </span>
                  )}
                  {activeGlobals.some((e) => e.id === 'headwind') && (
                    <span
                      title="穿堂风：外圈步数 -1"
                      className="font-display-num shrink-0 rounded-md border border-sky-300 bg-sky-100 px-1 py-0.5 text-[10px] font-extrabold text-sky-700 whitespace-nowrap"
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
                连6 <span className="font-display-num">×{snap.sixChain}</span>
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
              onClick={onToggleEmote}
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
                onCloseEmote();
                onSetBottomDockExpanded(false);
              }}
              title="向下收起操作栏"
              aria-label="向下收起操作栏"
              className="flex h-11 w-7 shrink-0 items-center justify-center rounded-[11px] border border-slate-200 bg-slate-50 text-xs font-bold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
            >
              ▾
            </button>
          </div>

          <ItemTray
            snap={snap}
            deckPlayer={deckPlayer}
            heldItemEntries={heldItemEntries}
            onUseItem={onUseItem}
          />

          <div className="flex max-w-full items-center justify-center gap-1.5 md:gap-2">
            <div
              className="flex h-9 md:h-10 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-300/90 bg-white/95 px-2.5 md:px-3 text-[12px] md:text-[13px] font-extrabold text-slate-700 whitespace-nowrap tabular-nums"
              style={{ boxShadow: '0 6px 18px rgba(0,0,0,0.12)' }}
              title="当前大轮数"
            >
              第 <span className="font-display-num mx-0.5 text-[14px] md:text-[15px]">{snap.roundNumber ?? 1}</span> 轮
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
  );
};
