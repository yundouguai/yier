import React from 'react';
import { GameHudSnapshot, ITEM_DEFS, ItemType, HudPlayerSnapshot } from '../../game/constants';
import { ItemIcon } from '../ItemIcon';

interface ItemTrayProps {
  snap: GameHudSnapshot;
  deckPlayer: HudPlayerSnapshot | null;
  heldItemEntries: ItemType[];
  onUseItem: (item: ItemType) => void;
}

export const ItemTray: React.FC<ItemTrayProps> = ({
  snap,
  deckPlayer,
  heldItemEntries,
  onUseItem,
}) => {
  if (!deckPlayer || (heldItemEntries.length === 0 && !(snap.armedRefuel && snap.turnUsedAtkDef))) {
    return null;
  }

  return (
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
                        className="font-display-num rounded-full px-1 py-[0.5px] text-[8.5px] font-bold text-white tabular-nums"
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
                    className="font-display-num pointer-events-none absolute -bottom-0.5 -right-0.5 rounded-full px-1 text-[8.5px] font-black leading-[1.2] text-white tabular-nums shadow-xs"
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
  );
};
