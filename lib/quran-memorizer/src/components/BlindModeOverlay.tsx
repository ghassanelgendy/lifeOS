import React, { useState } from 'react';
import { Eye, EyeOff, CheckCircle2, AlertTriangle, RefreshCw, Award } from 'lucide-react';
import type { RatingGrade } from '../types/quran';

interface BlindModeOverlayProps {
  isBlindMode: boolean;
  onToggleBlindMode: () => void;
  textUthmani: string;
  onGrade?: (grade: RatingGrade) => void;
}

export const BlindModeOverlay: React.FC<BlindModeOverlayProps> = ({
  isBlindMode,
  onToggleBlindMode,
  textUthmani,
  onGrade,
}) => {
  const [revealedWordsCount, setRevealedWordsCount] = useState(0);
  const [isFullyRevealed, setIsFullyRevealed] = useState(false);

  const words = textUthmani.trim().split(/\s+/);

  const handleRevealWord = () => {
    if (revealedWordsCount < words.length) {
      setRevealedWordsCount((prev) => prev + 1);
    }
  };

  const handleToggleFullReveal = () => {
    setIsFullyRevealed(!isFullyRevealed);
  };

  if (!isBlindMode) {
    return (
      <div dir="rtl" data-rtl-authored className="flex items-center gap-2 mb-2">
        <button
          onClick={onToggleBlindMode}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-xs font-bold hover:bg-indigo-500/20 transition-all cursor-pointer"
        >
          <EyeOff className="size-4 shrink-0" />
          <span>تفعيل وضع اختبار الحفظ (إخفاء النص)</span>
        </button>
      </div>
    );
  }

  return (
    <div dir="rtl" data-rtl-authored className="space-y-3 my-2 p-4 md:p-5 rounded-2xl border border-indigo-500/30 bg-indigo-950/30 backdrop-blur-md shadow-lg font-arabic-body text-right">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className="text-xs font-bold text-indigo-400 flex items-center gap-2">
          <EyeOff className="size-4" />
          وضع الاختبار والتسميع الذاتي (مُخفَى)
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={handleRevealWord}
            disabled={revealedWordsCount >= words.length || isFullyRevealed}
            className="px-3 py-1.5 rounded-xl bg-secondary text-foreground text-xs font-bold border border-border hover:bg-accent disabled:opacity-40 cursor-pointer transition-all"
          >
            + كشف كلمة واحدة ({revealedWordsCount}/{words.length})
          </button>
          <button
            onClick={handleToggleFullReveal}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 cursor-pointer shadow-sm transition-all"
          >
            {isFullyRevealed ? 'إخفاء النص' : 'كشف النص كاملاً'}
          </button>
          <button
            onClick={onToggleBlindMode}
            className="p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
            title="إلغاء الإخفاء"
          >
            <Eye className="size-4" />
          </button>
        </div>
      </div>

      {/* Masked / Natural Arabic Text Display */}
      <div className="dir-rtl text-right font-arabic-quran text-3xl md:text-4xl leading-[2.4] p-5 rounded-2xl bg-black/40 border border-border/40 select-none">
        {words.map((word, i) => {
          const isRevealed = isFullyRevealed || i < revealedWordsCount;
          return (
            <span
              key={i}
              onClick={handleRevealWord}
              className={`inline mx-1 px-1 rounded-md transition-all duration-300 cursor-pointer ${
                isRevealed
                  ? 'text-foreground bg-transparent'
                  : 'text-indigo-400/20 bg-indigo-500/20 rounded border border-indigo-500/30 blur-[6px] hover:blur-none select-none'
              }`}
            >
              {word}{' '}
            </span>
          );
        })}
      </div>

      {/* Self-Rating SRS Buttons */}
      {onGrade && (
        <div className="pt-3 border-t border-border/40 space-y-2">
          <span className="text-[11px] text-muted-foreground font-bold block">قيّم جودة حفظك لهذه الآية:</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
            <button
              onClick={() => onGrade('again')}
              className="py-2.5 px-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-xs font-bold transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 text-center shadow-sm"
            >
              <RefreshCw className="size-3.5" />
              <span>إعادة (نسيت)</span>
            </button>

            <button
              onClick={() => onGrade('hard')}
              className="py-2.5 px-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border border-amber-500/30 text-xs font-bold transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 text-center shadow-sm"
            >
              <AlertTriangle className="size-3.5" />
              <span>صعب</span>
            </button>

            <button
              onClick={() => onGrade('good')}
              className="py-2.5 px-2 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-400 border border-blue-500/30 text-xs font-bold transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 text-center shadow-sm"
            >
              <CheckCircle2 className="size-3.5" />
              <span>جيد</span>
            </button>

            <button
              onClick={() => onGrade('easy')}
              className="py-2.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-xs font-bold transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 text-center shadow-sm"
            >
              <Award className="size-3.5" />
              <span>ممتاز (متقن)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
