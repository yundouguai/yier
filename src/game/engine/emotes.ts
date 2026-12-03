import * as THREE from 'three';
import { sndBoatPoemChime } from '../audio';
import { AiPersonality, HOME_END, ITEM_DEFS } from '../constants';
import { PlaneData } from '../pieces';
import type { AiEmoteKind, EngineCtx } from './types';

const _scratchBoatAnchor = new THREE.Vector3();
const _scratchProj = new THREE.Vector3();

const ROMANTIC_POEMS: { a: string; b: string }[] = [
  { a: '清风拂柳画船移', b: '春水映花君莫迟' },
  { a: '一川烟雨微风软', b: '半篙春水落花香' },
  { a: '风裁细柳千丝绿', b: '月照寒梅半盏香' },
  { a: '曾约花前同醉月', b: '今逢水上共听风' },
  { a: '闲看花影浮碧水', b: '静听风声入画栏' },
  { a: '雪落梅梢香暗动', b: '月移花影意绵长' },
  { a: '春风不解离人意', b: '偏送落花到画舟' },
  { a: '一棹清风千里月', b: '满船花影半溪云' },
  { a: '君似春风来破雪', b: '我如明月照花眠' },
  { a: '风起涟漪摇月色', b: '舟停柳岸对花吟' },
  { a: '雪后晴云舒远岫', b: '花间清露湿罗衣' },
  { a: '月色如银铺浅水', b: '花香似梦绕轻舟' },
  { a: '借得三更湖上月', b: '换来一曲袖间风' },
  { a: '踏雪寻梅犹念旧', b: '临风赏月最相思' },
  { a: '微风轻展衣间雪', b: '细雨斜吹鬓角花' },
  { a: '星月满船君作伴', b: '风花入梦夜生香' },
  { a: '柳絮随风沾画楫', b: '桃花带月映清波' },
  { a: '雪融春水波先暖', b: '风入花林梦亦甜' },
  { a: '一帘月影清如水', b: '十里花风暖似春' },
  { a: '愿作清风常伴月', b: '甘为飞雪共护花' },
];

const BOAT_INTERACT_LINES = {
  scholar: [
    '清风拂袖茶烟暖，画舫邀君共听荷',
    '半船诗卷半船月，忽见芳菲照碧波',
    '一枝梅影入茶盏，且看人间好春色',
    '竹影摇风扇底凉，良辰正宜吟新句',
  ],
  maiden: [
    '轻摇罗扇迎风立，笑指花影落清溪',
    '莫道江南烟水阔，一舟花雨寄相思',
    '新茶初沸梅花落，君可听得画檐铃',
    '微风吹动轻纱袖，恰似春波入画图',
  ],
};

export function pickNextPoem(ctx: EngineCtx): number {
  let idx = Math.floor(Math.random() * ROMANTIC_POEMS.length);
  if (ROMANTIC_POEMS.length > 1 && idx === ctx.lastPoemIdx) {
    idx =
      (idx + 1 + Math.floor(Math.random() * (ROMANTIC_POEMS.length - 1))) %
      ROMANTIC_POEMS.length;
  }
  return idx;
}

export function getPoem(idx: number): { a: string; b: string } {
  return ROMANTIC_POEMS[idx] ?? ROMANTIC_POEMS[0];
}

export function showPieceSpeech(
  ctx: EngineCtx,
  plane: PlaneData,
  text: string,
  durationMs = 3000,
  waitBeforeFinish = true,
): void {
  const slot = ctx.talentBubbles[plane.pid];
  if (!slot) return;
  slot.plane = plane;
  slot.text.textContent = text;
  slot.untilMs = ctx.timeMs + durationMs;
  if (waitBeforeFinish) {
    const waitDur =
      ctx.gameSpeed > 1.5
        ? Math.max(400, Math.round(durationMs * (1.5 / ctx.gameSpeed)))
        : durationMs;
    ctx.actionSpeechUntilMs = Math.max(ctx.actionSpeechUntilMs, ctx.timeMs + waitDur);
  }
}

