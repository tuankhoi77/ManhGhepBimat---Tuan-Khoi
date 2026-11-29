import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Cloud,
  Dices,
  Download,
  Edit3,
  EyeOff,
  LogIn,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  findAnswerConflicts,
  findDuplicateAnswerInTopic,
  fisherYatesShuffle,
  normalizeText,
  parseImportedBankJson,
  TOPIC_MAP,
  TOPICS,
} from '../data/questionBank';
import { AppTheme } from '../data/themes';
import {
  BOARD_SIZE_CONFIGS,
  BoardSize,
  QuestionItem,
  TopicFilterId,
  TopicId,
} from '../types';

// Verbatim blueprint field bounds (from firebase-blueprint.json)
const MAX_QUESTION_LEN = 240;
const MAX_ANSWER_LEN = 120;

interface QuestionBankModalProps {
  theme: AppTheme;
  questions: QuestionItem[];
  initialTopicFilter: TopicFilterId;
  initialBoardSize: BoardSize;
  cloudUserName: string | null;
  isSyncingCloud: boolean;
  onSignInGoogle: () => void;
  onClose: () => void;
  onAddQuestion: (created: QuestionItem) => void;
  onEditQuestion: (updated: QuestionItem) => void;
  onDeleteQuestion: (id: string) => void;
  onReplaceAllQuestions: (next: QuestionItem[]) => void;
  onRestoreDefaults: () => void;
  onPlayRandom: (topicFilter: TopicFilterId, targetSize: BoardSize) => void;
  onPlaySelected: (selectedQuestions: QuestionItem[], targetSize: BoardSize) => void;
}

const MATH_SYMBOLS = ['×', ':', '²', '³', 'ˣ', '⋮', '∈', '∉', '⊂', 'ℤ', 'ℕ'];

/**
 * Ngân hàng câu hỏi Toán 6 (Kết nối tri thức):
 * - STRICT ANTI-SPOILER RULE: The list view ONLY displays question content (NEVER renders answers!).
 * - Answers are ONLY shown/edited inside the Add/Edit popup modal when clicking "+ Thêm câu hỏi" or Edit (pencil).
 * - Persists to localStorage and syncs to Firebase Firestore when signed in with Google.
 */
