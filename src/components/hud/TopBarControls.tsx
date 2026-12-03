import React from 'react';
import { CameraMode, GraphicsQuality } from '../../game/constants';

interface TopBarControlsProps {
  camMode: CameraMode;
  camMenuOpen: boolean;
  rulesOpen: boolean;
  muted: boolean;
  settingsMenuOpen: boolean;
  quality: GraphicsQuality;
  gameSpeed: number;
  paused: boolean;
  onToggleCamMenu: () => void;
  onCloseCamMenu: () => void;
  onSetCamMode: (mode: CameraMode) => void;
  onOpenRules: () => void;
  onToggleMute: () => void;
  onToggleSettingsMenu: () => void;
  onCloseSettingsMenu: () => void;
  onChangeQuality: (q: GraphicsQuality) => void;
  onSetGameSpeed: (speed: number) => void;
  onReturnSetup: () => void;
  onTogglePause: () => void;
}

export const TopBarControls: React.FC<TopBarControlsProps> = ({
  camMode,
  camMenuOpen,
  rulesOpen,
  muted,
  settingsMenuOpen,
  quality,
  gameSpeed,
  paused,
  onToggleCamMenu,
  onCloseCamMenu,
  onSetCamMode,
  onOpenRules,
  onToggleMute,
  onToggleSettingsMenu,
  onCloseSettingsMenu,
  onChangeQuality,
  onSetGameSpeed,
  onReturnSetup,
  onTogglePause,
}) => {
  return (
    <div
      className="hud-right-corner pointer-events-auto absolute right-2.5 top-2.5 md:right-3.5 md:top-3.5 flex items-center gap-1 rounded-full border border-white/55 bg-white/52 p-1 shadow-[0_6px_18px_rgba(30,40,55,0.12)] backdrop-blur-md"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingRight: 'env(safe-area-inset-right)' }}
      role="group"
      aria-label="天色、视角、规则、声音与设置"
    >
      {/* 视角下拉按钮 */}
      <div className="relative">
        <button
          type="button"
          onClick={onToggleCamMenu}
          title="切换视角（快捷键 V）"
          aria-expanded={camMenuOpen}
          className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] md:text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
            camMenuOpen
              ? 'bg-white/55 text-slate-900 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.65)]'
              : 'text-slate-700 hover:bg-white/40'
          }`}
        >
          <span>
            {camMode === 'follow' ? '跟随' : camMode === 'top' ? '俯视' : '自由'}
          </span>
          <span className="text-[10px] text-slate-500">{camMenuOpen ? '▴' : '▾'}</span>
        </button>

        {camMenuOpen && (
          <div className="anim-card-pop absolute right-0 top-full mt-2 w-28 rounded-2xl border border-white/70 bg-white/75 p-1.5 shadow-[0_12px_30px_rgba(15,23,42,0.16)] backdrop-blur-md">
            {(
              [
                ['follow', '跟随视角'],
                ['top', '俯视视角'],
                ['free', '自由视角'],
              ] as [CameraMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  onSetCamMode(mode);
                  onCloseCamMenu();
                }}
                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  camMode === mode
                    ? 'bg-emerald-500/16 text-emerald-800 ring-1 ring-emerald-500/25'
                    : 'text-slate-700 hover:bg-white/60'
                }`}
              >
                <span>{label}</span>
                {camMode === mode && (
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-emerald-600"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <span className="h-4 w-px bg-slate-700/15" aria-hidden="true" />

      {/* 游戏规则按钮 */}
      <button
        type="button"
        onClick={onOpenRules}
        className={`flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] md:text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
          rulesOpen
            ? 'bg-emerald-500/16 text-emerald-800'
            : 'text-slate-700 hover:bg-white/40'
        }`}
      >
        <span>规则</span>
      </button>

      <span className="h-4 w-px bg-slate-700/15" aria-hidden="true" />

      {/* 声音按钮（统一矢量线框图标） */}
      <button
        type="button"
        onClick={onToggleMute}
        title={muted ? '开启全局音效' : '关闭全局音效'}
        aria-label={muted ? '开启音效' : '静音'}
        className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
          muted
            ? 'bg-rose-500/14 text-rose-600 hover:bg-rose-500/20'
            : 'text-slate-600 hover:bg-white/40 hover:text-slate-900'
        }`}
      >
        {muted ? (
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <line x1="22" y1="9" x2="16" y2="15" />
            <line x1="16" y1="9" x2="22" y2="15" />
          </svg>
        ) : (
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
        )}
      </button>

      <span className="h-4 w-px bg-slate-700/15" aria-hidden="true" />

      {/* 齿轮设置按钮（收纳返回设置与暂停） */}
      <div className="relative">
        <button
          type="button"
          onClick={onToggleSettingsMenu}
          title="设置"
          aria-label="设置"
          aria-expanded={settingsMenuOpen}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition-all cursor-pointer ${
            settingsMenuOpen
              ? 'bg-white/55 text-emerald-700 rotate-45 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.65)]'
              : 'text-slate-600 hover:bg-white/40 hover:text-slate-900'
          }`}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3.2" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>

        {settingsMenuOpen && (
          <div className="anim-card-pop absolute right-0 top-full mt-2 w-48 rounded-2xl border border-white/80 bg-white/95 p-1.5 shadow-[0_12px_30px_rgba(15,23,42,0.18)] backdrop-blur-md">
            <div className="px-2 py-1.5">
              <div className="mb-1 text-[11px] font-bold text-slate-600">🎨 画质</div>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-0.5">
                {(
                  [
                    ['high', '高'],
                    ['medium', '中'],
                    ['low', '低'],
                  ] as [GraphicsQuality, string][]
                ).map(([q, label]) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onChangeQuality(q)}
                    className={`rounded-md py-1 text-[11px] font-extrabold transition-colors cursor-pointer ${
                      quality === q
                        ? 'bg-[#2c9a60] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="my-1 h-px bg-slate-100" />
            <div className="px-2 py-1.5">
              <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-slate-600">
                <span>⚡ 节奏倍速</span>
                <span className="font-display-num tabular-nums text-emerald-700">{gameSpeed.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={1.0}
                max={1.5}
                step={0.1}
                value={Math.min(1.5, gameSpeed)}
                onChange={(e) => onSetGameSpeed(parseFloat(e.target.value))}
                aria-label="游戏倍速"
                className="mb-1.5 h-1.5 w-full cursor-pointer accent-emerald-600"
              />
              <div className="grid grid-cols-4 gap-1">
                {[1.0, 1.2, 1.3, 1.5].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => onSetGameSpeed(sp)}
                    className={`font-display-num rounded-md py-1 text-[10.5px] font-bold tabular-nums transition-colors cursor-pointer ${
                      Math.abs(gameSpeed - sp) < 0.05
                        ? 'bg-[#2c9a60] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {sp.toFixed(1)}x
                  </button>
                ))}
              </div>
            </div>
            <div className="my-1 h-px bg-slate-100" />
            <button
              type="button"
              onClick={() => {
                onCloseSettingsMenu();
                onReturnSetup();
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
            >
              <span>🔄 返回设置</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseSettingsMenu();
                onTogglePause();
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 cursor-pointer"
            >
              <span>{paused ? '▶️ 继续游戏' : '⏸️ 暂停游戏'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
