import React from 'react';
import { Check, Lightbulb, X } from 'lucide-react';
import { AppTheme, getTileShadeHex } from '../data/themes';
import { BoardSize, GameCard } from '../types';

interface CardProps {
  card: GameCard;
  theme: AppTheme;
  boardSize: BoardSize;
  gridColumns: number;
  disabled: boolean;
  showSlotNumber: boolean;
  onSelect: (card: GameCard) => void;
}

function getContentFontSize(content: string, boardSize: BoardSize): string {
  const len = content.length;

  if (boardSize === 30) {
    if (len <= 4) return 'text-lg sm:text-xl xl:text-2xl';
    if (len <= 9) return 'text-sm sm:text-base xl:text-lg';
    if (len <= 18) return 'text-xs sm:text-sm xl:text-[15px] leading-snug';
    return 'text-[11px] sm:text-xs xl:text-[13px] leading-tight';
  }

  if (boardSize === 20) {
    if (len <= 4) return 'text-xl sm:text-2xl xl:text-3xl';
    if (len <= 10) return 'text-base sm:text-lg xl:text-2xl';
    if (len <= 20) return 'text-xs sm:text-sm xl:text-base leading-snug';
    return 'text-[11px] sm:text-xs xl:text-sm leading-tight';
  }

  // 12 cards
  if (len <= 4) return 'text-2xl sm:text-3xl xl:text-4xl';
  if (len <= 10) return 'text-lg sm:text-2xl xl:text-3xl';
  if (len <= 22) return 'text-sm sm:text-base xl:text-lg leading-snug';
  return 'text-xs sm:text-sm xl:text-base leading-snug';
}

function isFormulaHeavy(text: string): boolean {
  const letters = (text.match(/[a-zA-ZÀ-ỹ]/g) ?? []).length;
  const mathChars = (text.match(/[0-9×÷:=+\-()/²³⁴⁵⁰¹ˣ⋮∈∉⊂{}ℤℕ]/g) ?? []).length;
  return mathChars >= letters;
}

