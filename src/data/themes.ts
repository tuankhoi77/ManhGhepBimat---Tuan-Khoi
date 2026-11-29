import { ThemeId } from '../types';

export type ThemeIconKey = 'chalkboard' | 'waves' | 'sparkles' | 'book' | 'aurora';

export interface AppTheme {
  id: ThemeId;
  name: string;
  shortName: string;
  toneLabel: string;
  description: string;
  iconKey: ThemeIconKey;
  pageBgHex: string;
  pageBgClass: string;
  headerBg: string;
  panelBg: string;
  panelBorder: string;
  subPanelBg: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentText: string;
  accentSoftBg: string;
  accentBorder: string;
  primaryButton: string;
  secondaryButton: string;
  activeTab: string;
  inactiveTab: string;
  /** Harmonious multi-shade tile palette for face-down board cards */
  tileShades: string[];
  /** Festive firework palette matching the theme */
  fireworkColors: string[];
  questionCardBg: string;
  questionCardBorder: string;
  questionCardLabel: string;
  questionCardText: string;
  answerCardBg: string;
  answerCardBorder: string;
  answerCardLabel: string;
  answerCardText: string;
  selectedRing: string;
  scoreboardBorder: string;
  teamAActive: string;
  teamBActive: string;
  toggleOn: string;
  focusRing: string;
}

