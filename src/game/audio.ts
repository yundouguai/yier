let actx: AudioContext | null = null;
let muted = false;
let noiseBuf: AudioBuffer | null = null;

export function isAudioMuted(): boolean {
  return muted;
}

export function setAudioMuted(next: boolean): void {
  muted = next;
  if (muted) {
    stopAllBgm();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  } else {
    ensureAudio();
  }
}

export function toggleAudioMuted(): boolean {
  setAudioMuted(!muted);
  return muted;
}

export function ensureAudio(): void {
  if (muted) return;
  if (!actx) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        actx = new AudioCtx();
      }
    } catch {
      // Audio context unavailable
    }
  }
  if (actx && actx.state === 'suspended') {
    actx.resume().catch(() => {});
  }
  bgmUnlocked = true;
  startBgmInstant();
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  const len = Math.floor(ctx.sampleRate * 0.25);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuf = buf;
  return buf;
}

function playFilteredNoise(
  dur = 0.06,
  freq = 1200,
  q = 2.0,
  vol = 0.08,
  filterType: BiquadFilterType = 'bandpass',
  delay = 0,
): void {
  if (muted || !actx) return;
  try {
    const start = actx.currentTime + delay;
    const src = actx.createBufferSource();
    src.buffer = getNoiseBuffer(actx);
    const flt = actx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, start);
    flt.Q.setValueAtTime(q, start);
    const g = actx.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(flt).connect(g).connect(actx.destination);
    src.start(start);
    src.stop(start + dur);
  } catch {
    // Ignore audio scheduling failure
  }
}

export function beep(
  freq: number,
  dur = 0.08,
  type: OscillatorType = 'sine',
  vol = 0.15,
  freqEnd?: number,
  delay = 0,
): void {
  if (muted || !actx) return;
  try {
    const start = actx.currentTime + delay;
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (freqEnd !== undefined) {
      o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + dur);
    }
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    o.connect(g).connect(actx.destination);
    o.start(start);
    o.stop(start + dur);
  } catch {
    // Ignore audio scheduling failure
  }
}

export function sndRoll(): void {
  // 木质骰盅清脆连击 + 轻柔落定音
  playFilteredNoise(0.045, 1650, 3.2, 0.09, 'bandpass', 0);
  playFilteredNoise(0.045, 1950, 3.4, 0.08, 'bandpass', 0.075);
  playFilteredNoise(0.055, 1400, 2.8, 0.09, 'bandpass', 0.15);
  beep(260, 0.09, 'triangle', 0.1, 360, 0.02);
  beep(380, 0.11, 'triangle', 0.11, 460, 0.16);
}

export function sndHop(): void {
  // Q弹小熊跳跃音
  beep(460, 0.065, 'sine', 0.085, 640);
}

export function sndCap(): void {
  // 清脆圆润 Q 弹踩踏音：柔和低音鼓点 + 弹性木琴跃音 + 清甜双音风铃
  beep(196, 0.085, 'sine', 0.135, 84, 0);
  beep(392, 0.075, 'sine', 0.09, 587.33, 0.015);
  beep(783.99, 0.11, 'triangle', 0.075, 1046.5, 0.045);
  beep(1318.51, 0.12, 'sine', 0.045, undefined, 0.075);
}

export function sndWin(): void {
  // 温暖五声音阶/大三和弦胜利扇形号角
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    beep(f, 0.24, 'triangle', 0.15, undefined, i * 0.125);
    beep(f * 0.5, 0.24, 'sine', 0.07, undefined, i * 0.125);
  });
}

export function sndYourTurn(): void {
  beep(523.25, 0.09, 'sine', 0.1, undefined, 0);
  beep(659.25, 0.14, 'triangle', 0.11, undefined, 0.085);
}

/** 轻柔天气环境音效脉冲（仅在音频已激活且未静音时触发，绝不打扰主音效） */
export function playWeatherAmbientPulse(tod: 'morning' | 'noon' | 'afternoon' | 'evening'): void {
  if (muted || !actx || actx.state !== 'running') return;
  if (tod === 'morning') {
    // 清晨清脆小鸟短鸣
    const base = 1850 + Math.random() * 450;
    beep(base, 0.075, 'sine', 0.022, base * 1.24, 0);
    beep(base * 1.18, 0.09, 'sine', 0.02, base * 0.94, 0.11);
    if (Math.random() < 0.55) {
      beep(base * 1.32, 0.07, 'sine', 0.018, base * 1.48, 0.24);
    }
  } else if (tod === 'noon') {
    // 正午轻风拂过树梢
    playFilteredNoise(0.24, 2400, 1.4, 0.016, 'bandpass', 0);
  } else if (tod === 'afternoon') {
    // 下午微风吹动落叶沙沙声
    playFilteredNoise(0.22, 920, 1.1, 0.02, 'bandpass', 0);
    playFilteredNoise(0.18, 1280, 1.5, 0.014, 'bandpass', 0.14);
  } else {
    // 夜晚虫鸣三连音
    const f = 3750 + Math.random() * 350;
    beep(f, 0.038, 'sine', 0.017, f * 0.97, 0);
    beep(f, 0.038, 'sine', 0.017, f * 0.97, 0.07);
    beep(f, 0.045, 'sine', 0.015, f * 0.95, 0.14);
  }
}

