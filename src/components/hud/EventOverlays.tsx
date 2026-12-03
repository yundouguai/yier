import React from 'react';
import {
  ActiveGlobalEventSnapshot,
  GameHudSnapshot,
  RandomEventId,
  RandomEventTheme,
} from '../../game/constants';
import { CharacterAvatar } from '../CharacterAvatar';

interface EventOverlaysProps {
  snap: GameHudSnapshot;
  showSetup: boolean;
  activeGlobals: ActiveGlobalEventSnapshot[];
  expandedGlobalEventId: RandomEventId | null;
  openGlobalBubbleId: RandomEventId | null;
  globalEventDockRef: React.RefObject<HTMLDivElement | null>;
  onSetExpandedGlobalEventId: (id: RandomEventId | null) => void;
  onToggleGlobalBubbleId: (id: RandomEventId) => void;
  onRollFireworksDice: (pid: number, useCake?: boolean) => void;
}

const THEME_MAP: Record<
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

export const EventOverlays: React.FC<EventOverlaysProps> = ({
  snap,
  showSetup,
  activeGlobals,
  expandedGlobalEventId,
  openGlobalBubbleId,
  globalEventDockRef,
  onSetExpandedGlobalEventId,
  onToggleGlobalBubbleId,
  onRollFireworksDice,
}) => {
  return (
    <>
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
            <span className="font-display-num shrink-0 rounded-xl bg-amber-500 px-2.5 py-1 text-xs md:text-sm font-black text-white tabular-nums shadow-xs">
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
                      <div className="font-calligraphy truncate text-xs md:text-sm font-bold text-amber-100">
                        全员合力点燃「满城烟火起」
                      </div>
                      <div className="text-[10px] font-medium text-rose-100/85">
                        点击中央对应颜色骰子或下方按钮投掷，总和 ≥ <span className="font-display-num">{fw.targetSum}</span> 点立刻触发
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-display-num rounded-xl bg-white/15 px-2.5 py-1 text-xs font-black tabular-nums text-amber-200">
                      {fw.totalSum} / {fw.targetSum}
                    </span>
                    {fw.secondsLeft !== null && fw.status === 'rolling' && (
                      <span className="font-display-num rounded-xl bg-rose-500 px-2 py-1 text-xs font-black tabular-nums text-white shadow-xs">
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
                          className="font-display-num shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-black tabular-nums"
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
                        onClick={() => onToggleGlobalBubbleId(ev.id)}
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
                          className="font-display-num absolute -bottom-1 -right-1 rounded-full px-1 py-[1px] text-[8.5px] font-black leading-none text-slate-950 shadow-xs tabular-nums"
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
                  onClick={() => onSetExpandedGlobalEventId(null)}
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
                      <span className="font-calligraphy truncate text-[12px] sm:text-[13px] font-bold text-white">
                        {expandedEv.name}
                      </span>
                    </div>
                    <span className="font-display-num shrink-0 rounded-md bg-white/14 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-amber-200">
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
                        <span className="font-calligraphy truncate text-[13px] font-bold text-white">{bubbleEv.name}</span>
                      </div>
                      <span className="font-display-num shrink-0 rounded-md bg-white/14 px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-amber-200">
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
        const st = THEME_MAP[b.theme ?? (b.lanternKind === 'good' ? 'auspicious' : 'mischief')];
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
                      className="font-display-num"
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
                    <span className="font-calligraphy" style={{ color: st.metaColor }}>{b.labelOverride ?? st.label}</span>
                    <span aria-hidden="true" className="text-white/35">·</span>
                    <span style={{ color: st.metaColor }}>{b.badgeOverride ?? b.badgeText}</span>
                    <span aria-hidden="true" className="text-white/35">·</span>
                    <span className="inline-flex items-center gap-1 text-white/85">
                      <CharacterAvatar charKey={b.actorCharKey} size={15} />
                      {b.actorName} {b.actionLabel ?? '触发'}
                    </span>
                  </div>
                  <div
                    className="flex items-center gap-1.5 text-[18px] md:text-[21px] font-bold tracking-wide text-white"
                    style={{ textShadow: st.textShadow }}
                  >
                    <span>{b.icon}</span>
                    <span className="font-calligraphy">{b.titleOverride ?? b.name}</span>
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
    </>
  );
};
