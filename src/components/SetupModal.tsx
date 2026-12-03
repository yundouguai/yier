import React, { useEffect, useState } from 'react';
import {
  CHARS,
  CHAR_KEYS,
  CHAR_TALENTS,
  CharKey,
  MAP_ORDER,
  MAPS,
  MapId,
  toColorHex,
} from '../game/constants';
import { CharacterAvatar } from './CharacterAvatar';

interface SetupModalProps {
  open: boolean;
  localChars: CharKey[];
  canResume: boolean;
  hasChanges: boolean;
  selectedMapId: MapId;
  onChangeLocalChars: (next: CharKey[]) => void;
  onChangeMapId: (mapId: MapId) => void;
  onResume: () => void;
  onStart: () => void;
}

export const SetupModal: React.FC<SetupModalProps> = ({
  open,
  localChars,
  canResume,
  hasChanges,
  selectedMapId,
  onChangeLocalChars,
  onChangeMapId,
  onResume,
  onStart,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (activeIdx >= localChars.length) {
      setActiveIdx(Math.max(0, localChars.length - 1));
    }
  }, [localChars.length, activeIdx]);

  useEffect(() => {
    if (!open || !canResume) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onResume();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, canResume, onResume]);

  if (!open) return null;

  const localCount = localChars.length;
  const needMatch = 4 - localCount;
  const safeIdx = Math.min(activeIdx, localCount - 1);
  const activeCharKey = localChars[safeIdx] ?? localChars[0];
  const activeChar = CHARS[activeCharKey];
  const activeTalent = CHAR_TALENTS[activeCharKey];

  const selectCharForActive = (targetKey: CharKey) => {
    const ownerIdx = localChars.indexOf(targetKey);
    if (ownerIdx === safeIdx) return;
    if (ownerIdx >= 0) {
      // 点击已被其他本地玩家选中的角色时，直接与对方互换，操作更顺手
      const next = [...localChars];
      next[ownerIdx] = activeCharKey;
      next[safeIdx] = targetKey;
      onChangeLocalChars(next);
    } else {
      onChangeLocalChars(localChars.map((c, i) => (i === safeIdx ? targetKey : c)));
    }
  };

  const addLocalPlayer = () => {
    if (localCount >= 4) return;
    const free = CHAR_KEYS.find((k) => !localChars.includes(k));
    if (!free) return;
    const next = [...localChars, free];
    onChangeLocalChars(next);
    setActiveIdx(next.length - 1);
  };

  const removeLocalPlayer = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (localCount <= 1) return;
    const next = localChars.filter((_, i) => i !== idx);
    onChangeLocalChars(next);
    if (safeIdx >= next.length) setActiveIdx(next.length - 1);
    else if (idx < safeIdx) setActiveIdx(safeIdx - 1);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="熊熊村 · 飞行棋大作战设置"
      onClick={() => {
        if (canResume) onResume();
      }}
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/48 p-2 sm:p-3 backdrop-blur-[3px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="anim-card-pop flex w-full max-w-[660px] max-h-[92dvh] flex-col overflow-hidden rounded-[20px] sm:rounded-[22px] border border-white/80 bg-white/97 shadow-2xl"
      >
        {/* 顶部标题栏 */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="min-w-0">
            <h2 className="truncate text-[15px] sm:text-[18px] font-extrabold text-slate-900">
              选择出战小熊与天赋
            </h2>
            <p className="truncate text-[10.5px] sm:text-xs text-slate-500">
              {canResume
                ? '可继续当前对局，或调整席位与角色重新匹配'
                : '支持 1–4 人本地同屏选角，空位自动匹配补齐'}
            </p>
          </div>
          {canResume && (
            <button
              type="button"
              onClick={onResume}
              aria-label="关闭并返回对局"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        {/* 中间可滚动内容区（常规手机端一屏即可完整展示） */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-2.5 sm:px-5 sm:py-3">
          {/* 1~4 号本地玩家席位切换条（单行 4 格紧凑排布） */}
          <div>
            <div className="mb-1 flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-slate-500">
              <span>出战席位（点击切换选角）</span>
              <span className="text-slate-400">
                本地 {localCount} 人{needMatch > 0 ? ` · 匹配 ${needMatch} 名对手` : ' · 满员同屏'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {localChars.map((charKey, idx) => {
                const C = CHARS[charKey];
                const isSelected = idx === safeIdx;
                return (
                  <div
                    key={idx}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveIdx(idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveIdx(idx);
                      }
                    }}
                    className={`relative flex items-center gap-1.5 rounded-xl border-2 px-1.5 py-1.5 sm:px-2 sm:py-1.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#2c9a60] bg-emerald-50/80 shadow-xs'
                        : 'border-slate-200 bg-slate-50/80 hover:border-slate-300 hover:bg-slate-100/70'
                    }`}
                  >
                    <div className="shrink-0">
                      <CharacterAvatar charKey={charKey} size={24} />
                    </div>
                    <div className="min-w-0 flex-1 leading-tight">
                      <div className="flex items-center gap-1">
                        <span
                          className="font-display-num rounded px-1 py-[1px] text-[8.5px] sm:text-[9px] font-extrabold text-white whitespace-nowrap"
                          style={{ backgroundColor: C.uiColor }}
                        >
                          {idx + 1}P
                        </span>
                        {isSelected && (
                          <span className="hidden sm:inline text-[9px] font-bold text-emerald-700 whitespace-nowrap">
                            选角中
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] sm:text-[11px] font-extrabold text-slate-800">
                        {C.name}
                      </div>
                    </div>
                    {localCount > 1 && (
                      <button
                        type="button"
                        onClick={(e) => removeLocalPlayer(idx, e)}
                        aria-label={`移除玩家${idx + 1}`}
                        title={`移除玩家${idx + 1}`}
                        className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-slate-200 bg-white text-[8px] font-bold text-slate-400 shadow-xs transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-500 cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                );
              })}

              {localCount < 4 && (
                <button
                  type="button"
                  onClick={addLocalPlayer}
                  className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-emerald-300/80 bg-emerald-50/35 px-1 py-1 text-center text-emerald-700 transition-colors hover:border-[#2c9a60] hover:bg-emerald-50 cursor-pointer leading-tight"
                >
                  <span className="text-xs sm:text-sm font-extrabold leading-none">＋</span>
                  <span className="mt-0.5 text-[9.5px] sm:text-[10.5px] font-bold whitespace-nowrap">
                    添加玩家
                  </span>
                </button>
              )}

              {Array.from({ length: Math.max(0, 3 - localCount) }, (_, emptyIdx) => (
                <div
                  key={`ai-slot-${emptyIdx}`}
                  className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-1 py-1 text-center text-slate-400 leading-tight"
                >
                  <span className="text-[9.5px] sm:text-[10.5px] font-semibold whitespace-nowrap">
                    AI 对手
                  </span>
                  <span className="text-[8.5px] text-slate-400/80 whitespace-nowrap">随机角色</span>
                </div>
              ))}
            </div>
          </div>

          {/* 主选角区：手机竖屏上下紧凑排布，横屏/桌面(sm+)左右并排 */}
          <div className="mt-2.5 sm:mt-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch">
            {/* 当前席位角色预览与天赋详情（手机竖屏横向紧凑卡片，sm+ 纵向卡片） */}
            <div className="sm:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-gradient-to-b from-slate-50/90 to-white p-2.5 sm:p-3">
              {/* 顶部标签 + 头像名称 */}
              <div className="flex sm:flex-col items-center sm:items-center gap-2.5 sm:gap-1.5">
                <div className="relative flex shrink-0 items-center justify-center rounded-full bg-white p-1.5 shadow-xs ring-1 ring-slate-200/80">
                  <CharacterAvatar charKey={activeCharKey} size={46} />
                  <span
                    className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white shadow-xs"
                    style={{ backgroundColor: toColorHex(activeChar.color) }}
                    title="阵营颜色"
                  />
                </div>
                <div className="min-w-0 flex-1 sm:text-center">
                  <div className="flex sm:justify-center items-center gap-1.5">
                    <span
                      className="inline-flex items-center rounded-full px-2 py-0.5 text-[9.5px] font-extrabold text-white"
                      style={{ backgroundColor: activeChar.uiColor }}
                    >
                      玩家{safeIdx + 1} 选角中
                    </span>
                  </div>
                  <div className="mt-0.5 sm:mt-1 truncate text-sm sm:text-base font-extrabold text-slate-900">
                    {activeChar.name}
                  </div>
                </div>
              </div>

              {/* 天赋框 */}
              <div
                className="mt-2 rounded-xl border px-2.5 py-2 text-left"
                style={{
                  backgroundColor: activeTalent.accentBg,
                  borderColor: activeTalent.accentBorder,
                }}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="truncate text-[11px] font-extrabold"
                    style={{ color: activeTalent.accentText }}
                  >
                    ✨ {activeTalent.name}
                  </span>
                  <span
                    className="shrink-0 rounded-full bg-white/85 px-1.5 py-0.5 text-[9px] font-bold"
                    style={{ color: activeTalent.accentText }}
                  >
                    {activeTalent.shortTag}
                  </span>
                </div>
                <p className="mt-1 text-[10.5px] sm:text-[11px] leading-snug font-medium text-slate-700">
                  {activeTalent.desc}
                </p>
              </div>
            </div>

            {/* 6 位角色 3x2 网格 */}
            <div className="sm:col-span-7 grid grid-cols-3 gap-1.5 sm:gap-2">
              {CHAR_KEYS.map((key) => {
                const C = CHARS[key];
                const T = CHAR_TALENTS[key];
                const ownerIdx = localChars.indexOf(key);
                const isMine = ownerIdx === safeIdx;
                const isOtherLocal = ownerIdx >= 0 && ownerIdx !== safeIdx;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectCharForActive(key)}
                    className={`relative flex flex-col items-center justify-center rounded-xl sm:rounded-2xl border-2 px-1.5 py-2 sm:py-2.5 text-center transition-all cursor-pointer ${
                      isMine
                        ? 'border-[#2c9a60] bg-emerald-50/75 shadow-xs'
                        : isOtherLocal
                          ? 'border-slate-300 bg-slate-100/75 hover:border-slate-400'
                          : 'border-slate-200 bg-white hover:border-[#3aa66b]/70 hover:bg-emerald-50/25'
                    }`}
                  >
                    {ownerIdx >= 0 && (
                      <span
                        className="font-display-num absolute right-1 top-1 rounded-full px-1.5 py-[1px] text-[8.5px] font-extrabold text-white shadow-xs"
                        style={{
                          backgroundColor: isMine ? '#2c9a60' : C.uiColor,
                        }}
                      >
                        {isMine ? `✓ ${ownerIdx + 1}P` : `${ownerIdx + 1}P`}
                      </span>
                    )}

                    <div className={isOtherLocal ? 'opacity-80' : ''}>
                      <CharacterAvatar charKey={key} size={36} />
                    </div>

                    <div className="mt-1 flex items-center justify-center gap-1 max-w-full">
                      <span
                        className="inline-block h-1.5 w-1.5 shrink-0 rounded-full border border-black/15"
                        style={{ backgroundColor: toColorHex(C.color) }}
                      />
                      <span className="truncate text-[11px] font-extrabold text-slate-800">{C.name}</span>
                    </div>

                    <span
                      className="mt-1 inline-block max-w-full truncate rounded-full border px-1.5 py-[1px] text-[9px] font-bold"
                      style={{
                        backgroundColor: T.accentBg,
                        color: T.accentText,
                        borderColor: T.accentBorder,
                      }}
                    >
                      {T.name}
                    </span>

                    {isOtherLocal && (
                      <span className="mt-0.5 text-[8.5px] font-medium text-slate-400">点击互换</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 底部地图选择与开局按钮（固定贴底，不随滚动消失） */}
        <div className="shrink-0 border-t border-slate-100 bg-slate-50/50 px-3.5 py-2.5 sm:px-5 sm:py-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center gap-1.5 sm:w-[195px] shrink-0">
            {MAP_ORDER.map((id) => {
              const cfg = MAPS[id];
              const active = selectedMapId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeMapId(id)}
                  className={`flex w-full items-center justify-between gap-1.5 rounded-xl border-2 px-2.5 py-1.5 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#2c9a60] bg-emerald-50/75'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white text-sm shadow-xs">
                      {cfg.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-extrabold text-slate-800">{cfg.name}</div>
                      <div className="truncate text-[9px] font-medium text-slate-500">{cfg.subtitle}</div>
                    </div>
                  </div>
                  {active && (
                    <span className="shrink-0 rounded-full bg-[#2c9a60] px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex-1">
            {canResume ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onResume}
                  className="flex-1 rounded-xl bg-gradient-to-b from-[#42b878] to-[#2c9a60] py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_3px_0_#1f7a49] transition-transform active:translate-y-0.5 whitespace-nowrap cursor-pointer"
                >
                  继续当前对局
                </button>
                <button
                  type="button"
                  onClick={onStart}
                  className="flex-1 rounded-xl border border-slate-200 bg-white py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                >
                  {hasChanges
                    ? needMatch > 0
                      ? '重新匹配'
                      : '应用并重开'
                    : needMatch > 0
                      ? '重新匹配'
                      : '重新开局'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onStart}
                className="w-full rounded-xl bg-gradient-to-b from-[#42b878] to-[#2c9a60] py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_3px_0_#1f7a49] transition-transform active:translate-y-0.5 cursor-pointer"
              >
                {needMatch > 0
                  ? `开始匹配（自动补齐 ${needMatch} 位对手）`
                  : '开始游戏（4 位本地玩家）'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
