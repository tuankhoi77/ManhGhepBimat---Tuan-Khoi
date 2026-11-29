import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Dices,
  EyeOff,
  GraduationCap,
  Play,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { getClassById } from '../data/classes';
import {
  findAnswerConflicts,
  fisherYatesShuffle,
  normalizeText,
  TOPIC_MAP,
} from '../data/questionBank';
import { AppTheme } from '../data/themes';
import {
  BOARD_SIZE_CONFIGS,
  BoardSize,
  ClassId,
  ClassRoom,
  GameMode,
  QuestionItem,
  TopicFilterId,
} from '../types';

interface TopicPrepareModalProps {
  theme: AppTheme;
  topicId: TopicFilterId;
  allQuestions: QuestionItem[];
  classes: ClassRoom[];
  activeClassId: ClassId;
  teamAClassId: ClassId;
  teamBClassId: ClassId;
  initialBoardSize: BoardSize;
  initialGameMode: GameMode;
  onChangeGameMode: (mode: GameMode) => void;
  onChangeActiveClassId: (id: ClassId) => void;
  onChangeTeamAClassId: (id: ClassId) => void;
  onChangeTeamBClassId: (id: ClassId) => void;
  onClose: () => void;
  onPlayRandom: (topicId: TopicFilterId, boardSize: BoardSize) => void;
  onPlaySelected: (selectedQuestions: QuestionItem[], resolvedSize: BoardSize) => void;
}

/**
 * Màn hình "Chuẩn bị ván chơi":
 * - QUY TẮC ẨN ĐÁP ÁN TUYỆT ĐỐI: Chỉ hiển thị nội dung câu hỏi, không hiển thị đáp án hay gợi ý.
 * - Hỗ trợ chọn 1 Lớp (5 học sinh luân phiên) hoặc 2 Lớp thi đấu đối kháng (VD: 6/1 vs 6/7).
 * - 2 lối vào game: Tự tích chọn câu hỏi hoặc Bốc ngẫu nhiên (Random).
 */