export const Card: React.FC<CardProps> = ({
  card,
  theme,
  boardSize,
  gridColumns,
  disabled,
  showSlotNumber,
  onSelect,
}) => {
  const hasActiveHint = card.hintTurnsLeft > 0;
  const isRevealed =
    card.isFlipped || hasActiveHint || card.isMatching || card.isMatched;
  const isCompact = boardSize === 30;
  const fontSizeClass = getContentFontSize(card.content, boardSize);
  const useMono = isFormulaHeavy(card.content);
  const tileShadeHex = getTileShadeHex(theme, card.slotNumber, gridColumns);

  // Cards with an active temporary hint remain clickable so players can match them before expiry
  const canInteract =
    !disabled && !card.isMatched && !card.isMatching && !card.isSelected;

  const handleClick = () => {
    if (!canInteract) return;
    onSelect(card);
  };

  const labelText = card.kind === 'question' ? 'Câu hỏi' : 'Đáp án';

  const frontSurfaceClass = card.isMatching
    ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-400/75 shadow-lg shadow-emerald-500/30'
    : card.isMismatched
      ? 'border-red-500 bg-red-50 ring-2 ring-red-500/40'
      : hasActiveHint && !card.isSelected
        ? 'border-amber-400 bg-amber-50/95 ring-2 ring-amber-400/50'
        : card.kind === 'answer'
          ? `${theme.answerCardBg} ${theme.answerCardBorder}`
          : `${theme.questionCardBg} ${theme.questionCardBorder}`;

  // Fluid responsive card height adapting smoothly from mobile to classroom projector
  const heightClass =
    boardSize === 30
      ? 'min-h-[82px] sm:min-h-[96px] lg:min-h-[106px] xl:min-h-[114px]'
      : boardSize === 20
        ? 'min-h-[92px] sm:min-h-[112px] lg:min-h-[124px]'
        : 'min-h-[104px] sm:min-h-[128px] lg:min-h-[144px]';

  return (
    <div
      className={[
        'w-full transition-all duration-500',
        heightClass,
        card.isMatched
          ? 'opacity-0 scale-0 pointer-events-none'
          : 'opacity-100 scale-100',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={handleClick}
        disabled={!canInteract}
        aria-hidden={card.isMatched}
        tabIndex={card.isMatched ? -1 : 0}
        aria-label={
          isRevealed
            ? `Ô số ${card.slotNumber}, ${labelText}: ${card.content}${hasActiveHint ? `, gợi ý còn ${card.hintTurnsLeft} lượt` : ''}`
            : `Ô số ${card.slotNumber}, đang úp`
        }
        aria-pressed={card.isSelected}
        className={[
          'card-scene group relative h-full w-full select-none rounded-xl text-left focus-visible:outline-none focus-visible:ring-2',
          theme.focusRing,
          canInteract ? 'cursor-pointer' : 'cursor-default',
          card.isSelected && !card.isMatching && !card.isMismatched
            ? theme.selectedRing
            : '',
          card.isMismatched ? 'animate-card-shake' : '',
          card.isMatching ? 'animate-card-celebrate' : '',
        ].join(' ')}
      >
        <div className={`card-inner ${isRevealed ? 'is-flipped' : ''}`}>
          {/* Card Back (Multi-Shade Mosaic Face-down Tile) */}
          <div
            style={{ backgroundColor: tileShadeHex }}
            className={[
              'card-face card-back-lattice flex flex-col items-center justify-center rounded-xl border border-white/25 shadow-md transition-transform duration-200',
              canInteract
                ? 'group-hover:-translate-y-0.5 group-hover:brightness-110 group-active:scale-[0.98]'
                : '',
            ].join(' ')}
          >
            <div className="pointer-events-none absolute inset-1.5 rounded-lg border border-white/20" />

            {showSlotNumber ? (
              <span
                className={[
                  'font-mono tabular-nums font-extrabold tracking-tight text-white drop-shadow-xs',
                  isCompact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl',
                ].join(' ')}
              >
                {card.slotNumber}
              </span>
            ) : (
              <span
                className={[
                  'font-mono font-extrabold text-white drop-shadow-xs',
                  isCompact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl',
                ].join(' ')}
              >
                ?
              </span>
            )}

            {!isCompact && (
              <span className="mt-1 text-[10px] font-semibold tracking-wide text-white/85">
                MathFlip 6
              </span>
            )}
          </div>

          {/* Card Front (Face-up) */}
          <div
            className={[
              'card-face card-face-front relative flex flex-col justify-between overflow-hidden rounded-xl border-2 shadow-sm transition-colors duration-200',
              isCompact ? 'p-2 sm:p-2.5' : 'p-2.5 sm:p-3.5',
              frontSurfaceClass,
            ].join(' ')}
          >
            {/* Top label row */}
            <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-semibold">
              <span
                className={
                  card.isMatching
                    ? 'text-emerald-700'
                    : card.isMismatched
                      ? 'text-red-700'
                      : card.kind === 'answer'
                        ? theme.answerCardLabel
                        : theme.questionCardLabel
                }
              >
                {labelText}
              </span>

              {card.isMatching ? (
                <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700 shrink-0">
                  <Check className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
                  Đúng
                </span>
              ) : card.isMismatched ? (
                <span className="inline-flex items-center gap-0.5 font-bold text-red-600 shrink-0">
                  <X className="h-3.5 w-3.5 stroke-[2.75]" aria-hidden="true" />
                  Sai
                </span>
              ) : hasActiveHint ? (
                <span
                  className="inline-flex items-center gap-0.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0 tabular-nums"
                  title={`Thẻ gợi ý sẽ tự úp lại sau ${card.hintTurnsLeft} lượt lật nữa`}
                >
                  <Lightbulb className="h-2.5 w-2.5 stroke-[2.5]" aria-hidden="true" />
                  GỢI Ý (còn {card.hintTurnsLeft} lượt)
                </span>
              ) : (
                <span className="font-mono tabular-nums text-slate-400">#{card.slotNumber}</span>
              )}
            </div>

            {/* Center Content */}
            <div className="flex flex-1 items-center justify-center px-0.5 text-center">
              <span
                className={[
                  fontSizeClass,
                  useMono ? 'font-mono font-bold tracking-tight' : 'font-bold',
                  card.isMatching
                    ? 'text-emerald-950'
                    : card.isMismatched
                      ? 'text-red-950'
                      : card.kind === 'answer'
                        ? theme.answerCardText
                        : theme.questionCardText,
                  'break-words',
                ].join(' ')}
              >
                {card.content}
              </span>
            </div>

            {/* Bottom bar or 2.3s Mismatch Countdown Progress Bar */}
            {card.isMismatched ? (
              <div className="absolute inset-x-0 bottom-0 h-1.5 bg-red-200/90">
                <div
                  key={card.mismatchKey}
                  className="animate-mismatch-countdown h-full w-full bg-red-600"
                />
              </div>
            ) : (
              <div className="flex items-center justify-center">
                <span
                  className={[
                    'h-1 w-7 rounded-full',
                    card.isMatching
                      ? 'bg-emerald-500'
                      : hasActiveHint
                        ? 'bg-amber-400'
                        : card.kind === 'answer'
                          ? 'bg-slate-400/50'
                          : 'bg-slate-200',
                  ].join(' ')}
                />
              </div>
            )}
          </div>
        </div>
      </button>
    </div>
  );
};