export const THEMES: Record<ThemeId, AppTheme> = {
  chalkboard: {
    id: 'chalkboard',
    name: 'Bảng Đen Phấn Trắng',
    shortName: 'Bảng Đen',
    toneLabel: 'Tông Xanh Lục Bảo',
    description: 'Nền bảng xanh rêu đậm, mảnh ghép đa sắc độ lục bảo hài hòa.',
    iconKey: 'chalkboard',
    pageBgHex: '#0b221a',
    pageBgClass:
      'bg-[#0b221a] bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.18),_transparent_60%)]',
    headerBg: 'bg-[#081a14]/92 border-emerald-500/25',
    panelBg: 'bg-[#102c22]/95',
    panelBorder: 'border-emerald-500/25',
    subPanelBg: 'bg-[#091d16]',
    textPrimary: 'text-emerald-50',
    textSecondary: 'text-emerald-100/85',
    textMuted: 'text-emerald-300/70',
    accentText: 'text-emerald-300',
    accentSoftBg: 'bg-emerald-500/15',
    accentBorder: 'border-emerald-400/50',
    primaryButton:
      'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow-sm shadow-emerald-500/25',
    secondaryButton:
      'bg-[#13382b] hover:bg-[#194a39] text-emerald-100 border border-emerald-400/30',
    activeTab: 'bg-emerald-500 text-slate-950 font-bold shadow-sm',
    inactiveTab: 'text-emerald-200 hover:text-white hover:bg-white/5',
    tileShades: ['#0f766e', '#059669', '#10b981', '#14b8a6', '#047857', '#22c55e'],
    fireworkColors: ['#10b981', '#34d399', '#22c55e', '#facc15', '#ffffff', '#2dd4bf'],
    questionCardBg: 'bg-white',
    questionCardBorder: 'border-emerald-200',
    questionCardLabel: 'text-slate-600',
    questionCardText: 'text-slate-900',
    answerCardBg: 'bg-[#ECFDF5]',
    answerCardBorder: 'border-emerald-500',
    answerCardLabel: 'text-emerald-800',
    answerCardText: 'text-emerald-950',
    selectedRing: 'ring-2 ring-emerald-300 ring-offset-2 ring-offset-[#0b221a]',
    scoreboardBorder: 'border-emerald-500/30',
    teamAActive: 'border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-400/40',
    teamBActive: 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/40',
    toggleOn: 'bg-emerald-500',
    focusRing: 'focus-visible:ring-emerald-400',
  },

  ocean: {
    id: 'ocean',
    name: 'Đại Dương Sâu Thẳm',
    shortName: 'Đại Dương',
    toneLabel: 'Tông Xanh Biển',
    description: 'Nền xanh biển sâu, mảnh ghép xanh dương và ngọc lam sống động.',
    iconKey: 'waves',
    pageBgHex: '#07192e',
    pageBgClass:
      'bg-[#07192e] bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.18),_transparent_60%)]',
    headerBg: 'bg-[#051324]/92 border-sky-500/25',
    panelBg: 'bg-[#0b2340]/95',
    panelBorder: 'border-sky-500/25',
    subPanelBg: 'bg-[#061629]',
    textPrimary: 'text-sky-50',
    textSecondary: 'text-sky-100/85',
    textMuted: 'text-sky-300/70',
    accentText: 'text-sky-300',
    accentSoftBg: 'bg-sky-500/15',
    accentBorder: 'border-sky-400/50',
    primaryButton:
      'bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold shadow-sm shadow-sky-500/25',
    secondaryButton:
      'bg-[#103057] hover:bg-[#163f70] text-sky-100 border border-sky-400/30',
    activeTab: 'bg-sky-400 text-slate-950 font-bold shadow-sm',
    inactiveTab: 'text-sky-200 hover:text-white hover:bg-white/5',
    tileShades: ['#0284c7', '#0369a1', '#06b6d4', '#2563eb', '#0ea5e9', '#1d4ed8'],
    fireworkColors: ['#38bdf8', '#06b6d4', '#60a5fa', '#facc15', '#ffffff', '#22d3ee'],
    questionCardBg: 'bg-white',
    questionCardBorder: 'border-sky-200',
    questionCardLabel: 'text-slate-600',
    questionCardText: 'text-slate-900',
    answerCardBg: 'bg-[#F0F9FF]',
    answerCardBorder: 'border-sky-500',
    answerCardLabel: 'text-sky-800',
    answerCardText: 'text-sky-950',
    selectedRing: 'ring-2 ring-sky-300 ring-offset-2 ring-offset-[#07192e]',
    scoreboardBorder: 'border-sky-500/30',
    teamAActive: 'border-sky-400 bg-sky-500/20 ring-2 ring-sky-400/40',
    teamBActive: 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/40',
    toggleOn: 'bg-sky-400',
    focusRing: 'focus-visible:ring-sky-400',
  },

  cosmos: {
    id: 'cosmos',
    name: 'Không Gian Vũ Trụ',
    shortName: 'Vũ Trụ',
    toneLabel: 'Tông Tím Huyền Bí',
    description: 'Nền tím đêm sâu thẳm, mảnh ghép tím chàm và hồng tím rực rỡ.',
    iconKey: 'sparkles',
    pageBgHex: '#140b29',
    pageBgClass:
      'bg-[#140b29] bg-[radial-gradient(ellipse_at_top,_rgba(168,85,247,0.22),_transparent_60%)]',
    headerBg: 'bg-[#100821]/92 border-purple-500/25',
    panelBg: 'bg-[#1e113d]/95',
    panelBorder: 'border-purple-500/30',
    subPanelBg: 'bg-[#130a27]',
    textPrimary: 'text-purple-50',
    textSecondary: 'text-purple-100/85',
    textMuted: 'text-purple-300/70',
    accentText: 'text-fuchsia-300',
    accentSoftBg: 'bg-purple-500/20',
    accentBorder: 'border-fuchsia-400/50',
    primaryButton:
      'bg-fuchsia-500 hover:bg-fuchsia-400 text-white font-bold shadow-sm shadow-fuchsia-500/30',
    secondaryButton:
      'bg-[#2b1857] hover:bg-[#38216e] text-purple-100 border border-purple-400/30',
    activeTab: 'bg-fuchsia-500 text-white font-bold shadow-sm',
    inactiveTab: 'text-purple-200 hover:text-white hover:bg-white/5',
    tileShades: ['#7e22ce', '#6d28d9', '#9333ea', '#a855f7', '#c026d3', '#7c3aed'],
    fireworkColors: ['#c084fc', '#e879f9', '#a855f7', '#facc15', '#ffffff', '#f472b6'],
    questionCardBg: 'bg-white',
    questionCardBorder: 'border-purple-200',
    questionCardLabel: 'text-purple-700/80',
    questionCardText: 'text-slate-900',
    answerCardBg: 'bg-[#FAF5FF]',
    answerCardBorder: 'border-purple-500',
    answerCardLabel: 'text-purple-800',
    answerCardText: 'text-purple-950',
    selectedRing: 'ring-2 ring-fuchsia-300 ring-offset-2 ring-offset-[#140b29]',
    scoreboardBorder: 'border-purple-500/35',
    teamAActive: 'border-fuchsia-400 bg-fuchsia-500/20 ring-2 ring-fuchsia-400/40',
    teamBActive: 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/40',
    toggleOn: 'bg-fuchsia-500',
    focusRing: 'focus-visible:ring-fuchsia-400',
  },

  library: {
    id: 'library',
    name: 'Thư Viện Cổ Điển',
    shortName: 'Thư Viện',
    toneLabel: 'Tông Vàng Cam Ấm',
    description: 'Nền nâu gỗ trầm ấm, mảnh ghép hổ phách và vàng đồng sang trọng.',
    iconKey: 'book',
    pageBgHex: '#21130d',
    pageBgClass:
      'bg-[#21130d] bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.18),_transparent_60%)]',
    headerBg: 'bg-[#1a0f0a]/92 border-amber-500/25',
    panelBg: 'bg-[#2d1a12]/95',
    panelBorder: 'border-amber-500/25',
    subPanelBg: 'bg-[#1c100b]',
    textPrimary: 'text-amber-50',
    textSecondary: 'text-amber-100/85',
    textMuted: 'text-amber-300/70',
    accentText: 'text-amber-300',
    accentSoftBg: 'bg-amber-500/15',
    accentBorder: 'border-amber-400/50',
    primaryButton:
      'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold shadow-sm shadow-amber-500/25',
    secondaryButton:
      'bg-[#3e2418] hover:bg-[#523020] text-amber-100 border border-amber-400/30',
    activeTab: 'bg-amber-500 text-slate-950 font-bold shadow-sm',
    inactiveTab: 'text-amber-200 hover:text-white hover:bg-white/5',
    tileShades: ['#d97706', '#b45309', '#ea580c', '#f59e0b', '#c2410c', '#d95d16'],
    fireworkColors: ['#f59e0b', '#fb923c', '#facc15', '#f43f5e', '#ffffff', '#fde047'],
    questionCardBg: 'bg-white',
    questionCardBorder: 'border-amber-200',
    questionCardLabel: 'text-amber-900/70',
    questionCardText: 'text-slate-900',
    answerCardBg: 'bg-[#FFFBEB]',
    answerCardBorder: 'border-amber-500',
    answerCardLabel: 'text-amber-800',
    answerCardText: 'text-amber-950',
    selectedRing: 'ring-2 ring-amber-300 ring-offset-2 ring-offset-[#21130d]',
    scoreboardBorder: 'border-amber-500/30',
    teamAActive: 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/40',
    teamBActive: 'border-rose-400 bg-rose-500/20 ring-2 ring-rose-400/40',
    toggleOn: 'bg-amber-500',
    focusRing: 'focus-visible:ring-amber-400',
  },

  aurora: {
    id: 'aurora',
    name: 'Bầu Trời Cực Quang',
    shortName: 'Cực Quang',
    toneLabel: 'Tông Xanh Lục - Lam',
    description: 'Nền đêm cực quang, mảnh ghép xen kẽ ngọc bích và xanh lam sáng.',
    iconKey: 'aurora',
    pageBgHex: '#061a23',
    pageBgClass:
      'bg-[#061a23] bg-[radial-gradient(ellipse_at_top,_rgba(45,212,191,0.18),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(56,189,248,0.14),_transparent_55%)]',
    headerBg: 'bg-[#04141b]/92 border-teal-400/25',
    panelBg: 'bg-[#0a2531]/95',
    panelBorder: 'border-teal-400/25',
    subPanelBg: 'bg-[#05171f]',
    textPrimary: 'text-teal-50',
    textSecondary: 'text-cyan-100/85',
    textMuted: 'text-teal-300/70',
    accentText: 'text-teal-300',
    accentSoftBg: 'bg-teal-400/15',
    accentBorder: 'border-teal-400/50',
    primaryButton:
      'bg-gradient-to-r from-teal-400 to-sky-400 hover:from-teal-300 hover:to-sky-300 text-slate-950 font-bold shadow-sm shadow-teal-500/25',
    secondaryButton:
      'bg-[#0f3445] hover:bg-[#15455c] text-teal-100 border border-teal-400/30',
    activeTab:
      'bg-gradient-to-r from-teal-400 to-sky-400 text-slate-950 font-bold shadow-sm',
    inactiveTab: 'text-teal-200 hover:text-white hover:bg-white/5',
    tileShades: ['#0d9488', '#0891b2', '#10b981', '#0284c7', '#14b8a6', '#0ea5e9'],
    fireworkColors: ['#2dd4bf', '#38bdf8', '#34d399', '#a7f3d0', '#facc15', '#ffffff'],
    questionCardBg: 'bg-white',
    questionCardBorder: 'border-teal-200',
    questionCardLabel: 'text-slate-600',
    questionCardText: 'text-slate-900',
    answerCardBg: 'bg-[#F0FDFA]',
    answerCardBorder: 'border-teal-500',
    answerCardLabel: 'text-teal-800',
    answerCardText: 'text-teal-950',
    selectedRing: 'ring-2 ring-teal-300 ring-offset-2 ring-offset-[#061a23]',
    scoreboardBorder: 'border-teal-400/30',
    teamAActive: 'border-teal-400 bg-teal-500/20 ring-2 ring-teal-400/40',
    teamBActive: 'border-sky-400 bg-sky-500/20 ring-2 ring-sky-400/40',
    toggleOn: 'bg-teal-400',
    focusRing: 'focus-visible:ring-teal-400',
  },
};

export const THEME_LIST: AppTheme[] = [
  THEMES.chalkboard,
  THEMES.ocean,
  THEMES.cosmos,
  THEMES.library,
  THEMES.aurora,
];

/**
 * Compute a harmonious shade index from `theme.tileShades` so adjacent horizontal
 * and vertical tiles always vary in shade across 4, 5, and 6 column grids.
 */
export function getTileShadeHex(
  theme: AppTheme,
  slotNumber: number,
  columnsHint: number
): string {
  const shades = theme.tileShades;
  const zeroIdx = Math.max(0, slotNumber - 1);
  const row = Math.floor(zeroIdx / Math.max(1, columnsHint));
  const col = zeroIdx % Math.max(1, columnsHint);
  const colorIndex = (col + row * 2) % shades.length;
  return shades[colorIndex];
}