export const TopicPrepareModal: React.FC<TopicPrepareModalProps> = ({
  theme,
  topicId,
  allQuestions,
  classes,
  activeClassId,
  teamAClassId,
  teamBClassId,
  initialBoardSize,
  initialGameMode,
  onChangeGameMode,
  onChangeActiveClassId,
  onChangeTeamAClassId,
  onChangeTeamBClassId,
  onClose,
  onPlayRandom,
  onPlaySelected,
}) => {
  const topicQuestions = useMemo(() => {
    if (topicId === 'all') return allQuestions;
    return allQuestions.filter((q) => q.topicId === topicId);
  }, [allQuestions, topicId]);

  const initialSafeSize: BoardSize = useMemo(() => {
    const maxPairs = topicQuestions.length;
    if (initialBoardSize === 30 && maxPairs < 15) {
      return maxPairs >= 10 ? 20 : 12;
    }
    if (initialBoardSize === 20 && maxPairs < 10) {
      return 12;
    }
    return initialBoardSize;
  }, [initialBoardSize, topicQuestions.length]);

  const [boardSize, setBoardSize] = useState<BoardSize>(initialSafeSize);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [notice, setNotice] = useState<string | null>(null);

  const topicTitle =
    topicId === 'all' ? 'Tổng hợp tất cả bài Lớp 6' : TOPIC_MAP[topicId].name;
  const targetPairs = BOARD_SIZE_CONFIGS[boardSize].pairs;

  const activeClass = getClassById(classes, activeClassId);
  const teamAClass = getClassById(classes, teamAClassId);
  const teamBClass = getClassById(classes, teamBClassId);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  // Search strictly matches ONLY question text (never searches hidden answers)
  const visibleQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    if (!qLower) return topicQuestions;
    return topicQuestions.filter((q) => q.question.toLowerCase().includes(qLower));
  }, [topicQuestions, searchQuery]);

  const selectedQuestions = useMemo(
    () => topicQuestions.filter((q) => selectedIds.has(q.id)),
    [topicQuestions, selectedIds]
  );

  const selectedConflicts = useMemo(
    () => findAnswerConflicts(selectedQuestions),
    [selectedQuestions]
  );

  const canPlaySelected =
    selectedQuestions.length >= 6 &&
    selectedQuestions.length <= 15 &&
    selectedConflicts.size === 0;

  const missingCount = Math.max(0, targetPairs - selectedQuestions.length);

  const toggleId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        if (next.size >= 15) {
          showNotice('Tối đa chọn 15 câu (30 mảnh ghép) cho một ván chơi.');
          return prev;
        }
        next.add(id);
      }
      return next;
    });
  };

  const handleSizeChange = (nextSize: BoardSize) => {
    setBoardSize(nextSize);
    const nextLimit = BOARD_SIZE_CONFIGS[nextSize].pairs;
    if (selectedIds.size > nextLimit) {
      const trimmed = Array.from(selectedIds).slice(0, nextLimit);
      setSelectedIds(new Set(trimmed));
      showNotice(`Đã điều chỉnh về ${nextLimit} câu phù hợp quy mô ${nextSize} mảnh.`);
    }
  };

  const handleAutoFill = () => {
    const currentSelected = topicQuestions.filter((q) => selectedIds.has(q.id));
    const usedAnswers = new Set<string>();
    const usedQuestions = new Set<string>();
    const nextIds = new Set<string>();

    for (const q of currentSelected) {
      const ansKey = normalizeText(q.answer);
      const qKey = normalizeText(q.question);
      if (usedAnswers.has(ansKey) || usedQuestions.has(qKey)) continue;
      usedAnswers.add(ansKey);
      usedQuestions.add(qKey);
      nextIds.add(q.id);
    }

    const shuffled = fisherYatesShuffle(topicQuestions);
    for (const candidate of shuffled) {
      if (nextIds.size >= targetPairs) break;
      if (nextIds.has(candidate.id)) continue;
      const ansKey = normalizeText(candidate.answer);
      const qKey = normalizeText(candidate.question);
      if (usedAnswers.has(ansKey) || usedQuestions.has(qKey)) continue;
      usedAnswers.add(ansKey);
      usedQuestions.add(qKey);
      nextIds.add(candidate.id);
    }

    setSelectedIds(nextIds);
    showNotice(`Đã chọn đủ ${nextIds.size}/${targetPairs} câu hỏi kín (100% đáp án duy nhất).`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prepare-match-title"
    >
      <div
        className={`flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${theme.panelBg} ${theme.panelBorder}`}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className={`text-[11px] font-bold uppercase tracking-wider ${theme.accentText}`}>
              Chuẩn bị ván chơi ·{' '}
              {initialGameMode === 'solo'
                ? `${activeClass.name} (5 học sinh)`
                : `${teamAClass.name} vs ${teamBClass.name}`}
            </div>
            <h2
              id="prepare-match-title"
              className={`mt-0.5 truncate text-base sm:text-xl font-extrabold tracking-tight ${theme.textPrimary}`}
            >
              {topicTitle}
            </h2>
            <p className={`mt-1 flex items-center gap-1.5 text-xs ${theme.textSecondary}`}>
              <EyeOff className={`h-3.5 w-3.5 shrink-0 ${theme.accentText}`} aria-hidden="true" />
              <span>
                {topicQuestions.length} câu hỏi trong chuyên đề · Chỉ hiện câu hỏi, tuyệt đối ẩn
                đáp án
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng màn hình chuẩn bị ván chơi"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-white/10 ${theme.textSecondary}`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Compact Setup Strip: Board Size + Mode + Class Picker */}
        <div className={`space-y-3 border-b border-white/10 px-5 py-3.5 sm:px-6 ${theme.subPanelBg}`}>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Board Size: 6 / 10 / 15 pairs */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className={`font-bold ${theme.textSecondary}`}>Quy mô bàn chơi</span>
                <span className={`tabular-nums ${theme.textMuted}`}>
                  {BOARD_SIZE_CONFIGS[boardSize].gridNote}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {([12, 20, 30] as BoardSize[]).map((sz) => {
                  const cfg = BOARD_SIZE_CONFIGS[sz];
                  const available = topicQuestions.length >= cfg.pairs;
                  const active = boardSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={!available}
                      onClick={() => handleSizeChange(sz)}
                      className={`rounded-lg border px-2 py-2 text-center text-xs font-bold transition-colors tabular-nums ${
                        active
                          ? `${theme.accentSoftBg} ${theme.accentBorder} ${theme.textPrimary}`
                          : available
                            ? `${theme.panelBg} ${theme.panelBorder} ${theme.textSecondary} hover:border-white/35`
                            : 'cursor-not-allowed border-white/5 bg-black/20 opacity-40'
                      }`}
                    >
                      {cfg.pairs} cặp ({sz} mảnh)
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Game Mode: 1 Class (5 Students) vs 2 Classes Versus */}
            <div>
              <div className="mb-1.5 text-[11px] font-bold text-slate-300">Chế độ thi đấu</div>
              <div className={`grid grid-cols-2 gap-1.5 rounded-lg border p-1 ${theme.panelBorder} bg-black/20`}>
                <button
                  type="button"
                  onClick={() => onChangeGameMode('solo')}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    initialGameMode === 'solo' ? theme.activeTab : theme.inactiveTab
                  }`}
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  1 Lớp (5 học sinh)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeGameMode('teams')}
                  className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    initialGameMode === 'teams' ? theme.activeTab : theme.inactiveTab
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  2 Lớp thi đấu
                </button>
              </div>
            </div>
          </div>

          {/* Class Selection Row */}
          {initialGameMode === 'solo' ? (
            <div className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 ${theme.panelBg} ${theme.panelBorder}`}>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold ${theme.textSecondary}`}>Chọn lớp thi đấu:</span>
                <select
                  value={activeClassId}
                  onChange={(e) => onChangeActiveClassId(e.target.value as ClassId)}
                  aria-label="Chọn lớp thi đấu"
                  className={`rounded-lg border bg-black/30 px-2.5 py-1 text-xs font-bold outline-none ${theme.accentBorder} ${theme.textPrimary}`}
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                      {c.name} ({c.competitionPoints}đ)
                    </option>
                  ))}
                </select>
              </div>
              <div className={`text-[11px] ${theme.textMuted}`}>
                5 lượt chơi: <strong className={theme.textPrimary}>{activeClass.students.map((s) => s.name).join(' · ')}</strong>
              </div>
            </div>
          ) : (
            <div className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 ${theme.panelBg} ${theme.panelBorder}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs font-bold ${theme.accentText}`}>Đội 1:</span>
                <select
                  value={teamAClassId}
                  onChange={(e) => {
                    const nextA = e.target.value as ClassId;
                    onChangeTeamAClassId(nextA);
                    if (nextA === teamBClassId) {
                      const fallbackB = classes.find((c) => c.id !== nextA)?.id ?? '6-2';
                      onChangeTeamBClassId(fallbackB);
                    }
                  }}
                  aria-label="Chọn lớp đội 1"
                  className={`rounded-lg border bg-black/30 px-2.5 py-1 text-xs font-bold outline-none ${theme.accentBorder} ${theme.textPrimary}`}
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                      {c.name} ({c.competitionPoints}đ)
                    </option>
                  ))}
                </select>

                <span className={`px-1 font-mono text-xs font-black ${theme.textMuted}`}>VS</span>

                <span className="text-xs font-bold text-amber-300">Đội 2:</span>
                <select
                  value={teamBClassId}
                  onChange={(e) => {
                    const nextB = e.target.value as ClassId;
                    onChangeTeamBClassId(nextB);
                    if (nextB === teamAClassId) {
                      const fallbackA = classes.find((c) => c.id !== nextB)?.id ?? '6-1';
                      onChangeTeamAClassId(fallbackA);
                    }
                  }}
                  aria-label="Chọn lớp đội 2"
                  className="rounded-lg border border-amber-400/50 bg-black/30 px-2.5 py-1 text-xs font-bold text-amber-100 outline-none"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                      {c.name} ({c.competitionPoints}đ)
                    </option>
                  ))}
                </select>
              </div>
              <span className={`text-[11px] ${theme.textMuted}`}>
                Lớp thắng cộng +2 điểm thi đua · HS cao nhất +2 điểm thưởng
              </span>
            </div>
          )}

          {/* Search & Auto-fill row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search
                className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${theme.textMuted}`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Lọc nhanh theo nội dung câu hỏi..."
                className={`w-full rounded-lg border bg-black/25 py-2 pl-9 pr-3 text-xs sm:text-sm outline-none ${theme.panelBorder} ${theme.textPrimary} placeholder:text-slate-400 focus:border-white/40`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 whitespace-nowrap"
                >
                  Bỏ chọn ({selectedIds.size})
                </button>
              )}
              {missingCount > 0 && topicQuestions.length >= 6 && (
                <button
                  type="button"
                  onClick={handleAutoFill}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${theme.secondaryButton}`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Bổ sung ngẫu nhiên (+{missingCount})
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Transient Notice */}
        {notice && (
          <div className="flex items-center gap-2 border-b border-emerald-500/30 bg-emerald-500/15 px-6 py-2 text-xs font-medium text-emerald-200">
            <Check className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>{notice}</span>
          </div>
        )}

        {/* QUESTION-ONLY LIST (100% BLIND — ZERO ANSWERS RENDERED) */}
        <div className="flex-1 overflow-y-auto px-5 py-3.5 sm:px-6">
          {selectedConflicts.size > 0 && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-xs font-medium text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                Có hai câu bạn vừa tích chọn có kết quả trùng nhau (đáp án được giữ kín). Hãy bỏ
                chọn 1 câu có viền đỏ để đảm bảo đáp án 100% duy nhất.
              </span>
            </div>
          )}

          {visibleQuestions.length === 0 ? (
            <div className={`py-12 text-center text-sm ${theme.textMuted}`}>
              Không tìm thấy câu hỏi nào khớp với từ khóa tìm kiếm.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {visibleQuestions.map((item) => {
                const isChecked = selectedIds.has(item.id);
                const hasConflict = selectedConflicts.has(item.id);

                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isChecked}
                    onClick={() => toggleId(item.id)}
                    className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 text-left transition-all ${
                      hasConflict
                        ? 'border-red-500 bg-red-500/15 ring-1 ring-red-500/40'
                        : isChecked
                          ? `${theme.accentSoftBg} ${theme.accentBorder}`
                          : `${theme.subPanelBg} ${theme.panelBorder} hover:border-white/35`
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        hasConflict
                          ? 'border-red-400 bg-red-500 text-white'
                          : isChecked
                            ? `${theme.activeTab} border-transparent`
                            : 'border-white/25 bg-black/25'
                      }`}
                    >
                      {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-xs sm:text-sm font-bold leading-snug break-words ${theme.textPrimary}`}
                      >
                        {item.question}
                      </div>
                      <div className={`mt-1 flex items-center gap-2 text-[11px] ${theme.textMuted}`}>
                        <span>{TOPIC_MAP[item.topicId]?.shortName ?? 'Toán 6'}</span>
                        {hasConflict && (
                          <span className="font-semibold text-red-300">
                            · Trùng kết quả với câu đang chọn
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer: Two Clear Entry Actions */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4 sm:px-6 ${theme.subPanelBg}`}
        >
          <div className={`text-xs tabular-nums ${theme.textSecondary}`}>
            {selectedQuestions.length > 0 ? (
              <span>
                Đã tích chọn{' '}
                <strong className={theme.accentText}>
                  {selectedQuestions.length}/{targetPairs}
                </strong>{' '}
                câu ({selectedQuestions.length * 2} mảnh ghép)
              </span>
            ) : (
              <span>Tích chọn 6–15 câu hỏi, hoặc bấm Chơi ngẫu nhiên để vào bàn ngay.</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onPlayRandom(topicId, boardSize)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
            >
              <Dices className="h-4 w-4" />
              Chơi ngẫu nhiên (Random)
            </button>

            <button
              type="button"
              disabled={!canPlaySelected}
              onClick={() => {
                const resolvedSize: BoardSize =
                  selectedQuestions.length <= 6
                    ? 12
                    : selectedQuestions.length <= 10
                      ? 20
                      : 30;
                onPlaySelected(selectedQuestions, resolvedSize);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs sm:text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 ${theme.primaryButton}`}
            >
              <Play className="h-4 w-4 fill-current" />
              Bắt đầu chơi với các câu đã chọn ({selectedQuestions.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