export function triggerOpeningTalentBubbles(ctx: EngineCtx): void {
  if (ctx.openingTalentsAnnounced) return;
  ctx.openingTalentsAnnounced = true;
  const msgs: string[] = [];
  ctx.players.forEach((P, pid) => {
    const firstPlane = ctx.planesOf(pid)[0];
    if (!firstPlane) return;
    if (P.key === 'yier') {
      msgs.push(`✨ ${P.name}「甜梦先发」开局站上起点`);
      ctx.after(450, () => {
        if (!ctx.disposed) {
          showPieceSpeech(ctx, firstPlane, '✨ 触发天赋，开局抢先站上起点', 3600, false);
        }
      });
    } else if (P.key === 'xiangyu') {
      const items = ctx.openingTalentItems[pid] ?? [];
      const names = items.map((it) => `${ITEM_DEFS[it].icon}${ITEM_DEFS[it].name}`).join(' + ');
      msgs.push(`🎁 ${P.name}「星愿百宝袋」开局获 ${names}`);
      ctx.after(650, () => {
        if (!ctx.disposed) {
          showPieceSpeech(ctx, firstPlane, `🎁 触发天赋，开局获得 ${names}`, 4000, false);
        }
      });
    }
  });
  if (msgs.length > 0) {
    ctx.after(500, () => {
      if (!ctx.disposed) ctx.setMsg(msgs.join(' ｜ '));
    });
  }
}

export function fireAiEmoteNow(
  ctx: EngineCtx,
  pid: number,
  text: string,
  cooldownMs = 2200,
  ignoreCooldown = false,
): boolean {
  if (ctx.disposed) return false;
  const pl = ctx.players[pid];
  if (!pl || pl.type !== 'ai') return false;
  if (!ignoreCooldown && ctx.timeMs - (ctx.lastAiEmoteAt[pid] ?? -9999) < cooldownMs) {
    return false;
  }
  ctx.lastAiEmoteAt[pid] = ctx.timeMs;
  ctx.latestEmote = { pid, text, key: ++ctx.emoteKeySeq };
  ctx.emitSnapshot();
  return true;
}