export const QuestionBankModal: React.FC<QuestionBankModalProps> = ({
  theme,
  questions,
  initialTopicFilter,
  initialBoardSize,
  cloudUserName,
  isSyncingCloud,
  onSignInGoogle,
  onClose,
  onAddQuestion,
  onEditQuestion,
  onDeleteQuestion,
  onReplaceAllQuestions,
  onRestoreDefaults,
  onPlayRandom,
  onPlaySelected,
}) => {
  const [activeTopic, setActiveTopic] = useState<TopicFilterId>(initialTopicFilter);
  const [targetSize, setTargetSize] = useState<BoardSize>(initialBoardSize);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  // Add / Edit Popup Sub-modal state (the ONLY place where answer input is visible)
  const [isEditorPopupOpen, setIsEditorPopupOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTopic, setFormTopic] = useState<TopicId>(
    initialTopicFilter === 'all' ? 'hinh-hoc' : initialTopicFilter
  );
  const [formQuestion, setFormQuestion] = useState('');
  const [formAnswer, setFormAnswer] = useState('');
  const [focusedField, setFocusedField] = useState<'question' | 'answer'>('question');

  // Import JSON drawer & confirmations
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const targetPairs = BOARD_SIZE_CONFIGS[targetSize].pairs;

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const topicCounts = useMemo(() => {
    const counts: Record<string, number> = { all: questions.length };
    TOPICS.forEach((t) => {
      counts[t.id] = 0;
    });
    questions.forEach((q) => {
      counts[q.topicId] = (counts[q.topicId] ?? 0) + 1;
    });
    return counts;
  }, [questions]);

  // Search strictly matches ONLY question text (never searches hidden answers)
  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter((item) => {
      if (activeTopic !== 'all' && item.topicId !== activeTopic) return false;
      if (!qLower) return true;
      return item.question.toLowerCase().includes(qLower);
    });
  }, [questions, activeTopic, searchQuery]);

  // Real-time duplicate-answer validation inside the Add/Edit popup
  const formDuplicateMatch = useMemo(() => {
    if (!formAnswer.trim()) return undefined;
    return findDuplicateAnswerInTopic(
      questions,
      formTopic,
      formAnswer,
      editingId ?? undefined
    );
  }, [questions, formTopic, formAnswer, editingId]);

  const canSubmitForm =
    formQuestion.trim().length > 0 &&
    formQuestion.trim().length <= MAX_QUESTION_LEN &&
    formAnswer.trim().length > 0 &&
    formAnswer.trim().length <= MAX_ANSWER_LEN &&
    !formDuplicateMatch;

  // Selected items & silent cross-topic conflict check (without revealing hidden answer values)
  const selectedQuestions = useMemo(
    () => questions.filter((q) => selectedIds.has(q.id)),
    [questions, selectedIds]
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

  const openAddPopup = () => {
    setEditingId(null);
    setFormTopic(activeTopic === 'all' ? 'hinh-hoc' : activeTopic);
    setFormQuestion('');
    setFormAnswer('');
    setIsEditorPopupOpen(true);
  };

  const openEditPopup = (item: QuestionItem) => {
    setEditingId(item.id);
    setFormTopic(item.topicId);
    setFormQuestion(item.question);
    setFormAnswer(item.answer);
    setIsEditorPopupOpen(true);
  };

  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitForm) return;

    const cleanQuestion = formQuestion.trim().slice(0, MAX_QUESTION_LEN);
    const cleanAnswer = formAnswer.trim().slice(0, MAX_ANSWER_LEN);

    if (editingId) {
      onEditQuestion({
        id: editingId,
        topicId: formTopic,
        question: cleanQuestion,
        answer: cleanAnswer,
      });
      showFeedback('Đã cập nhật câu hỏi thành công.');
    } else {
      const created: QuestionItem = {
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        topicId: formTopic,
        question: cleanQuestion,
        answer: cleanAnswer,
      };
      onAddQuestion(created);
      showFeedback('Đã thêm câu hỏi mới vào ngân hàng.');
    }

    setIsEditorPopupOpen(false);
    setEditingId(null);
    setFormQuestion('');
    setFormAnswer('');
  };

  const handleDelete = (id: string) => {
    onDeleteQuestion(id);
    setSelectedIds((prev) => {
      if (!prev.has(id)) return prev;
      const copy = new Set(prev);
      copy.delete(id);
      return copy;
    });
    showFeedback('Đã xóa câu hỏi khỏi ngân hàng.');
  };

  const handleInsertSymbol = (sym: string) => {
    if (focusedField === 'question') {
      setFormQuestion((prev) => `${prev}${sym}`.slice(0, MAX_QUESTION_LEN));
    } else {
      setFormAnswer((prev) => `${prev}${sym}`.slice(0, MAX_ANSWER_LEN));
    }
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        if (next.size >= 15) {
          showFeedback('Tối đa chọn 15 cặp (30 mảnh ghép) cho một ván chơi.');
          return prev;
        }
        next.add(id);
      }
      return next;
    });
  };

  const handleFillRemainingRandomly = () => {
    const currentSelected = questions.filter((q) => selectedIds.has(q.id));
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

    if (nextIds.size >= targetPairs) {
      showFeedback(`Đã chọn đủ ${targetPairs} câu cho bàn ${targetSize} mảnh.`);
      return;
    }

    const primaryPool =
      activeTopic === 'all'
        ? questions
        : questions.filter((q) => q.topicId === activeTopic);
    const fallbackPool = activeTopic === 'all' ? [] : questions;

    const tryDraw = (pool: QuestionItem[]) => {
      const shuffled = fisherYatesShuffle(pool);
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
    };

    tryDraw(primaryPool);
    if (nextIds.size < targetPairs && fallbackPool.length > 0) {
      tryDraw(fallbackPool);
    }

    setSelectedIds(nextIds);
    showFeedback(`Đã bổ sung ngẫu nhiên cho đủ ${nextIds.size}/${targetPairs} câu (ẩn đáp án).`);
  };

  const handleBoardSizeChange = (nextSize: BoardSize) => {
    setTargetSize(nextSize);
    const nextMax = BOARD_SIZE_CONFIGS[nextSize].pairs;
    if (selectedIds.size > nextMax) {
      const trimmed = Array.from(selectedIds).slice(0, nextMax);
      setSelectedIds(new Set(trimmed));
      showFeedback(`Đã điều chỉnh về tối đa ${nextMax} câu cho bàn ${nextSize} mảnh.`);
    }
  };

  const handleExportJson = () => {
    const payload = {
      name: 'MathFlip Pro 6 — Ngân hàng câu hỏi Toán lớp 6 (6 Chuyên đề)',
      exportedAt: new Date().toISOString(),
      questions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mathflip-pro6-ngan-hang-toan6.json';
    link.click();
    URL.revokeObjectURL(url);
    showFeedback(`Đã xuất ${questions.length} câu hỏi ra tệp JSON.`);
  };

  const handleImportSubmit = () => {
    setImportError(null);
    if (!importText.trim()) {
      setImportError('Vui lòng chọn tệp hoặc dán nội dung JSON trước khi nhập.');
      return;
    }
    const parsed = parseImportedBankJson(importText);
    if (parsed.error || !parsed.questions) {
      setImportError(parsed.error ?? 'Không thể đọc tệp JSON.');
      return;
    }
    onReplaceAllQuestions(parsed.questions);
    setSelectedIds(new Set());
    setIsImportOpen(false);
    setImportText('');
    showFeedback(`Đã nhập thành công ${parsed.questions.length} câu hỏi vào ngân hàng.`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportText(content);
      const parsed = parseImportedBankJson(content);
      if (parsed.error || !parsed.questions) {
        setImportError(parsed.error ?? 'Tệp JSON không hợp lệ.');
      } else {
        onReplaceAllQuestions(parsed.questions);
        setSelectedIds(new Set());
        setIsImportOpen(false);
        setImportText('');
        showFeedback(`Đã nhập thành công ${parsed.questions.length} câu hỏi từ tệp JSON.`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="question-bank-title"
    >
      <div
        className={`relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${theme.panelBg} ${theme.panelBorder}`}
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl border ${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText}`}
            >
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="question-bank-title"
                className={`text-base sm:text-lg font-extrabold tracking-tight ${theme.textPrimary}`}
              >
                Quản lý Ngân hàng Câu hỏi Toán 6
              </h2>
              <p className={`mt-0.5 flex flex-wrap items-center gap-1.5 text-xs ${theme.accentText}`}>
                <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {questions.length} câu hỏi · 6 chuyên đề · Ẩn cột đáp án ở danh sách
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {cloudUserName ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText}`}
              >
                <Cloud className="h-3.5 w-3.5" />
                {isSyncingCloud ? 'Đang đồng bộ...' : `Firebase: ${cloudUserName}`}
              </span>
            ) : (
              <button
                type="button"
                onClick={onSignInGoogle}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
              >
                <LogIn className="h-3.5 w-3.5" />
                Đồng bộ Google
              </button>
            )}

            <button
              type="button"
              onClick={openAddPopup}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${theme.primaryButton}`}
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm câu hỏi
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
            >
              <Download className="h-3.5 w-3.5" />
              Xuất JSON
            </button>

            <button
              type="button"
              onClick={() => {
                setIsImportOpen((v) => !v);
                setImportError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
            >
              <Upload className="h-3.5 w-3.5" />
              Nhập JSON
            </button>

            {confirmReset ? (
              <div className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-1">
                <button
                  type="button"
                  onClick={() => {
                    onRestoreDefaults();
                    setSelectedIds(new Set());
                    setConfirmReset(false);
                    showFeedback('Đã khôi phục toàn bộ 100 câu hỏi Toán 6 mặc định.');
                  }}
                  className="rounded bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                >
                  Xác nhận
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-1.5 py-0.5 text-[11px] text-amber-200 hover:text-white"
                >
                  Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                title="Khôi phục bộ câu hỏi mặc định"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Mặc định
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng ngân hàng câu hỏi"
              className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-white/10 ${theme.textSecondary}`}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div className="flex items-center gap-2 border-b border-emerald-500/30 bg-emerald-500/15 px-6 py-2 text-xs font-medium text-emerald-200">
            <Check className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Topic Tabs, Board Size & Search Toolbar */}
        <div className={`space-y-3 border-b border-white/10 px-5 py-3.5 sm:px-6 ${theme.subPanelBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTopic('all')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  activeTopic === 'all' ? theme.activeTab : theme.inactiveTab
                }`}
              >
                Tổng hợp Lớp 6 ({topicCounts.all ?? 0})
              </button>
              {TOPICS.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setActiveTopic(topic.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    activeTopic === topic.id ? theme.activeTab : theme.inactiveTab
                  }`}
                >
                  {topic.shortName} ({topicCounts[topic.id] ?? 0})
                </button>
              ))}
            </div>

            <div className={`flex items-center gap-1 rounded-lg border p-1 ${theme.panelBorder} bg-black/20`}>
              {([12, 20, 30] as BoardSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleBoardSizeChange(sz)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap tabular-nums ${
                    targetSize === sz ? theme.activeTab : theme.inactiveTab
                  }`}
                >
                  {BOARD_SIZE_CONFIGS[sz].pairs} cặp
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search
                className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${theme.textMuted}`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm nhanh theo nội dung câu hỏi / biểu thức..."
                className={`w-full rounded-lg border bg-black/25 py-2 pl-9 pr-3 text-xs sm:text-sm outline-none transition-colors ${theme.panelBorder} ${theme.textPrimary} placeholder:text-slate-400 focus:border-white/40`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 whitespace-nowrap shrink-0"
                >
                  Bỏ chọn ({selectedIds.size})
                </button>
              )}

              {missingCount > 0 && (
                <button
                  type="button"
                  onClick={handleFillRemainingRandomly}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Bổ sung ngẫu nhiên (+{missingCount})
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Inline JSON Import Drawer */}
        {isImportOpen && (
          <div className={`space-y-3 border-b border-white/15 px-5 py-4 sm:px-6 ${theme.subPanelBg}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className={`text-xs sm:text-sm font-bold ${theme.textPrimary}`}>
                  Nhập ngân hàng câu hỏi từ tệp JSON
                </h3>
                <p className={`text-[11px] ${theme.textMuted}`}>
                  Hệ thống tự động kiểm tra tính duy nhất của đáp án trong từng chuyên đề trước khi nhập.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${theme.secondaryButton}`}
              >
                <Upload className="h-3.5 w-3.5" />
                Chọn tệp .json
              </button>
            </div>

            <textarea
              rows={4}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setImportError(null);
              }}
              placeholder={`{\n  "questions": [\n    { "topicId": "ucln-bcnn", "question": "ƯCLN(12, 18)", "answer": "6" }\n  ]\n}`}
              className={`w-full rounded-xl border bg-black/30 p-3 font-mono text-xs outline-none ${theme.panelBorder} ${theme.textPrimary}`}
            />

            {importError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-400/50 bg-red-500/20 px-3 py-2 text-xs text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsImportOpen(false)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${theme.secondaryButton}`}
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                className={`rounded-lg px-4 py-1.5 text-xs ${theme.primaryButton}`}
              >
                Áp dụng dữ liệu JSON
              </button>
            </div>
          </div>
        )}

        {/* QUESTION-ONLY LIST (STRICTLY ZERO ANSWERS RENDERED!) */}
        <div className="flex-1 overflow-y-auto px-5 py-3.5 sm:px-6">
          {selectedConflicts.size > 0 && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-xs font-medium text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                Có hai câu bạn đang chọn bị trùng kết quả với nhau (đáp án đang được ẩn). Vui lòng
                bỏ chọn 1 câu được đánh dấu viền đỏ hoặc bấm “Bổ sung ngẫu nhiên”.
              </span>
            </div>
          )}

          {filteredQuestions.length === 0 ? (
            <div className={`py-12 text-center text-sm ${theme.textMuted}`}>
              Không tìm thấy câu hỏi nào khớp với bộ lọc hiện tại.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {filteredQuestions.map((item) => {
                const isChecked = selectedIds.has(item.id);
                const hasConflict = selectedConflicts.has(item.id);

                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
                      hasConflict
                        ? 'border-red-500 bg-red-500/15 ring-1 ring-red-500/40'
                        : isChecked
                          ? `${theme.accentSoftBg} ${theme.accentBorder}`
                          : `${theme.subPanelBg} ${theme.panelBorder} hover:border-white/30`
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSelectId(item.id)}
                      aria-pressed={isChecked}
                      aria-label={`Chọn câu hỏi ${item.question}`}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left focus-visible:outline-none"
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
                        <div className={`text-xs sm:text-sm font-bold leading-snug break-words ${theme.textPrimary}`}>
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

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditPopup(item)}
                        title="Sửa câu hỏi và đáp án"
                        aria-label={`Sửa câu hỏi ${item.question}`}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white/10 ${theme.textSecondary}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        title="Xóa câu hỏi"
                        aria-label={`Xóa câu hỏi ${item.question}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-500/20 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Play Action Bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-3.5 sm:px-6 ${theme.subPanelBg}`}
        >
          <div className={`text-xs tabular-nums ${theme.textSecondary}`}>
            {selectedQuestions.length > 0 ? (
              <span>
                Đang chọn{' '}
                <strong className={theme.accentText}>
                  {selectedQuestions.length}/{targetPairs}
                </strong>{' '}
                câu hỏi ({selectedQuestions.length * 2} mảnh ghép)
              </span>
            ) : (
              <span>
                Tích chọn 6–15 câu hỏi để chơi, hoặc bấm “Chơi ngẫu nhiên” để vào bàn ngay.
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onPlayRandom(activeTopic, targetSize)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
            >
              <Dices className="h-3.5 w-3.5" />
              Chơi ngẫu nhiên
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
              className={`inline-flex items-center gap-1.5 rounded-lg px-5 py-2 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 ${theme.primaryButton}`}
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Chơi với {selectedQuestions.length} câu đã chọn
            </button>
          </div>
        </div>

        {/* POPUP FORM SUB-MODAL: ONLY place where answer input is visible (Add / Edit) */}
        {isEditorPopupOpen && (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="editor-popup-title"
          >
            <form
              onSubmit={handleSaveQuestion}
              className={`w-full max-w-lg overflow-hidden rounded-2xl border shadow-2xl ${theme.panelBg} ${theme.accentBorder}`}
            >
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <div>
                  <h3 id="editor-popup-title" className={`text-base font-bold ${theme.textPrimary}`}>
                    {editingId ? 'Chỉnh sửa câu hỏi & đáp án' : 'Thêm câu hỏi mới'}
                  </h3>
                  <p className={`text-[11px] ${theme.textMuted}`}>
                    Đáp án chỉ hiển thị trong cửa sổ soạn thảo này và được ẩn ở danh sách chọn đề.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditorPopupOpen(false);
                    setEditingId(null);
                  }}
                  aria-label="Đóng cửa sổ soạn câu hỏi"
                  className={`flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/10 ${theme.textSecondary}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 px-5 py-4">
                <div>
                  <label className={`mb-1 block text-xs font-semibold ${theme.textSecondary}`}>
                    Chuyên đề
                  </label>
                  <select
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value as TopicId)}
                    className={`w-full rounded-lg border bg-black/35 px-3 py-2 text-xs sm:text-sm font-semibold outline-none ${theme.panelBorder} ${theme.textPrimary}`}
                  >
                    {TOPICS.map((t) => (
                      <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                    <label className={`text-xs font-semibold ${theme.textSecondary}`}>
                      Nội dung câu hỏi / Biểu thức
                    </label>
                    <div className="flex flex-wrap items-center gap-1">
                      {MATH_SYMBOLS.slice(0, 6).map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleInsertSymbol(sym)}
                          className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold ${theme.secondaryButton}`}
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={MAX_QUESTION_LEN}
                    value={formQuestion}
                    onFocus={() => setFocusedField('question')}
                    onChange={(e) => setFormQuestion(e.target.value)}
                    placeholder="VD: ƯCLN(12, 18)"
                    className={`w-full rounded-lg border bg-black/35 px-3 py-2.5 font-mono text-sm outline-none ${theme.panelBorder} ${theme.textPrimary}`}
                  />
                </div>

                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                    <label className={`text-xs font-semibold ${theme.textSecondary}`}>
                      Đáp án (phải duy nhất trong chuyên đề)
                    </label>
                    <div className="flex flex-wrap items-center gap-1">
                      {MATH_SYMBOLS.slice(6).map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleInsertSymbol(sym)}
                          className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold ${theme.secondaryButton}`}
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={MAX_ANSWER_LEN}
                    value={formAnswer}
                    onFocus={() => setFocusedField('answer')}
                    onChange={(e) => setFormAnswer(e.target.value)}
                    placeholder="VD: 6"
                    className={`w-full rounded-lg border bg-black/35 px-3 py-2.5 font-mono text-sm outline-none ${
                      formDuplicateMatch
                        ? 'border-red-500 ring-2 ring-red-500/30'
                        : theme.panelBorder
                    } ${theme.textPrimary}`}
                  />
                </div>

                {formDuplicateMatch && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-400/50 bg-red-500/20 px-3 py-2 text-xs font-medium text-red-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                    <span>
                      Đáp án “{formDuplicateMatch.answer}” đã tồn tại ở câu “
                      {formDuplicateMatch.question}” trong chuyên đề{' '}
                      {TOPIC_MAP[formTopic].shortName}. Vui lòng nhập đáp án khác.
                    </span>
                  </div>
                )}
              </div>

              <div className={`flex justify-end gap-2 border-t border-white/10 px-5 py-3.5 ${theme.subPanelBg}`}>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditorPopupOpen(false);
                    setEditingId(null);
                  }}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold ${theme.secondaryButton}`}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={!canSubmitForm}
                  className={`rounded-lg px-5 py-2 text-xs transition-colors disabled:opacity-40 ${theme.primaryButton}`}
                >
                  {editingId ? 'Lưu thay đổi' : 'Lưu câu hỏi'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
