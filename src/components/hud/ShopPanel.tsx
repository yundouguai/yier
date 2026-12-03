import React from 'react';
import { ITEM_DEFS, ItemType, HudPlayerSnapshot } from '../../game/constants';
import { CharacterAvatar } from '../CharacterAvatar';
import { ItemIcon } from '../ItemIcon';

interface ShopPanelProps {
  visible: boolean;
  shopOffer: ItemType[] | null;
  shopPlayer: HudPlayerSnapshot;
  shopSecondsLeft: number | null;
  onPickShopItem: (item: ItemType) => void;
}

export const ShopPanel: React.FC<ShopPanelProps> = ({
  visible,
  shopOffer,
  shopPlayer,
  shopSecondsLeft,
  onPickShopItem,
}) => {
  if (!visible || !shopOffer) return null;

  return (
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
          <div aria-live="polite" className="font-display-num shrink-0 rounded-full bg-amber-400/90 px-3.5 py-1 text-sm font-extrabold text-white tabular-nums shadow-sm">
            ⏱️ {shopSecondsLeft ?? 15}s
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 md:gap-3.5">
          {shopOffer.map((itemKey) => {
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
  );
};
