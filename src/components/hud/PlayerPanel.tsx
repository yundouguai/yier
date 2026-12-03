import React from 'react';
import {
  CHAR_TALENTS,
  ITEM_DEFS,
  ItemType,
  HudPlayerSnapshot,
} from '../../game/constants';
import { CharacterAvatar } from '../CharacterAvatar';
import { ItemIcon } from '../ItemIcon';
import {
  ITEM_PRIORITY_ORDER,
  SKILL_HEX_CLIP,
  renderTalentSvg,
} from './TalentSvg';

interface PlayerPanelProps {
  players: HudPlayerSnapshot[];
  activeEmotes: Record<number, string>;
  effectiveQuestPid: number;
  questPlayer: HudPlayerSnapshot;
  partyExpanded: boolean;
  questExpanded: boolean;
  leftTab: 'quest' | 'items';
  selectedQuestKey: 'talent' | 'gift' | 'bubu' | null;
  selectedItemKey: ItemType | null;
  leftQuestDockRef: React.RefObject<HTMLDivElement | null>;
  onSelectPlayer: (pid: number) => void;
  onSetPartyExpanded: (expanded: boolean) => void;
  onClickLeftTab: (tab: 'quest' | 'items') => void;
  onToggleSelectedQuestKey: (key: 'talent' | 'gift' | 'bubu') => void;
  onToggleSelectedItemKey: (key: ItemType) => void;
}

export const PlayerPanel: React.FC<PlayerPanelProps> = ({
  players,
  activeEmotes,
  effectiveQuestPid,
  questPlayer,
  partyExpanded,
  questExpanded,
  leftTab,
  selectedQuestKey,
  selectedItemKey,
  leftQuestDockRef,
  onSelectPlayer,
  onSetPartyExpanded,
  onClickLeftTab,
  onToggleSelectedQuestKey,
  onToggleSelectedItemKey,
}) => {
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
    <div
      className="hud-left-corner absolute left-2.5 top-2.5 md:left-3.5 md:top-3.5 flex flex-col items-start gap-1.5"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingLeft: 'env(safe-area-inset-left)' }}
    >
      <div className="flex items-start gap-1">
        {partyExpanded ? (
          <>
            <div className="flex w-[124px] md:w-[152px] flex-col gap-1">
              {players.map((pl, i) => {
                const humanNum = players
                  .slice(0, i + 1)
                  .filter((p) => p.type === 'human').length;
                const oppNum = players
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
                      onClick={() => onSelectPlayer(i)}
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
                              players.filter((x) => x.finishRank === pl.finishRank).length > 1;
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
                          <span className="font-display-num text-[10px]">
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
                                  <span className="font-display-num">×{cnt}</span>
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
              onClick={() => onSetPartyExpanded(false)}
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
            onClick={() => onSetPartyExpanded(true)}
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
      <div ref={leftQuestDockRef} className="pointer-events-none flex items-start gap-2">
        {/* 最左侧竖排 2选1 图标切换条（保持浅白磨砂风格，纯图标） */}
        <div className="pointer-events-auto flex w-8 md:w-[34px] shrink-0 flex-col divide-y divide-slate-400/20 overflow-hidden rounded-xl border border-white/80 bg-white/68 shadow-[0_6px_16px_rgba(60,80,110,0.16)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => onClickLeftTab('quest')}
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
            onClick={() => onClickLeftTab('items')}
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
              <span className="font-display-num rounded bg-[#d69a4e] px-1 py-[1px] text-[8.5px] font-black leading-none text-white tabular-nums">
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
                        onClick={() => onToggleSelectedQuestKey('talent')}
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
                      <div className="font-display-num mt-0.5 text-[10px] font-bold text-amber-100 tabular-nums whitespace-nowrap">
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
                      onClick={() => onToggleSelectedQuestKey('gift')}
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
                              <span className={`font-display-num ${r1 >= 1 ? 'font-extrabold text-emerald-700' : 'font-bold'}`}>
                                {r1}/1
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span>骰子摇出 2 点</span>
                              <span className={`font-display-num ${r2 >= 1 ? 'font-extrabold text-emerald-700' : 'font-bold'}`}>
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
                      className={`font-display-num mt-0.5 text-[10px] font-bold tabular-nums whitespace-nowrap ${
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
                      onClick={() => onToggleSelectedQuestKey('bubu')}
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
                            累计被对手踩中 <b className="font-display-num text-sky-800">{stompedCnt}/2</b> 次后，自动消耗 2 次随机获得软绵绵泡泡罩或双倍珍珠奶茶。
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
                      className={`font-display-num mt-0.5 text-[10px] font-bold tabular-nums whitespace-nowrap ${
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
                        onClick={() => onToggleSelectedItemKey(itemKey)}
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
                      <div className="font-display-num mt-0.5 text-[10px] font-bold text-amber-100 tabular-nums whitespace-nowrap">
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
    </div>
  );
};
