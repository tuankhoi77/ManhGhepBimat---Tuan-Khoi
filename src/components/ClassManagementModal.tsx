import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  GraduationCap,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { AppTheme } from '../data/themes';
import { ClassId, ClassRoom } from '../types';

interface ClassManagementModalProps {
  theme: AppTheme;
  classes: ClassRoom[];
  initialClassId: ClassId;
  initialTab?: 'leaderboard' | 'manage';
  onClose: () => void;
  onSaveClass: (updatedClass: ClassRoom) => void;
  onResetAllScores: () => void;
  onRestoreDefaults: () => void;
}

export const ClassManagementModal: React.FC<ClassManagementModalProps> = ({
  theme,
  classes,
  initialClassId,
  initialTab = 'leaderboard',
  onClose,
  onSaveClass,
  onResetAllScores,
  onRestoreDefaults,
}) => {
  const [activeTab, setActiveTab] = useState<'leaderboard' | 'manage'>(initialTab);
  const [selectedClassId, setSelectedClassId] = useState<ClassId>(initialClassId);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'reset-all' | 'restore' | null>(null);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? classes[0],
    [classes, selectedClassId]
  );

  // Local editable draft for the selected class
  const [draftNote, setDraftNote] = useState(selectedClass.note);
  const [draftStudentNames, setDraftStudentNames] = useState<string[]>(
    selectedClass.students.map((s) => s.name)
  );

  useEffect(() => {
    setDraftNote(selectedClass.note);
    setDraftStudentNames(selectedClass.students.map((s) => s.name));
  }, [selectedClass.id, selectedClass.note, selectedClass.students]);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  // Ranked 9-class competition leaderboard (6/1 – 6/9)
  const rankedClasses = useMemo(() => {
    return [...classes].sort((a, b) => {
      if (b.competitionPoints !== a.competitionPoints) {
        return b.competitionPoints - a.competitionPoints;
      }
      if (b.wins !== a.wins) {
        return b.wins - a.wins;
      }
      const aStudentPts = a.students.reduce((sum, s) => sum + s.bonusPoints, 0);
      const bStudentPts = b.students.reduce((sum, s) => sum + s.bonusPoints, 0);
      if (bStudentPts !== aStudentPts) return bStudentPts - aStudentPts;
      return a.id.localeCompare(b.id);
    });
  }, [classes]);

  const handleAdjustCompetitionPoints = (targetClass: ClassRoom, delta: number) => {
    const nextPoints = Math.max(0, Math.min(100000, targetClass.competitionPoints + delta));
    onSaveClass({
      ...targetClass,
      competitionPoints: nextPoints,
    });
    showFeedback(
      `${delta > 0 ? `+${delta}` : delta} điểm thi đua cho ${targetClass.name} (hiện tại: ${nextPoints} điểm).`
    );
  };

  const handleAdjustStudentBonus = (studentIndex: number, delta: number) => {
    const updatedStudents = selectedClass.students.map((s, idx) =>
      idx === studentIndex
        ? {
            ...s,
            bonusPoints: Math.max(0, Math.min(100000, s.bonusPoints + delta)),
          }
        : s
    );
    onSaveClass({
      ...selectedClass,
      students: updatedStudents,
    });
    const targetName = updatedStudents[studentIndex].name;
    showFeedback(
      `${delta > 0 ? `+${delta}` : delta} điểm thưởng cho ${targetName} (${selectedClass.name}).`
    );
  };

  const handleSaveClassDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedStudents = selectedClass.students.map((s, idx) => ({
      ...s,
      name: draftStudentNames[idx]?.trim().slice(0, 60) || `Học sinh ${idx + 1}`,
    }));
    onSaveClass({
      ...selectedClass,
      note: draftNote.trim().slice(0, 160),
      students: updatedStudents,
    });
    showFeedback(`Đã lưu thông tin và danh sách 5 học sinh của ${selectedClass.name}.`);
  };

  const handleResetSingleClass = () => {
    onSaveClass({
      ...selectedClass,
      competitionPoints: 0,
      wins: 0,
      gamesPlayed: 0,
      students: selectedClass.students.map((s) => ({
        ...s,
        bonusPoints: 0,
        matchesWon: 0,
      })),
    });
    showFeedback(`Đã đặt lại toàn bộ điểm thi đua và điểm học sinh của ${selectedClass.name}.`);
  };

  const selectedClassStudentTotal = selectedClass.students.reduce(
    (sum, s) => sum + s.bonusPoints,
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="class-management-title"
    >
      <div
        className={`flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${theme.panelBg} ${theme.panelBorder}`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl border ${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText}`}
            >
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="class-management-title"
                className={`text-base sm:text-lg font-extrabold tracking-tight ${theme.textPrimary}`}
              >
                Quản lý Lớp học & Điểm Thi Đua (6/1 – 6/9)
              </h2>
              <p className={`mt-0.5 text-xs ${theme.textMuted}`}>
                9 lớp khối 6 · 5 học sinh mỗi lớp · Người cao điểm nhất ván +2 điểm thưởng · Lớp
                thắng đối kháng +2 điểm thi đua
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng quản lý lớp"
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-white/10 ${theme.textSecondary}`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3 sm:px-6 ${theme.subPanelBg}`}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('leaderboard')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                activeTab === 'leaderboard' ? theme.activeTab : theme.inactiveTab
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              Bảng điểm thi đua (6/1 – 6/9)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('manage')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                activeTab === 'manage' ? theme.activeTab : theme.inactiveTab
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Quản lý chi tiết {selectedClass.name}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {confirmAction ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-xs">
                <span className="text-amber-200">
                  {confirmAction === 'reset-all'
                    ? 'Xóa điểm thi đua 9 lớp?'
                    : 'Khôi phục tên & điểm gốc?'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmAction === 'reset-all') {
                      onResetAllScores();
                      showFeedback('Đã đặt lại điểm thi đua và điểm thưởng của cả 9 lớp.');
                    } else {
                      onRestoreDefaults();
                      showFeedback('Đã khôi phục danh sách mặc định 9 lớp (6/1 – 6/9).');
                    }
                    setConfirmAction(null);
                  }}
                  className="rounded bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                >
                  Xác nhận
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="px-1 text-[11px] text-amber-200 hover:text-white"
                >
                  Hủy
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmAction('reset-all')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${theme.secondaryButton}`}
                >
                  <RotateCcw className="h-3 w-3" />
                  Đặt lại điểm 9 lớp
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('restore')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${theme.secondaryButton}`}
                >
                  Khôi phục gốc
                </button>
              </>
            )}
          </div>
        </div>

        {/* Feedback */}
        {feedback && (
          <div className="flex items-center gap-2 border-b border-emerald-500/30 bg-emerald-500/15 px-6 py-2 text-xs font-medium text-emerald-200">
            <Check className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {activeTab === 'leaderboard' ? (
            <div className="space-y-2.5">
              {rankedClasses.map((cls, rankIdx) => {
                const totalStudentPoints = cls.students.reduce(
                  (sum, s) => sum + s.bonusPoints,
                  0
                );
                const topStudent = [...cls.students].sort(
                  (a, b) => b.bonusPoints - a.bonusPoints
                )[0];

                return (
                  <div
                    key={cls.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                      rankIdx === 0 && cls.competitionPoints > 0
                        ? `${theme.accentSoftBg} ${theme.accentBorder}`
                        : `${theme.subPanelBg} ${theme.panelBorder}`
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-[200px] flex-1">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-black ${
                          rankIdx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : rankIdx === 1
                              ? 'bg-slate-300 text-slate-950'
                              : rankIdx === 2
                                ? 'bg-amber-700 text-amber-50'
                                : 'bg-white/10 text-white/70'
                        }`}
                      >
                        #{rankIdx + 1}
                      </span>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-sm sm:text-base font-extrabold ${theme.textPrimary}`}>
                            {cls.name}
                          </span>
                          <span className={`text-[11px] tabular-nums ${theme.textMuted}`}>
                            · Thắng {cls.wins} trận · {cls.gamesPlayed} ván
                          </span>
                        </div>
                        <div className={`mt-0.5 truncate text-[11px] ${theme.textSecondary}`}>
                          5 HS: {cls.students.map((s) => s.name).join(', ')}
                          {topStudent && topStudent.bonusPoints > 0 && (
                            <span className="ml-1.5 font-semibold text-amber-300">
                              (Nổi bật: {topStudent.name} +{topStudent.bonusPoints}đ)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Competition Points & Quick Controls */}
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-right">
                        <div className={`text-[10px] font-semibold ${theme.textMuted}`}>
                          Điểm thi đua
                        </div>
                        <div className={`font-mono text-xl font-black tabular-nums ${theme.accentText}`}>
                          {cls.competitionPoints}
                          <span className={`ml-1 text-[11px] font-semibold ${theme.textMuted}`}>
                            đ (HS: {totalStudentPoints}đ)
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleAdjustCompetitionPoints(cls, -1)}
                          title="Trừ 1 điểm thi đua"
                          className={`flex h-8 w-8 items-center justify-center rounded-lg ${theme.secondaryButton}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustCompetitionPoints(cls, 1)}
                          title="Cộng 1 điểm thi đua"
                          className={`flex h-8 items-center justify-center rounded-lg px-2 text-xs font-bold ${theme.secondaryButton}`}
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustCompetitionPoints(cls, 2)}
                          title="Cộng 2 điểm thi đua"
                          className={`flex h-8 items-center justify-center rounded-lg px-2 text-xs font-bold ${theme.primaryButton}`}
                        >
                          +2
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedClassId(cls.id);
                          setActiveTab('manage');
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${theme.secondaryButton}`}
                      >
                        Quản lý
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Class Switcher Bar: 6/1 – 6/9 */}
              <div className="flex flex-wrap items-center gap-1.5">
                {classes.map((cls) => {
                  const active = cls.id === selectedClass.id;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setSelectedClassId(cls.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors tabular-nums ${
                        active
                          ? `${theme.activeTab} border-transparent`
                          : `${theme.subPanelBg} ${theme.panelBorder} ${theme.textSecondary} hover:border-white/35`
                      }`}
                    >
                      {cls.shortName} ({cls.competitionPoints}đ)
                    </button>
                  );
                })}
              </div>

              {/* Selected Class Overview Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className={`rounded-xl border p-4 ${theme.subPanelBg} ${theme.panelBorder}`}>
                  <div className={`text-xs font-semibold ${theme.textMuted}`}>
                    Điểm thi đua {selectedClass.name}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className={`font-mono text-2xl font-black tabular-nums ${theme.accentText}`}>
                      {selectedClass.competitionPoints} điểm
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleAdjustCompetitionPoints(selectedClass, -1)}
                        className={`flex h-7 w-7 items-center justify-center rounded-md ${theme.secondaryButton}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustCompetitionPoints(selectedClass, 2)}
                        className={`flex h-7 items-center justify-center rounded-md px-2 text-xs font-bold ${theme.primaryButton}`}
                      >
                        +2
                      </button>
                    </div>
                  </div>
                </div>

                <div className={`rounded-xl border p-4 ${theme.subPanelBg} ${theme.panelBorder}`}>
                  <div className={`text-xs font-semibold ${theme.textMuted}`}>
                    Thành tích đối kháng liên lớp
                  </div>
                  <div className={`mt-1.5 font-mono text-2xl font-black tabular-nums ${theme.textPrimary}`}>
                    {selectedClass.wins} thắng
                    <span className={`ml-1.5 text-xs font-semibold ${theme.textMuted}`}>
                      / {selectedClass.gamesPlayed} ván
                    </span>
                  </div>
                </div>

                <div className={`rounded-xl border p-4 ${theme.subPanelBg} ${theme.panelBorder}`}>
                  <div className={`text-xs font-semibold ${theme.textMuted}`}>
                    Tổng điểm thưởng 5 học sinh
                  </div>
                  <div className="mt-1.5 font-mono text-2xl font-black text-amber-300 tabular-nums">
                    {selectedClassStudentTotal} điểm
                  </div>
                </div>
              </div>

              {/* Edit Form: Class Motto + 5 Students Roster */}
              <form onSubmit={handleSaveClassDetails} className="space-y-4">
                <div>
                  <label className={`mb-1.5 block text-xs font-bold ${theme.textSecondary}`}>
                    Khẩu hiệu / Ghi chú quản lý {selectedClass.name}
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="Nhập khẩu hiệu thi đua hoặc ghi chú lớp..."
                    className={`w-full rounded-xl border bg-black/25 px-3.5 py-2.5 text-xs sm:text-sm outline-none ${theme.panelBorder} ${theme.textPrimary}`}
                  />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className={`text-xs font-bold ${theme.textSecondary}`}>
                      Danh sách 5 học sinh thi đấu của {selectedClass.name}
                    </label>
                    <span className={`text-[11px] ${theme.textMuted}`}>
                      Người kiếm nhiều cặp nhất ván được tự động cộng +2 điểm
                    </span>
                  </div>

                  <div className="space-y-2">
                    {selectedClass.students.map((student, idx) => (
                      <div
                        key={student.id}
                        className={`flex flex-wrap items-center gap-3 rounded-xl border px-3.5 py-2.5 ${theme.subPanelBg} ${theme.panelBorder}`}
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-black ${theme.accentSoftBg} ${theme.accentText}`}
                        >
                          {idx + 1}
                        </span>

                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={draftStudentNames[idx] ?? student.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraftStudentNames((prev) =>
                              prev.map((n, i) => (i === idx ? val : n))
                            );
                          }}
                          aria-label={`Tên học sinh số ${idx + 1}`}
                          className={`min-w-[160px] flex-1 rounded-lg border bg-black/25 px-3 py-1.5 text-xs sm:text-sm font-semibold outline-none ${theme.panelBorder} ${theme.textPrimary}`}
                        />

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right font-mono text-xs tabular-nums">
                            <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                              <Award className="h-3.5 w-3.5" />
                              {student.bonusPoints} điểm
                            </span>
                            <div className={`text-[10px] ${theme.textMuted}`}>
                              Đã ghép {student.matchesWon} cặp
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleAdjustStudentBonus(idx, -1)}
                              title="Trừ 1 điểm"
                              className={`flex h-7 w-7 items-center justify-center rounded-md ${theme.secondaryButton}`}
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdjustStudentBonus(idx, 2)}
                              title="Thưởng +2 điểm"
                              className={`flex h-7 items-center justify-center gap-0.5 rounded-md px-2 text-[11px] font-bold ${theme.primaryButton}`}
                            >
                              <Plus className="h-3 w-3" />2
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
                  <button
                    type="button"
                    onClick={handleResetSingleClass}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Đặt lại điểm {selectedClass.name}
                  </button>

                  <button
                    type="submit"
                    className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs sm:text-sm ${theme.primaryButton}`}
                  >
                    <Save className="h-4 w-4" />
                    Lưu thay đổi {selectedClass.name}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