/** 连踩音效：清亮跃动的五声/大调铃琴连奏，按连踩阶梯升级旋律（无刺耳锯齿波与机械人声） */
export function announceKillStreak(kills: number, _speechText?: string): void {
  if (muted) return;
  const melodies: Record<number, number[]> = {
    2: [523.25, 659.25, 783.99, 1046.5],
    3: [587.33, 739.99, 880.0, 1174.66, 1479.98],
    4: [659.25, 830.61, 987.77, 1108.73, 1318.51, 1661.22],
  };
  const notes =
    kills >= 5
      ? [698.46, 880.0, 1046.5, 1318.51, 1567.98, 1760.0]
      : melodies[kills] ?? melodies[2];

  notes.forEach((freq, i) => {
    const t = i * 0.072;
    const isLast = i === notes.length - 1;
    const dur = isLast ? 0.28 : 0.12;
    beep(freq, dur, 'sine', isLast ? 0.13 : 0.105, undefined, t);
    beep(freq * 2, dur * 0.72, 'triangle', isLast ? 0.048 : 0.032, undefined, t + 0.008);
  });
  // 温暖低音托底和声（纯正弦五度）
  const root = notes[0] * 0.5;
  beep(root, 0.34, 'sine', 0.075, undefined, 0);
  beep(root * 1.5, 0.3, 'sine', 0.055, undefined, 0.08);
}

export function sndLanternEvent(
  theme: 'auspicious' | 'festival' | 'weather' | 'mischief',
  variant?:
    | 'beeDetour'
    | 'beeBlocked'
    | 'honeyNap'
    | 'gardenBoxItem'
    | 'gardenBoxBoot'
    | 'swapPos'
    | 'windBoost'
    | 'luckyExtra'
    | 'flightRest'
    | 'headwind'
    | 'cityFireworks'
    | 'blessing',
): void {
  if (muted || !actx) return;
  if (variant === 'beeDetour') {
    beep(360, 0.08, 'sawtooth', 0.09, 430, 0);
    beep(430, 0.08, 'sawtooth', 0.09, 340, 0.08);
    beep(390, 0.14, 'sawtooth', 0.085, 210, 0.16);
    return;
  }
  if (variant === 'beeBlocked') {
    beep(520, 0.07, 'sine', 0.11, 780, 0);
    beep(740, 0.12, 'triangle', 0.12, 920, 0.06);
    return;
  }
  if (variant === 'honeyNap') {
    beep(440, 0.13, 'sine', 0.11, 392, 0);
    beep(370, 0.15, 'sine', 0.1, 311, 0.13);
    beep(294, 0.22, 'sine', 0.09, 247, 0.27);
    return;
  }
  if (variant === 'gardenBoxItem') {
    beep(523.25, 0.08, 'triangle', 0.11, 659.25, 0);
    beep(659.25, 0.09, 'triangle', 0.12, 783.99, 0.09);
    beep(1046.5, 0.2, 'triangle', 0.14, 1174.66, 0.19);
    return;
  }
  if (variant === 'gardenBoxBoot') {
    beep(523.25, 0.08, 'triangle', 0.11, 587.33, 0);
    beep(311.13, 0.13, 'sawtooth', 0.085, 246.94, 0.11);
    beep(233.08, 0.24, 'sawtooth', 0.08, 155.56, 0.24);
    return;
  }
  if (variant === 'swapPos') {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
      beep(f, 0.14, 'triangle', 0.11, f * 1.04, i * 0.065);
    });
    return;
  }
  if (variant === 'windBoost') {
    playFilteredNoise(0.22, 1450, 1.5, 0.07, 'bandpass', 0);
    beep(523.25, 0.1, 'triangle', 0.11, 783.99, 0.02);
    beep(783.99, 0.16, 'triangle', 0.13, 1046.5, 0.11);
    return;
  }
  if (variant === 'luckyExtra') {
    [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => {
      beep(f, 0.13, 'triangle', 0.12, undefined, i * 0.07);
    });
    return;
  }
  if (variant === 'cityFireworks' || theme === 'festival') {
    beep(440, 0.16, 'sine', 0.1, 980, 0);
    playFilteredNoise(0.18, 1800, 1.2, 0.09, 'bandpass', 0.15);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      beep(f, 0.24, 'triangle', 0.12, undefined, 0.16 + i * 0.07);
    });
    return;
  }
  if (theme === 'weather' || variant === 'headwind' || variant === 'flightRest') {
    playFilteredNoise(0.24, 980, 1.4, 0.06, 'bandpass', 0);
    beep(493.88, 0.13, 'sine', 0.1, 440, 0.03);
    beep(392, 0.18, 'sine', 0.095, 349.23, 0.14);
    return;
  }
  if (theme === 'auspicious' || variant === 'blessing') {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      beep(f, 0.16, 'triangle', 0.12, undefined, i * 0.075);
    });
    return;
  }
  beep(520, 0.12, 'triangle', 0.12, 680, 0);
  beep(680, 0.14, 'sine', 0.1, 820, 0.09);
}

