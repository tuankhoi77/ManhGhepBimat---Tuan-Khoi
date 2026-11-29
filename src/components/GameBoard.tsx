import React, { useMemo } from 'react';
import { Lightbulb } from 'lucide-react';
import { AppTheme } from '../data/themes';
import { BoardSize, GameCard } from '../types';
import { Card } from './Card';

interface GameBoardProps {
  cards: GameCard[];
  boardSize: BoardSize;
  theme: AppTheme;
  isLocked: boolean;
  showSlotNumbers: boolean;
  statusBanner: string;
  statusTone: 'neutral' | 'success' | 'error' | 'hint';
  consecutiveMistakes: number;
  mistakesTarget: number;
  activeHintCardsCount: number;
  elapsedLabel?: string;
  onSelectCard: (card: GameCard) => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  cards,
  boardSize,
  theme,
  isLocked,
  showSlotNumbers,
  statusBanner,
  statusTone,
  consecutiveMistakes,
  mistakesTarget,
  activeHintCardsCount,
  elapsedLabel,
  onSelectCard,
}) => {
  const { gridClass, gridColumns } = useMemo(() => {
    if (boardSize === 12) {
      return {
        gridClass: 'grid-cols-2 sm:grid-cols-4 max-w-5xl gap-2.5 sm:gap-3.5 lg:gap-4',
        gridColumns: 4,
      };
    }
    if (boardSize === 20) {
      return {
        gridClass: 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 max-w-6xl gap-2 sm:gap-3 lg:gap-3.5',
        gridColumns: 5,
      };
    }
    // 30 cards (15 pairs): fluid responsive 3 cols mobile → 5 cols tablet → 6×5 desktop/projector
    return {
      gridClass: 'grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 max-w-7xl gap-2 sm:gap-2.5 lg:gap-3',
      gridColumns: 6,
    };
  }, [boardSize]);

  const bannerToneClass =
    statusTone === 'success'
      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
      : statusTone === 'error'
        ? 'border-red-400/40 bg-red-500/15 text-red-100'
        : statusTone === 'hint'
          ? 'border-amber-400/50 bg-amber-500/20 text-amber-100'
          : `${theme.panelBorder} ${theme.panelBg} ${theme.textSecondary}`;

  const progressRatio = Math.min(100, Math.round((consecutiveMistakes / mistakesTarget) * 100));

  return (
    <div className="flex flex-1 flex-col">
      {/* Live Feedback & 5-Mistake Progress Strip */}
      <div
        aria-live="polite"
        className={`mb-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${bannerToneClass}`}
      >
        <span className="truncate">{statusBanner}</span>

        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums shrink-0">
          {activeHintCardsCount > 0 && (
            <span className="inline-flex items-center gap-1 font-bold text-amber-300">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              Đang bật {activeHintCardsCount} Gợi ý
            </span>
          )}

          {/* Mistake Streak Progress Bar */}
          <div
            className="flex items-center gap-2"
            title="Nếu sai liên tiếp 5 lần, hệ thống mở ngẫu nhiên 2 thẻ GỢI Ý trong 3 lượt tiếp theo"
          >
            <span
              className={
                consecutiveMistakes >= mistakesTarget - 1
                  ? 'font-bold text-amber-300'
                  : theme.textMuted
              }
            >
              Sai liên tiếp: {consecutiveMistakes} / {mistakesTarget}
            </span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/15">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  consecutiveMistakes >= mistakesTarget - 1 ? 'bg-amber-400' : 'bg-rose-400/80'
                }`}
                style={{ width: `${progressRatio}%` }}
              />
            </div>
          </div>

          {elapsedLabel && (
            <span className={`hidden sm:inline font-mono font-semibold ${theme.textSecondary}`}>
              {elapsedLabel}
            </span>
          )}
        </div>
      </div>

      {/* Responsive Fluid 3D Card Grid */}
      <div className="flex flex-1 items-center justify-center py-0.5">
        <div className={`grid w-full ${gridClass}`}>
          {cards.map((card) => (
            <Card
              key={card.uid}
              card={card}
              theme={theme}
              boardSize={boardSize}
              gridColumns={gridColumns}
              disabled={isLocked}
              showSlotNumber={showSlotNumbers}
              onSelect={onSelectCard}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
