import { ClassId, ClassRoom, StudentItem } from '../types';

export const CLASS_IDS: ClassId[] = [
  '6-1',
  '6-2',
  '6-3',
  '6-4',
  '6-5',
  '6-6',
  '6-7',
  '6-8',
  '6-9',
];

const DEFAULT_ROSTERS: Record<ClassId, { note: string; names: [string, string, string, string, string] }> = {
  '6-1': {
    note: 'Đoàn kết – Tự tin – Học giỏi Toán 6',
    names: ['Minh Anh', 'Gia Bảo', 'Khánh Chi', 'Đức Duy', 'Gia Hân'],
  },
  '6-2': {
    note: 'Chăm ngoan – Bứt phá điểm thi đua',
    names: ['Hoàng Nam', 'Thảo Vy', 'Quốc Khánh', 'Ngọc Hân', 'Tuấn Kiệt'],
  },
  '6-3': {
    note: 'Tư duy nhanh – Ghép cặp chuẩn xác',
    names: ['Bảo Trâm', 'Anh Khoa', 'Phương Linh', 'Minh Khôi', 'Hà My'],
  },
  '6-4': {
    note: 'Học hết sức – Thi đấu hết mình',
    names: ['Hải Đăng', 'Thanh Trúc', 'Nhật Minh', 'Yến Nhi', 'Gia Huy'],
  },
  '6-5': {
    note: 'Vững kiến thức – Chắc tương lai',
    names: ['Thùy Dương', 'Trung Hiếu', 'Bảo Ngọc', 'Hoàng Long', 'Quỳnh Anh'],
  },
  '6-6': {
    note: 'Năng động – Sáng tạo – Chiến thắng',
    names: ['Khánh An', 'Việt Hoàng', 'Ngọc Diệp', 'Đăng Khoa', 'Tường Vy'],
  },
  '6-7': {
    note: 'Quyết tâm dẫn đầu bảng thi đua khối 6',
    names: ['Anh Thư', 'Minh Quân', 'Lan Anh', 'Thành Đạt', 'Nhã Uyên'],
  },
  '6-8': {
    note: 'Kỷ luật – Tập trung – Chinh phục Toán học',
    names: ['Quang Vinh', 'Hồng Nhung', 'Tiến Dũng', 'Mai Phương', 'Đình Phúc'],
  },
  '6-9': {
    note: 'Tự tin tỏa sáng trong từng lượt lật thẻ',
    names: ['Thiên Ân', 'Bích Ngọc', 'Mạnh Hùng', 'Khánh Linh', 'Trọng Nghĩa'],
  },
};

export function createDefaultClasses(): ClassRoom[] {
  return CLASS_IDS.map((id, idx) => {
    const num = idx + 1;
    const roster = DEFAULT_ROSTERS[id];
    const students: StudentItem[] = roster.names.map((name, sIdx) => ({
      id: `${id}_s${sIdx + 1}`,
      name,
      bonusPoints: 0,
      matchesWon: 0,
    }));

    return {
      id,
      name: `Lớp 6/${num}`,
      shortName: `6/${num}`,
      competitionPoints: 0,
      wins: 0,
      gamesPlayed: 0,
      note: roster.note,
      students,
    };
  });
}

export function getClassById(classes: ClassRoom[], id: ClassId): ClassRoom {
  return classes.find((c) => c.id === id) ?? classes[0] ?? createDefaultClasses()[0];
}

/**
 * Ensures all 9 classes (6/1 – 6/9) are always present in canonical order
 * and each class always contains exactly 5 valid student entries.
 */
export function normalizeClassList(raw: unknown): ClassRoom[] {
  const defaults = createDefaultClasses();
  if (!Array.isArray(raw)) return defaults;

  const byId = new Map<string, Partial<ClassRoom>>();
  for (const item of raw) {
    if (item && typeof item === 'object' && typeof (item as ClassRoom).id === 'string') {
      byId.set((item as ClassRoom).id, item as Partial<ClassRoom>);
    }
  }

  return defaults.map((fallback) => {
    const found = byId.get(fallback.id);
    if (!found) return fallback;

    const rawStudents = Array.isArray(found.students) ? found.students : [];
    const normalizedStudents: StudentItem[] = fallback.students.map((defStudent, i) => {
      const candidate = rawStudents[i] as Partial<StudentItem> | undefined;
      return {
        id:
          candidate && typeof candidate.id === 'string' && candidate.id.trim()
            ? candidate.id.trim().slice(0, 32)
            : defStudent.id,
        name:
          candidate && typeof candidate.name === 'string' && candidate.name.trim()
            ? candidate.name.trim().slice(0, 60)
            : defStudent.name,
        bonusPoints:
          candidate && typeof candidate.bonusPoints === 'number' && Number.isFinite(candidate.bonusPoints)
            ? Math.max(0, Math.min(100000, Math.round(candidate.bonusPoints)))
            : 0,
        matchesWon:
          candidate && typeof candidate.matchesWon === 'number' && Number.isFinite(candidate.matchesWon)
            ? Math.max(0, Math.min(100000, Math.round(candidate.matchesWon)))
            : 0,
      };
    });

    return {
      id: fallback.id,
      name:
        typeof found.name === 'string' && found.name.trim()
          ? found.name.trim().slice(0, 40)
          : fallback.name,
      shortName:
        typeof found.shortName === 'string' && found.shortName.trim()
          ? found.shortName.trim().slice(0, 16)
          : fallback.shortName,
      competitionPoints:
        typeof found.competitionPoints === 'number' && Number.isFinite(found.competitionPoints)
          ? Math.max(0, Math.min(100000, Math.round(found.competitionPoints)))
          : 0,
      wins:
        typeof found.wins === 'number' && Number.isFinite(found.wins)
          ? Math.max(0, Math.min(100000, Math.round(found.wins)))
          : 0,
      gamesPlayed:
        typeof found.gamesPlayed === 'number' && Number.isFinite(found.gamesPlayed)
          ? Math.max(0, Math.min(100000, Math.round(found.gamesPlayed)))
          : 0,
      note:
        typeof found.note === 'string'
          ? found.note.trim().slice(0, 160)
          : fallback.note,
      students: normalizedStudents,
    };
  });
}
