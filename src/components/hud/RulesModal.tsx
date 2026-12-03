import React from 'react';
import {
  ITEM_DEFS,
  ITEM_ORDER,
  RANDOM_EVENT_DEFS,
  RANDOM_EVENT_ORDER,
} from '../../game/constants';
import { ItemIcon } from '../ItemIcon';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-slate-950/45 p-4"
      onClick={onClose}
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
            onClick={onClose}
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
            onClick={onClose}
            className="rounded-xl bg-[#2c9a60] px-6 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#258552] cursor-pointer"
          >
            我知道了
          </button>
        </div>
      </div>
    </div>
  );
};
