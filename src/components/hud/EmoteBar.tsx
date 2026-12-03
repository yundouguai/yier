import React from 'react';
import { QUICK_EMOTES } from './TalentSvg';

interface EmoteBarProps {
  open: boolean;
  onSendEmote: (icon: string, text: string) => void;
}

export const EmoteBar: React.FC<EmoteBarProps> = ({ open, onSendEmote }) => {
  if (!open) return null;
  return (
    <div className="anim-card-pop mb-0.5 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2 shadow-xl backdrop-blur-md">
      {QUICK_EMOTES.map((em) => (
        <button
          key={em.text}
          type="button"
          onClick={() => onSendEmote(em.icon, em.text)}
          className="flex items-center gap-1 rounded-xl bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
        >
          <span>{em.icon}</span>
          <span>{em.text}</span>
        </button>
      ))}
    </div>
  );
};
