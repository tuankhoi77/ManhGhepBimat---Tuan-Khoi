import React, { useMemo, useState } from 'react';
import {
  Award,
  ChevronDown,
  ChevronUp,
  Crown,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import { AppTheme } from '../data/themes';
import {
  BOARD_SIZE_CONFIGS,
  BoardSize,
  GameMode,
  MatchPlayerStat,
  PersonalRecord,
  QuestionItem,
  TeamStats,
} from '../types';
import { formatDuration } from '../utils/storage';

interface VictoryModalProps {
  theme: AppTheme;
  mode: GameMode;
  activeClassName: string;
  scopeTitle: string;
  boardSize: BoardSize;
  totalPairs: number;
  soloMoves: number;
  elapsedSeconds: number;
  hintsUsedCount: number;
  isNewRecord: boolean;
  personalRecord?: PersonalRecord;
  teams: { A: TeamStats; B: TeamStats };
  matchPlayers: MatchPlayerStat[];
  mvpStudentIds: string[];
  awardSummary: string;
  activeQuestions: QuestionItem[];
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  theme,
  mode,
  activeClassName,
  scopeTitle,
  boardSize,
  totalPairs,
  soloMoves,
  elapsedSeconds,
  hintsUsedCount,
  isNewRecord,
  personalRecord,
  teams,
  matchPlayers,
  mvpStudentIds,
  awardSummary,
  activeQuestions,
  onPlayAgain,
  onBackToLobby,
}) => {
  const [showReview, setShowReview] = useState(false);

  const accuracy =
    soloMoves > 0 ? Math.min(100, Math.round((totalPairs / soloMoves) * 100)) : 100;

  const sortedPlayers = useMemo(() => {
    return [...matchPlayers].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.bestStreak - a.bestStreak;
    });
  }, [matchPlayers]);

  const mvpSet = useMemo(() => new Set(mvpStudentIds), [mvpStudentIds]);

  const winnerText =
    teams.A.score > teams.B.score
      ? `${teams.A.name} giành chiến thắng!`
      : teams.B.score > teams.A.score
        ? `${teams.B.name} giành chiến thắng!`
        : `${teams.A.name} và ${teams.B.name} hòa điểm!`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-heading"
    >
      <div
        className={`flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${theme.panelBg} ${theme.panelBorder}`}
      >
        <div className="overflow-y-auto px-6 py-6 sm:px-8 sm:py-7">
          {/* Header */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/20 text-emerald-300">
              <Trophy className="h-6 w-6" />
            </div>

            <p className={`text-xs font-semibold ${theme.accentText}`}>
              Hoàn thành bàn chơi · {BOARD_SIZE_CONFIGS[boardSize].label} (
              {BOARD_SIZE_CONFIGS[boardSize].gridNote})
            </p>

            <h2
              id="victory-heading"
              className={`mt-1 text-2xl font-extrabold tracking-tight ${theme.textPrimary}`}
            >
              {mode === 'solo' ? `Hoàn thành xuất sắc · ${activeClassName}` : winnerText}
            </h2>

            <p className={`mt-1 text-sm ${theme.textMuted}`}>{scopeTitle}</p>
          </div>

          {/* Award Notification Banner (+2 điểm thưởng / điểm thi đua) */}
          {awardSummary && (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-center text-xs font-bold text-amber-200">
              <Crown className="h-4 w-4 shrink-0 text-amber-300" />
              <span>{awardSummary}</span>
            </div>
          )}

          {/* Mode 1: 1-Class (5-Student Ranking) */}
          {mode === 'solo' ? (
            <div className="mt-5 space-y-4">
              {isNewRecord && (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200">
                  <Award className="h-4 w-4 text-emerald-300" />
                  <span>Kỷ lục mới cho chuyên đề và quy mô bàn này!</span>
                </div>
              )}

              {/* 5 Students Match Leaderboard */}
              <div className="space-y-1.5">
                <div className={`text-xs font-bold ${theme.textSecondary}`}>
                  Bảng xếp hạng 5 học sinh {activeClassName}
                </div>
                {sortedPlayers.map((p, idx) => {
                  const isMvp = mvpSet.has(p.studentId);
                  return (
                    <div
                      key={p.studentId}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                        isMvp
                          ? 'border-amber-400/60 bg-amber-500/15'
                          : `${theme.subPanelBg} ${theme.panelBorder}`
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-black ${
                            isMvp
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-white/10 text-white/70'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <span className={`truncate font-bold ${theme.textPrimary}`}>{p.name}</span>
                        {isMvp && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950 whitespace-nowrap">
                            +2 điểm
                          </span>
                        )}
                      </div>
                      <span className={`font-mono font-extrabold tabular-nums ${theme.accentText}`}>
                        {p.score} cặp
                      </span>
                    </div>
                  );
                })}
              </div>

              <div
                className={`grid grid-cols-3 divide-x divide-white/10 rounded-xl border py-3.5 text-center ${theme.subPanelBg} ${theme.panelBorder}`}
              >
                <div className="px-2">
                  <div className={`text-xs font-medium ${theme.textMuted}`}>Thời gian</div>
                  <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${theme.textPrimary}`}>
                    {formatDuration(elapsedSeconds)}
                  </div>
                </div>
                <div className="px-2">
                  <div className={`text-xs font-medium ${theme.textMuted}`}>Số lượt lật</div>
                  <div className={`mt-1 font-mono text-lg font-bold tabular-nums ${theme.textPrimary}`}>
                    {soloMoves}
                  </div>
                </div>
                <div className="px-2">
                  <div className={`text-xs font-medium ${theme.textMuted}`}>Độ chính xác</div>
                  <div className="mt-1 font-mono text-lg font-bold text-emerald-300 tabular-nums">
                    {accuracy}%
                  </div>
                </div>
              </div>

              <div className={`flex flex-wrap items-center justify-between gap-2 px-1 text-xs ${theme.textMuted}`}>
                <span>
                  Thẻ GỢI Ý đã mở: <strong className={theme.textPrimary}>{hintsUsedCount}</strong>
                </span>
                {personalRecord && (
                  <span className="font-mono font-semibold tabular-nums">
                    Kỷ lục: {personalRecord.bestMoves} lượt ·{' '}
                    {formatDuration(personalRecord.bestTimeSeconds)}
                  </span>
                )}
              </div>
            </div>
          ) : (
            /* Mode 2: 2-Class Versus Summary (e.g. Lớp 6/1 vs Lớp 6/7) */
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3.5">
                {(['A', 'B'] as const).map((teamId) => {
                  const team = teams[teamId];
                  const isWinner =
                    teamId === 'A'
                      ? teams.A.score > teams.B.score
                      : teams.B.score > teams.A.score;
                  const teamAcc =
                    team.attempts > 0 ? Math.round((team.score / team.attempts) * 100) : 0;

                  return (
                    <div
                      key={teamId}
                      className={`rounded-xl border p-4 ${
                        isWinner
                          ? teamId === 'A'
                            ? theme.teamAActive
                            : theme.teamBActive
                          : `${theme.subPanelBg} ${theme.panelBorder}`
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-sm font-extrabold ${theme.textPrimary}`}>
                          {team.name}
                        </span>
                        {isWinner && (
                          <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            +2đ thi đua
                          </span>
                        )}
                      </div>

                      <div className={`mt-2 font-mono text-3xl font-extrabold tabular-nums ${theme.textPrimary}`}>
                        {team.score}
                        <span className={`ml-1 text-xs font-semibold ${theme.textMuted}`}>cặp</span>
                      </div>

                      <div className={`mt-2.5 space-y-1 text-xs tabular-nums ${theme.textSecondary}`}>
                        <div className="flex justify-between">
                          <span>Chính xác</span>
                          <span className="font-semibold">{teamAcc}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Chuỗi đúng</span>
                          <span className="font-semibold">{team.bestStreak}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Top Contributors across both competing classes */}
              {sortedPlayers.filter((p) => p.score > 0).length > 0 && (
                <div className="space-y-1.5">
                  <div className={`text-xs font-bold ${theme.textSecondary}`}>
                    Học sinh ghi điểm nổi bật trong trận
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {sortedPlayers
                      .filter((p) => p.score > 0)
                      .slice(0, 6)
                      .map((p) => {
                        const isMvp = mvpSet.has(p.studentId);
                        return (
                          <div
                            key={p.studentId}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                              isMvp
                                ? 'border-amber-400/50 bg-amber-500/15'
                                : `${theme.subPanelBg} ${theme.panelBorder}`
                            }`}
                          >
                            <div className="min-w-0 truncate">
                              <span className={`font-bold ${theme.textPrimary}`}>{p.name}</span>
                              <span className={`ml-1 text-[10px] ${theme.textMuted}`}>
                                ({p.classShortName})
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isMvp && (
                                <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                                  +2đ
                                </span>
                              )}
                              <span className={`font-mono font-bold tabular-nums ${theme.accentText}`}>
                                {p.score}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              <div className={`flex flex-wrap items-center justify-center gap-3 text-xs tabular-nums ${theme.textMuted}`}>
                <span>Tổng thời gian: {formatDuration(elapsedSeconds)}</span>
                <span aria-hidden="true">·</span>
                <span>Tổng cặp ghép: {totalPairs}</span>
                <span aria-hidden="true">·</span>
                <span>Thẻ GỢI Ý đã mở: {hintsUsedCount}</span>
              </div>
            </div>
          )}

          {/* Classroom Recap Toggle */}
          <div className="mt-6 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => setShowReview((v) => !v)}
              className={`flex w-full items-center justify-between text-xs font-semibold ${theme.textSecondary} hover:opacity-100`}
            >
              <span>Ôn nhanh {activeQuestions.length} cặp Toán 6 trong ván vừa rồi</span>
              {showReview ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {showReview && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {activeQuestions.map((q) => (
                  <div
                    key={q.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${theme.subPanelBg} ${theme.panelBorder}`}
                  >
                    <span className={`font-semibold ${theme.textPrimary}`}>{q.question}</span>
                    <span className={theme.textMuted}>→</span>
                    <span className={`font-mono font-bold shrink-0 ${theme.accentText}`}>
                      {q.answer}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 px-6 py-4 ${theme.subPanelBg}`}
        >
          <button
            type="button"
            onClick={onBackToLobby}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Về menu chính
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className={`inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-xs transition-colors whitespace-nowrap shrink-0 ${theme.primaryButton}`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Chơi lại ván mới
          </button>
        </div>
      </div>
    </div>
  );
};