/** 阶段 2 画舫游船诗意五声音阶古筝清音 */
export function sndBoatPoemChime(variant: 'scholar' | 'maiden' | 'meet' = 'meet'): void {
  if (muted || !actx) return;
  const notes =
    variant === 'scholar'
      ? [523.25, 659.25, 783.99, 1046.5]
      : variant === 'maiden'
        ? [587.33, 783.99, 880.0, 1174.66]
        : [523.25, 587.33, 659.25, 783.99, 1046.5];
  notes.forEach((f, i) => {
    const t = i * 0.085;
    beep(f, 0.28, 'sine', 0.055, f * 0.998, t);
    beep(f * 2, 0.16, 'triangle', 0.018, undefined, t + 0.01);
  });
}

// —— 四段式背景音乐（与 cocos 版一致：阶段 0/1/2/3 各一曲，切曲 3 秒交叉淡化）——

const BGM_TRACKS = ['bgm', 'bgm-stage1', 'bgm-late', 'bgm-final'] as const;
type BgmTrack = (typeof BGM_TRACKS)[number];
const BGM_VOLUME = 0.35;
const BGM_FADE_MS = 3000;
let bgmUnlocked = false;
let bgmTrack: BgmTrack = 'bgm';
const bgmEls = new Map<BgmTrack, HTMLAudioElement>();
const bgmFades = new Map<HTMLAudioElement, number>();

function bgmElFor(track: BgmTrack): HTMLAudioElement {
  let el = bgmEls.get(track);
  if (!el) {
    el = new Audio(`/audio/${track}.mp3`);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    bgmEls.set(track, el);
  }
  return el;
}

function cancelBgmFade(el: HTMLAudioElement): void {
  const id = bgmFades.get(el);
  if (id !== undefined) {
    cancelAnimationFrame(id);
    bgmFades.delete(el);
  }
}

function bgmFade(el: HTMLAudioElement, to: number, done?: () => void): void {
  cancelBgmFade(el);
  const from = el.volume;
  const t0 = performance.now();
  const step = () => {
    const k = Math.min(1, (performance.now() - t0) / BGM_FADE_MS);
    el.volume = from + (to - from) * k;
    if (k < 1) {
      bgmFades.set(el, requestAnimationFrame(step));
    } else {
      bgmFades.delete(el);
      done?.();
    }
  };
  bgmFades.set(el, requestAnimationFrame(step));
}

function trackForStage(stage: number): BgmTrack {
  return stage >= 3 ? 'bgm-final' : stage >= 2 ? 'bgm-late' : stage >= 1 ? 'bgm-stage1' : 'bgm';
}

/** 立即以正常音量起播当前曲目（首次解锁/解除静音/回前台用，切曲才走淡化） */
function startBgmInstant(): void {
  if (muted || !bgmUnlocked) return;
  const el = bgmElFor(bgmTrack);
  if (!el.paused) return;
  cancelBgmFade(el);
  el.volume = BGM_VOLUME;
  el.play().catch(() => {});
}

/** 当前曲淡入，其余正在播的曲子 3s 淡出后暂停 */
function crossfadeBgm(): void {
  BGM_TRACKS.forEach((t) => {
    if (t === bgmTrack) return;
    const el = bgmEls.get(t);
    if (el && !el.paused) bgmFade(el, 0, () => el.pause());
  });
  const to = bgmElFor(bgmTrack);
  cancelBgmFade(to);
  to.volume = 0;
  to.play()
    .then(() => bgmFade(to, BGM_VOLUME))
    .catch(() => {});
}

/** 进度阶段变化时切曲（阶段 0 → bgm，1 → bgm-stage1，2 → bgm-late，3+ → bgm-final） */
export function setBgmStage(stage: number): void {
  const want = trackForStage(stage);
  if (want === bgmTrack) return;
  bgmTrack = want;
  if (muted || !bgmUnlocked) return;
  crossfadeBgm();
}

function stopAllBgm(): void {
  bgmEls.forEach((el) => {
    cancelBgmFade(el);
    el.pause();
  });
}