export function emitAiEmote(
  ctx: EngineCtx,
  pid: number,
  kind: AiEmoteKind,
  cooldownMs = 2600,
  targetName?: string,
  opts?: {
    probMult?: number;
    delayMinMs?: number;
    delayMaxMs?: number;
    requireTurnSeq?: number;
    allowFollowUp?: boolean;
    allowBystander?: boolean;
  },
): void {
  if (ctx.disposed) return;
  if (ctx.totalCompletedTurns < ctx.players.length) return;
  const pl = ctx.players[pid];
  if (!pl || pl.type !== 'ai') return;

  const p: AiPersonality = pl.personality ?? 'tactician';
  const profile: Record<
    AiPersonality,
    {
      talkRate: number;
      followUpRate: number;
      delayRange: [number, number];
      replyRate: number;
      ambientRate: number;
    }
  > = {
    vengeful: {
      talkRate: 0.72,
      followUpRate: 0.36,
      delayRange: [900, 3300],
      replyRate: 0.56,
      ambientRate: 0.28,
    },
    chill: {
      talkRate: 0.42,
      followUpRate: 0.14,
      delayRange: [1700, 4600],
      replyRate: 0.62,
      ambientRate: 0.14,
    },
    rusher: {
      talkRate: 0.8,
      followUpRate: 0.2,
      delayRange: [600, 2400],
      replyRate: 0.5,
      ambientRate: 0.16,
    },
    tactician: {
      talkRate: 0.54,
      followUpRate: 0.14,
      delayRange: [1100, 3600],
      replyRate: 0.46,
      ambientRate: 0.24,
    },
  };

  const cfg = profile[p];
  const baseRate =
    kind === 'reply'
      ? cfg.replyRate
      : kind === 'preRoll' ||
          kind === 'preMove' ||
          kind === 'watchHuman' ||
          kind === 'bystander' ||
          kind === 'preTakeoff'
        ? cfg.ambientRate
        : cfg.talkRate;
  const prob = Math.min(0.96, baseRate * (opts?.probMult ?? 1));
  if (Math.random() > prob) return;

  const pools: Record<AiPersonality, Record<AiEmoteKind, string[]>> = {
    vengeful: {
      gotStomped: [
        `😠 ${targetName ?? '你'}，我记小本本上了！`,
        '💢 敢踩我？走着瞧！',
        '📝 这笔账先记下，待会儿算！',
        '📝 拿小本本记录下来！',
      ],
      gotMissiled: [
        `🥧 好啊 ${targetName ?? ''}，这记奶油派我记下了！`,
        '😠 糊我一脸奶油？别让我逮到！',
      ],
      stompedEnemy: ['😏 别挡我的道！', '💥 让你尝尝被踩的滋味'],
      stompRevenge: [
        `🎯 ${targetName ?? ''}，还记得刚才的账吗！`,
        '😈 君子报仇，十步不晚！',
      ],
      fireMissile: [
        `🥧 ${targetName ?? ''}，接我一记奶油派炸弹！`,
        '💢 新仇旧恨一起算！',
      ],
      useSpeedItem: ['🔥 全速追上去算账！', '😠 别想跑太远！'],
      useShield: ['🫧 先套个泡泡罩，免得被偷袭'],
      shopPick: ['🏪 这张卡正好用得上~', '😏 准备好了，谁惹我试试'],
      goal: ['🏁 先下一城，账照样算！', '🔥 顺利进站！'],
      reply: ['👀 别笑，我小本本可记着呢', '💢 好好飞，别惹我！', '😤 看我待会儿怎么追'],
      preRoll: ['😠 这把骰子给点力，我要追人', '👀 让我看看谁跑最前面...', '🔥 来个大点数！'],
      preMove: ['😠 往前挪几步，盯着你们呢', '👀 先占个好位置'],
      preStomp: ['😏 嘿嘿，前面那位小心点', '💥 刚好够着，准备踩人咯'],
      preFly: ['🔥 顺风起飞，马上追上你们！'],
      preTakeoff: ['😠 终于出门了，刚才的账慢慢算！'],
      preGoal: ['🔥 这只先稳稳进终点！'],
      watchHuman: ['👀 你可别踩到我前面啊', '💢 走快点，我盯着你呢', '📝 我记性好着呢，别乱丢奶油派'],
      bystander: ['😈 哈哈，有人要记仇咯', '👀 幸好没波及到我', '🔥 场面越来越热闹了'],
    },
    chill: {
      gotStomped: [
        '🍵 没事没事，回基地泡壶茶~',
        '🌸 缘分呐，让你先走',
        '😌 佛系不生气，重在参与~',
      ],
      gotMissiled: ['🥧 哎呀奶油挺甜的，顺便退几步看风景~', '🌿 随缘啦，不急着到终点'],
      stompedEnemy: ['🙏 哎呀不好意思撞到了~', '😅 纯属巧合，手下留情'],
      stompRevenge: ['🙏 缘分又撞一起啦~', '😅 抱歉抱歉~'],
      fireMissile: ['🥧 跑太快啦，请吃块奶油派歇歇~', '🍵 抱歉借过，小小减速一下'],
      useSpeedItem: ['🌿 顺风散步去咯~', '✨ 随缘加速，慢慢晃悠'],
      useShield: ['🫧 洗个泡泡澡，安稳过日子~', '🍵 安全第一，慢慢来~'],
      shopPick: ['🍰 顺路逛个小卖部真惬意~', '🌸 随便挑张顺眼的'],
      goal: ['🏁 慢慢晃也到家啦~', '🍵 一只到站，真悠闲~'],
      reply: ['🍵 哈哈开心就好~', '🌸 慢慢飞，不着急~', '✨ 快乐飞行棋第一名~'],
      preRoll: ['🍵 随便掷个几都行~', '🌸 佛系摇骰，重在开心', '😌 来个不紧不慢的点数吧'],
      preMove: ['🌿 慢慢走，安全最要紧', '🍵 晃悠晃悠往前挪几步~'],
      preStomp: ['😅 哎呀刚好落在这格，对不住啦~'],
      preFly: ['🌸 哇，顺便搭个便车飞一程~'],
      preTakeoff: ['🍵 出门晒晒太阳散步去~'],
      preGoal: ['🌸 慢慢悠悠到终点啦~'],
      watchHuman: ['🍵 慢慢想不着急，先喝口茶~', '🌸 局势挺平和的嘛', '😌 开心玩，赢不赢随缘~'],
      bystander: ['🍵 哈哈好热闹呀~', '🌸 大家飞得都挺欢乐嘛', '😌 和气生财，和气生财~'],
    },
    rusher: {
      gotStomped: ['😤 别想拖慢我的速度！', '⚡ 可恶！马上冲回来！'],
      gotMissiled: ['🥧 居然拿奶油派拖我节奏！加倍追回去！', '⚡ 拦不住我的！'],
      stompedEnemy: ['💥 挡路者通通回基地！', '⚡ 借过借过，我要冲第一！'],
      stompRevenge: ['💥 顺手清场！继续冲刺！', '⚡ 挡我速通？下去吧！'],
      fireMissile: ['🥧 领跑的给我慢下来！', '⚡ 第一名必须是我的！'],
      useSpeedItem: ['⚡ 全速冲刺！速战速决！', '🔥 加速拉满，直奔终点！'],
      useShield: ['🫧 套个泡泡继续猛冲！'],
      shopPick: ['🏪 好卡到手，继续抢跑！', '⚡ 提速卡真香！'],
      goal: ['🏁 又进一只！光速冲线！', '⚡ 距离夺冠更近一步！'],
      reply: ['⚡ 少聊两句，看我速通！', '🔥 我只想最快结束这局！', '💨 冲就完事了！'],
      preRoll: ['🔥 快快快，给我出大点数！', '💨 这回合直接甩开你们'],
      preMove: ['⚡ 往前冲！节奏不能停！', '💨 继续提速！'],
      preStomp: ['⚡ 让开让开，直接踩过去！', '💥 挡我路的通通闪开！'],
      preFly: ['🔥 飞过去！节奏起飞！', '⚡ 顺风大跳，甩开大部队！'],
      preTakeoff: ['⚡ 出发！全速起跑！'],
      preGoal: ['🏁 直接冲线进终点！'],
      watchHuman: ['⚡ 快点投呀，急死我了！', '🔥 别纠结啦，冲鸭！'],
      bystander: ['🔥 打起来打起来！', '⚡ 好机会！趁乱往前冲！', '💨 你们互丢奶油派，我偷跑咯'],
    },
    tactician: {
      gotStomped: ['🧠 有意思，重新算一下最优解', '📊 小小失误，问题不大'],
      gotMissiled: ['🥧 被针对了？说明我领先太多', '📊 调整节奏，稳住局面'],
      stompedEnemy: ['🎯 精准算步，顺路清障！', '🧠 这一步收益拉满'],
      stompRevenge: ['🎯 精准反制', '🧠 正好顺路送你回基地'],
      fireMissile: ['🥧 精准打击领跑位！', '🎯 这一记奶油派性价比很高'],
      useSpeedItem: ['🧠 算准格子，直接拿下！', '📊 节奏把控中~'],
      useShield: ['🫧 关键位置先套一层泡泡保险'],
      shopPick: ['🧠 补一张关键功能卡', '📊 这张卡最契合当前局势'],
      goal: ['🏁 按计划稳步收官！', '🧠 一只稳稳落袋'],
      reply: ['🧠 一切都在计算之中', '📊 小心走位哦~', '🎯 看看谁的节奏更稳'],
      preRoll: ['🧠 算下概率，出 4 以上最舒服', '📊 稳扎稳打，看这步怎么落子', '🎯 希望骰子配合一下计算'],
      preMove: ['🧠 这一步落点最合理', '📊 稳步推进，控制风险'],
      preStomp: ['🎯 刚好踩点，顺路清障！'],
      preFly: ['🧠 踩中同色连跳，收益拉满！'],
      preTakeoff: ['🧠 先派一只出基地占节奏'],
      preGoal: ['🎯 精准卡步，直接进终点！'],
      watchHuman: ['🧠 这步挺关键的，好好选', '📊 局势挺微妙，看你怎么走'],
      bystander: ['📊 这波博弈有点意思', '🧠 局势瞬间反转了', '🎯 关键道具都交得挺准'],
    },
  };

  const followUpPools: Record<AiPersonality, string[]> = {
    vengeful: ['💢 给我等着！', '📝 记在小本本上！', '😠 下轮见！', '🔥 别以为结束了'],
    chill: ['🍵 开心最重要啦~', '🌸 慢慢飞~', '😌 问题不大哈哈', '✨ 喝口水继续'],
    rusher: ['⚡ 冲冲冲！', '🔥 别墨迹！', '💨 第一名预定！', '⚡ 速度拉满！'],
    tactician: ['📊 节奏很关键', '🧠 稳住能赢', '🎯 继续观察局势', '✨ 算好下一手'],
  };

  const list = pools[p][kind];
  if (!list || list.length === 0) return;
  const text = list[Math.floor(Math.random() * list.length)];

  const [dMin, dMax] = [
    opts?.delayMinMs ?? cfg.delayRange[0],
    opts?.delayMaxMs ?? cfg.delayRange[1],
  ];
  const delayMs = Math.round(dMin + Math.random() * Math.max(80, dMax - dMin));
  const capturedTurnSeq = opts?.requireTurnSeq;

  ctx.after(delayMs, () => {
    if (ctx.disposed) return;
    if (capturedTurnSeq !== undefined && capturedTurnSeq !== ctx.turnSeq) return;
    const sent = fireAiEmoteNow(ctx, pid, text, cooldownMs);
    if (!sent) return;

    // 有概率在几秒后再补发第二句话（更像真人连发）
    const canFollow = opts?.allowFollowUp ?? (kind !== 'bystander' && kind !== 'useShield');
    if (canFollow && Math.random() < cfg.followUpRate) {
      const fuPool = followUpPools[p];
      const fuText = fuPool[Math.floor(Math.random() * fuPool.length)];
      const fuDelay = Math.round(1700 + Math.random() * 1900);
      ctx.after(fuDelay, () => {
        if (ctx.disposed) return;
        if (capturedTurnSeq !== undefined && capturedTurnSeq !== ctx.turnSeq) return;
        fireAiEmoteNow(ctx, pid, fuText, 0, true);
      });
    }

    // 关键场面（被踩/被炸/进终点）偶发引来另一位旁观 AI 延时接茬
    if (
      opts?.allowBystander &&
      (kind === 'gotStomped' || kind === 'gotMissiled' || kind === 'goal')
    ) {
      const others = ctx.players
        .map((q, idx) => ({ q, idx }))
        .filter((x) => x.q.type === 'ai' && x.idx !== pid);
      if (others.length > 0 && Math.random() < 0.35) {
        const other = others[Math.floor(Math.random() * others.length)];
        emitAiEmote(ctx, other.idx, 'bystander', 3200, undefined, {
          probMult: 1.5,
          delayMinMs: 1100,
          delayMaxMs: 2900,
          allowFollowUp: false,
        });
      }
    }
  });
}

