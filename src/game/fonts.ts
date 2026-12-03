export type FontTier = 'display' | 'ui' | 'calligraphy';

export interface WhitelistedFontSpec {
  id: string;
  tier: FontTier;
  tierLabel: string;
  family: string;
  displayName: string;
  license: string;
  sourcePackage: string;
  usage: string;
}

export const FONT_FAMILIES = {
  display: 'Smiley Sans Oblique',
  ui: 'MiSans VF',
  calligraphy: 'LXGW WenKai',
} as const;

export const FONT_WHITELIST: readonly WhitelistedFontSpec[] = [
  {
    id: 'smiley-sans',
    tier: 'display',
    tierLabel: '数字/强调',
    family: FONT_FAMILIES.display,
    displayName: '得意黑 Smiley Sans',
    license: 'SIL Open Font License 1.1 (OFL)',
    sourcePackage: '@chinese-fonts/dyh',
    usage: '骰子点数、连击 ×N、KDA、倒计时、徽章数值',
  },
  {
    id: 'misans',
    tier: 'ui',
    tierLabel: '正文/UI',
    family: FONT_FAMILIES.ui,
    displayName: 'MiSans',
    license: 'Xiaomi MiSans 免费商用授权',
    sourcePackage: 'misans',
    usage: '按钮、任务描述、聊天、GM 面板、商店文案',
  },
  {
    id: 'lxgw-wenkai',
    tier: 'calligraphy',
    tierLabel: '书法场景',
    family: FONT_FAMILIES.calligraphy,
    displayName: '霞鹜文楷 LXGW WenKai',
    license: 'SIL Open Font License 1.1 (OFL)',
    sourcePackage: 'lxgw-wenkai-webfont',
    usage: '诗词弹幕（ROMANTIC_POEMS）、牌匾、灯笼事件标题',
  },
] as const;

export const ALLOWED_FONT_FAMILY_SET: ReadonlySet<string> = new Set(
  FONT_WHITELIST.map((f) => f.family),
);

export const ALLOWED_GENERIC_KEYWORDS: ReadonlySet<string> = new Set([
  'sans-serif',
  'serif',
  'inherit',
  'initial',
  'unset',
]);

export const FONT_STACKS: Record<FontTier, string> = {
  display: `"${FONT_FAMILIES.display}", "${FONT_FAMILIES.ui}", sans-serif`,
  ui: `"${FONT_FAMILIES.ui}", sans-serif`,
  calligraphy: `"${FONT_FAMILIES.calligraphy}", "${FONT_FAMILIES.ui}", serif`,
};

export function isWhitelistedFontFamily(familyList: string): boolean {
  const tokens = familyList
    .split(',')
    .map((part) => part.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
  if (tokens.length === 0) return false;
  return tokens.every(
    (token) => ALLOWED_FONT_FAMILY_SET.has(token) || ALLOWED_GENERIC_KEYWORDS.has(token),
  );
}

export function canvasFont(
  tier: FontTier,
  sizePx: number,
  weight: number | string = 700,
): string {
  const stack = FONT_STACKS[tier];
  if (!isWhitelistedFontFamily(stack)) {
    throw new Error(`Font stack for tier "${tier}" violates commercial-free font whitelist.`);
  }
  return `${weight} ${sizePx}px ${stack}`;
}

let fontWarmupPromise: Promise<void> | null = null;

export function preloadWhitelistedFonts(timeoutMs = 600): Promise<void> {
  if (fontWarmupPromise) return fontWarmupPromise;
  if (typeof document === 'undefined' || !('fonts' in document)) {
    fontWarmupPromise = Promise.resolve();
    return fontWarmupPromise;
  }

  const samples = [
    document.fonts.load(`400 48px "${FONT_FAMILIES.display}"`, '0123456789×+?PSTARTZ'),
    document.fonts.load(`700 16px "${FONT_FAMILIES.ui}"`, '熊熊村飞行棋商店任务设置'),
    document.fonts.load(`400 48px "${FONT_FAMILIES.calligraphy}"`, '起程熊熊坊愿一二布布花船'),
    document.fonts.load(`700 48px "${FONT_FAMILIES.calligraphy}"`, '起程熊熊坊愿一二布布花船'),
  ];

  const loadAll = Promise.allSettled(samples).then(() => undefined);
  const timer = new Promise<void>((resolve) => {
    window.setTimeout(resolve, timeoutMs);
  });

  fontWarmupPromise = Promise.race([loadAll, timer]);
  return fontWarmupPromise;
}
