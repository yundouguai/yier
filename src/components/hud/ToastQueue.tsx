import React from 'react';
import { GameHudSnapshot, ITEM_DEFS } from '../../game/constants';
import { CharacterAvatar } from '../CharacterAvatar';
import { ItemIcon } from '../ItemIcon';
import { TopToastItem } from './TalentSvg';

interface ToastQueueProps {
  snap: GameHudSnapshot;
  showSetup: boolean;
  giftOpenedKey: number | null;
  giftDismissedKey: number | null;
  giftCountdown: number;
  onOpenGiftBox: (key: number) => void;
  topToasts: TopToastItem[];
}

export const ToastQueue: React.FC<ToastQueueProps> = ({
  snap,
  showSetup,
  giftOpenedKey,
  giftDismissedKey,
  giftCountdown,
  onOpenGiftBox,
  topToasts,
}) => {
  return (
    <>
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
              <div className="font-display-num bg-gradient-to-r from-amber-200 via-yellow-300 to-rose-300 bg-clip-text text-base md:text-xl font-black tracking-wider text-transparent drop-shadow-sm">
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
                    点击礼盒开启奖励（<span className="font-display-num">{giftCountdown}</span>秒后自动打开）
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenGiftBox(snap.giftQuestEvent!.key)}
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
    </>
  );
};