export function reactToHumanEmote(ctx: EngineCtx, senderPid: number): void {
  if (ctx.disposed) return;
  const aiPids = ctx.players
    .map((pl, idx) => ({ pl, idx }))
    .filter((x) => x.pl.type === 'ai' && x.idx !== senderPid)
    .map((x) => x.idx);
  if (aiPids.length === 0) return;

  // 每次人类发消息，每位 AI 独立按自身性格概率、不同延迟决定是否接话（可能 0、1 或 2 个回应）
  const shuffled = [...aiPids].sort(() => Math.random() - 0.5);
  let repliesScheduled = 0;
  for (const aiPid of shuffled) {
    if (repliesScheduled >= 2) break;
    const baseDelay = 950 + repliesScheduled * 1400;
    emitAiEmote(ctx, aiPid, 'reply', 2000, undefined, {
      probMult: repliesScheduled === 0 ? 1.05 : 0.45,
      delayMinMs: baseDelay,
      delayMaxMs: baseDelay + 2300,
      allowFollowUp: repliesScheduled === 0,
    });
    repliesScheduled++;
  }
}

export function triggerBoatInteraction(ctx: EngineCtx, boatIdx: number): void {
  const boats = ctx.world.boats;
  const b = boats[boatIdx];
  if (!b || !b.g.visible) return;
  const t = ctx.clock.elapsedTime;
  sndBoatPoemChime(b.role);
  b.interactUntil = t + 3.2;
  b.interactRippleT = 0;
  ctx.spawnBoatBlossomBurst(boatIdx, 8);

  const passengersVisible = ctx.maxDoneStage === 2 && !ctx.stage4CampfireActive;
  if (passengersVisible && boats.length >= 2) {
    const dTh = Math.atan2(
      Math.sin(boats[1].th - boats[0].th),
      Math.cos(boats[1].th - boats[0].th),
    );
    if (ctx.poemState === 'cruising' && dTh > -0.25 && dTh < 0.72) {
      ctx.poemState = 'slowing';
      ctx.poemTimer = 0;
      const idx = pickNextPoem(ctx);
      ctx.activePoemIdx = idx;
      ctx.lastPoemIdx = idx;
      boats[0].targetLookYaw = -0.45;
      boats[1].targetLookYaw = -0.45;
      boats[0].interactBubbleUntil = 0;
      boats[1].interactBubbleUntil = 0;
      return;
    }
    const lines = BOAT_INTERACT_LINES[b.role];
    b.interactText = lines[Math.floor(Math.random() * lines.length)];
    b.interactBubbleUntil = t + 4.2;
  }
}

export function updatePoemBubbles(ctx: EngineCtx): void {
  const boats = ctx.world.boats;
  if (boats.length < 2) return;
  ctx.camera.updateMatrixWorld();
  const w = window.innerWidth;
  const h = window.innerHeight;
  const nowT = ctx.clock.elapsedTime;
  const passengersVisible = ctx.maxDoneStage === 2 && !ctx.stage4CampfireActive;

  const projectBubble = (
    boat: (typeof boats)[number],
    bubble: { root: HTMLDivElement; text: HTMLSpanElement; visible: boolean },
  ) => {
    const showInteract =
      !bubble.visible && passengersVisible && nowT < boat.interactBubbleUntil && boat.interactText;
    if ((!bubble.visible && !showInteract) || ctx.paused) {
      bubble.root.style.opacity = '0';
      return;
    }
    if (showInteract && bubble.text.textContent !== boat.interactText) {
      bubble.text.textContent = boat.interactText;
    }
    _scratchBoatAnchor.set(0, 0.76, 0.22).applyMatrix4(boat.g.matrixWorld);
    _scratchProj.copy(_scratchBoatAnchor).project(ctx.camera);
    if (_scratchProj.z > 1 || _scratchProj.z < -1) {
      bubble.root.style.opacity = '0';
      return;
    }
    const sx = THREE.MathUtils.clamp((_scratchProj.x * 0.5 + 0.5) * w, 86, w - 86);
    const sy = THREE.MathUtils.clamp((-_scratchProj.y * 0.5 + 0.5) * h, 64, h - 40);
    bubble.root.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    bubble.root.style.opacity = '1';
  };

  projectBubble(boats[0], ctx.poemBubbles.scholar);
  projectBubble(boats[1], ctx.poemBubbles.maiden);

  const s0 = ctx.world.stage0RunEgg;
  if (s0 && s0.group.visible) {
    const projectObj = (
      obj: THREE.Object3D,
      bubble: { root: HTMLDivElement; visible: boolean },
    ) => {
      if (!bubble.visible) {
        bubble.root.style.opacity = '0';
        return;
      }
      _scratchBoatAnchor.set(0, 0.85, 0).applyMatrix4(obj.matrixWorld);
      _scratchProj.copy(_scratchBoatAnchor).project(ctx.camera);
      if (_scratchProj.z > 1 || _scratchProj.z < -1) {
        bubble.root.style.opacity = '0';
        return;
      }
      const sx = THREE.MathUtils.clamp((_scratchProj.x * 0.5 + 0.5) * w, 86, w - 86);
      const sy = THREE.MathUtils.clamp((-_scratchProj.y * 0.5 + 0.5) * h, 64, h - 40);
      bubble.root.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      bubble.root.style.opacity = '1';
    };
    projectObj(s0.bubu, ctx.stage0Bubbles.bubu);
    projectObj(s0.yier, ctx.stage0Bubbles.yier);
  }

  const s1Egg = ctx.world.stage1FishEgg;
  if (ctx.stage1YierBubble) {
    if (!s1Egg || !s1Egg.group.visible || !ctx.stage1YierBubble.visible || ctx.paused) {
      ctx.stage1YierBubble.root.style.opacity = '0';
    } else {
      s1Egg.yier.updateMatrixWorld();
      _scratchBoatAnchor.set(0, 0.92, 0).applyMatrix4(s1Egg.yier.matrixWorld);
      _scratchProj.copy(_scratchBoatAnchor).project(ctx.camera);
      if (_scratchProj.z > 1 || _scratchProj.z < -1) {
        ctx.stage1YierBubble.root.style.opacity = '0';
      } else {
        const sx = THREE.MathUtils.clamp((_scratchProj.x * 0.5 + 0.5) * w, 86, w - 86);
        const sy = THREE.MathUtils.clamp((-_scratchProj.y * 0.5 + 0.5) * h, 64, h - 40);
        ctx.stage1YierBubble.root.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        ctx.stage1YierBubble.root.style.opacity = '1';
      }
    }
  }

  const htnEgg = ctx.world.heartTreeNight;
  if (ctx.photoReviewBubble) {
    if (!htnEgg || !htnEgg.dioramaGroup.visible || !ctx.photoReviewBubble.visible || ctx.paused) {
      ctx.photoReviewBubble.root.style.opacity = '0';
    } else {
      htnEgg.yierMesh.updateMatrixWorld();
      _scratchBoatAnchor.set(0, 0.92, 0).applyMatrix4(htnEgg.yierMesh.matrixWorld);
      _scratchProj.copy(_scratchBoatAnchor).project(ctx.camera);
      if (_scratchProj.z > 1 || _scratchProj.z < -1) {
        ctx.photoReviewBubble.root.style.opacity = '0';
      } else {
        const sx = THREE.MathUtils.clamp((_scratchProj.x * 0.5 + 0.5) * w, 86, w - 86);
        const sy = THREE.MathUtils.clamp((-_scratchProj.y * 0.5 + 0.5) * h, 64, h - 40);
        ctx.photoReviewBubble.root.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        ctx.photoReviewBubble.root.style.opacity = '1';
      }
    }
  }

  for (const tb of ctx.talentBubbles) {
    if (!tb.plane || ctx.paused || ctx.timeMs >= tb.untilMs) {
      tb.root.style.opacity = '0';
      continue;
    }
    let anchorPlane = tb.plane;
    if (tb.plane.pos >= 1 && tb.plane.pos < HOME_END) {
      const sameStack = ctx.planes.filter(
        (q) => q.mesh.visible && q.pid === tb.plane!.pid && q.pos === tb.plane!.pos,
      );
      if (sameStack.length > 0) {
        anchorPlane = sameStack.reduce((best, cur) =>
          cur.mesh.position.y > best.mesh.position.y ? cur : best,
        );
      }
    }
    anchorPlane.mesh.updateMatrixWorld();
    const meshScale = Math.max(0.85, anchorPlane.mesh.scale.y || 0.92);
    const localTop = 0.88 + 0.16 / meshScale + (anchorPlane.honeySleep ? 0.14 : 0);
    _scratchBoatAnchor.set(0, localTop, 0).applyMatrix4(anchorPlane.mesh.matrixWorld);
    _scratchProj.copy(_scratchBoatAnchor).project(ctx.camera);
    if (_scratchProj.z > 1 || _scratchProj.z < -1) {
      tb.root.style.opacity = '0';
      continue;
    }
    const sx = THREE.MathUtils.clamp((_scratchProj.x * 0.5 + 0.5) * w, 96, w - 96);
    const sy = THREE.MathUtils.clamp((-_scratchProj.y * 0.5 + 0.5) * h, 64, h - 48);
    tb.root.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    tb.root.style.opacity = '1';
  }
}
