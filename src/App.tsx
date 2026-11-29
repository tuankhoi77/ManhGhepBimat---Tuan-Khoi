import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  Award,
  BookMarked,
  BookOpen,
  Check,
  ChevronDown,
  Cloud,
  Download,
  GitBranch,
  GraduationCap,
  Hash,
  HelpCircle,
  Lightbulb,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Play,
  Presentation,
  Rainbow,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { ClassManagementModal } from './components/ClassManagementModal';
import { GameBoard } from './components/GameBoard';
import { GitHubConnectModal, GitHubUserInfo } from './components/GitHubConnectModal';
import { QuestionBankModal } from './components/QuestionBankModal';
import { RulesModal } from './components/RulesModal';
import { TopicPrepareModal } from './components/TopicPrepareModal';
import { VictoryModal } from './components/VictoryModal';
import { getClassById } from './data/classes';
import {
  buildUniqueGameBoard,
  fisherYatesShuffle,
  TOPIC_MAP,
  TOPICS,
} from './data/questionBank';
import { THEME_LIST, ThemeIconKey, THEMES } from './data/themes';
import { auth, googleProvider } from './firebase';
import {
  createUserQuestionInCloud,
  deleteUserQuestionInCloud,
  ensureUserProfile,
  savePersonalRecordToCloud,
  subscribeUserClasses,
  subscribeUserQuestions,
  subscribeUserRecords,
  syncAllClassesToCloud,
  syncQuestionBankToCloud,
  updateUserPreferencesInCloud,
  updateUserQuestionInCloud,
  upsertClassRoomInCloud,
} from './services/firebaseSync';
import {
  AppView,
  BOARD_SIZE_CONFIGS,
  BoardSize,
  ClassId,
  ClassRoom,
  GameCard,
  GameMode,
  MatchPlayerStat,
  PersonalRecord,
  QuestionItem,
  TeamId,
  TeamStats,
  ThemeId,
  TopicFilterId,
} from './types';
import { fxEngine } from './utils/fireworksAndSound';
import {
  formatDuration,
  getRecordKey,
  loadClasses,
  loadMutedPreference,
  loadQuestionBank,
  loadRecords,
  loadThemePreference,
  resetClassesStorage,
  resetQuestionBankStorage,
  saveClasses,
  saveMutedPreference,
  savePersonalRecordIfBest,
  saveQuestionBank,
  saveThemePreference,
} from './utils/storage';

const MISMATCH_HOLD_MS = 2300;
const MATCH_CELEBRATE_MS = 420;
const MISTAKES_FOR_HINT = 5;
const HINT_LIFETIME_TURNS = 3;

function createInitialTeams(classA: ClassRoom, classB: ClassRoom): { A: TeamStats; B: TeamStats } {
  return {
    A: {
      classId: classA.id,
      name: classA.name,
      shortName: classA.shortName,
      score: 0,
      attempts: 0,
      streak: 0,
      bestStreak: 0,
    },
    B: {
      classId: classB.id,
      name: classB.name,
      shortName: classB.shortName,
      score: 0,
      attempts: 0,
      streak: 0,
      bestStreak: 0,
    },
  };
}

function createMatchPlayersForClass(cls: ClassRoom): MatchPlayerStat[] {
  return cls.students.map((s) => ({
    studentId: s.id,
    classId: cls.id,
    classShortName: cls.shortName,
    name: s.name,
    score: 0,
    attempts: 0,
    streak: 0,
    bestStreak: 0,
  }));
}

function renderThemeIcon(iconKey: ThemeIconKey, className = 'h-4 w-4') {
  switch (iconKey) {
    case 'chalkboard':
      return <Presentation className={className} aria-hidden="true" />;
    case 'waves':
      return <Waves className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'book':
      return <BookMarked className={className} aria-hidden="true" />;
    case 'aurora':
      return <Rainbow className={className} aria-hidden="true" />;
  }
}

/**
 * Decrement hintTurnsLeft (3 → 2 → 1 → 0) on all unmatched cards that currently have an active hint.
 * Cards whose counter reaches 0 automatically flip back face-down.
 */
function decrementActiveHints(
  list: GameCard[],
  skipUids?: Set<string>
): { updated: GameCard[]; expiredCount: number } {
  let expiredCount = 0;
  const updated = list.map((c) => {
    if (c.isMatched || c.isMatching || c.hintTurnsLeft <= 0) return c;
    if (skipUids && skipUids.has(c.uid)) return c;

    const nextTurns = c.hintTurnsLeft - 1;
    if (nextTurns <= 0) {
      expiredCount += 1;
      return {
        ...c,
        hintTurnsLeft: 0,
        isFlipped: false,
        isSelected: false,
        isMismatched: false,
      };
    }
    return {
      ...c,
      hintTurnsLeft: nextTurns,
      isFlipped: true,
    };
  });

  return { updated, expiredCount };
}

export default function App() {
  // Persistent State (localStorage + live Firebase Firestore sync when signed in)
  const [questions, setQuestions] = useState<QuestionItem[]>(() => loadQuestionBank());
  const [classes, setClasses] = useState<ClassRoom[]>(() => loadClasses());
  const [themeId, setThemeId] = useState<ThemeId>(() => loadThemePreference());
  const [records, setRecords] = useState<Record<string, PersonalRecord>>(() => loadRecords());
  const [isMuted, setIsMuted] = useState<boolean>(() => {
    const initial = loadMutedPreference();
    fxEngine.setMuted(initial);
    return initial;
  });

  // Firebase Auth & Cloud Sync State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const cloudQuestionIdsRef = useRef<string[]>([]);
  const cloudClassIdsRef = useRef<string[]>([]);
  const hasSeededCloudRef = useRef<boolean>(false);
  const hasSeededClassesRef = useRef<boolean>(false);
  const questionsRef = useRef<QuestionItem[]>(questions);
  questionsRef.current = questions;
  const classesRef = useRef<ClassRoom[]>(classes);
  classesRef.current = classes;

  const theme = THEMES[themeId];

  // View & Modals
  const [view, setView] = useState<AppView>('lobby');
  const [lobbyTab, setLobbyTab] = useState<'play' | 'classes'>('play');
  const [prepareTopicId, setPrepareTopicId] = useState<TopicFilterId | null>(null);
  const [isClassModalOpen, setIsClassModalOpen] = useState<boolean>(false);
  const [classModalInitialTab, setClassModalInitialTab] = useState<'leaderboard' | 'manage'>(
    'leaderboard'
  );
  const [manageClassId, setManageClassId] = useState<ClassId>('6-1');
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState<boolean>(false);
  const [isBankModalOpen, setIsBankModalOpen] = useState<boolean>(false);
  const [isGitHubModalOpen, setIsGitHubModalOpen] = useState<boolean>(false);
  const [githubUser, setGithubUser] = useState<GitHubUserInfo | null>(null);
  const [isRulesOpen, setIsRulesOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Main Menu Selection & Class Setup
  const [selectedLobbyTopic, setSelectedLobbyTopic] = useState<TopicFilterId | null>(null);
  const [lastTopicId, setLastTopicId] = useState<TopicFilterId>('all');
  const [customPickedQuestions, setCustomPickedQuestions] = useState<QuestionItem[] | null>(null);
  const [boardSize, setBoardSize] = useState<BoardSize>(20);
  const [gameMode, setGameMode] = useState<GameMode>('solo');
  const [activeClassId, setActiveClassId] = useState<ClassId>('6-1');
  const [teamAClassId, setTeamAClassId] = useState<ClassId>('6-1');
  const [teamBClassId, setTeamBClassId] = useState<ClassId>('6-7');
  const [showSlotNumbers, setShowSlotNumbers] = useState<boolean>(true);

  // Active Game State
  const [cards, setCards] = useState<GameCard[]>([]);
  const [activeQuestions, setActiveQuestions] = useState<QuestionItem[]>([]);
  const [activeBoardSize, setActiveBoardSize] = useState<BoardSize>(20);
  const [activeScopeTitle, setActiveScopeTitle] = useState<string>('');
  const [activeScopeId, setActiveScopeId] = useState<string>('all');
  const [selectedCards, setSelectedCards] = useState<GameCard[]>([]);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [matchedPairsCount, setMatchedPairsCount] = useState<number>(0);
  const [soloMoves, setSoloMoves] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [consecutiveMistakes, setConsecutiveMistakes] = useState<number>(0);
  const [totalHintsTriggered, setTotalHintsTriggered] = useState<number>(0);

  // 5-Student Turn State (1-Class Mode) & 2-Class Versus Turn State
  const [matchPlayers, setMatchPlayers] = useState<MatchPlayerStat[]>([]);
  const [activeStudentIdx, setActiveStudentIdx] = useState<number>(0);
  const [currentTurn, setCurrentTurn] = useState<TeamId>('A');
  const [teamAStudentIdx, setTeamAStudentIdx] = useState<number>(0);
  const [teamBStudentIdx, setTeamBStudentIdx] = useState<number>(0);
  const [teams, setTeams] = useState<{ A: TeamStats; B: TeamStats }>(() =>
    createInitialTeams(getClassById(classes, '6-1'), getClassById(classes, '6-7'))
  );

  // Victory Rewards State
  const [mvpStudentIds, setMvpStudentIds] = useState<string[]>([]);
  const [awardSummary, setAwardSummary] = useState<string>('');

  const [statusBanner, setStatusBanner] = useState<string>(
    'Chọn 2 mảnh ghép bất kỳ để nối Câu hỏi với Đáp án duy nhất tương ứng.'
  );
  const [statusTone, setStatusTone] = useState<'neutral' | 'success' | 'error' | 'hint'>('neutral');
  const [isVictoryOpen, setIsVictoryOpen] = useState<boolean>(false);
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);

  const timeoutIdsRef = useRef<number[]>([]);
  const toastTimeoutRef = useRef<number | null>(null);
  const themeMenuRef = useRef<HTMLDivElement | null>(null);
  const cardsRef = useRef<GameCard[]>([]);
  cardsRef.current = cards;
  const matchPlayersRef = useRef<MatchPlayerStat[]>([]);
  matchPlayersRef.current = matchPlayers;
  const teamsRef = useRef<{ A: TeamStats; B: TeamStats }>(teams);
  teamsRef.current = teams;

  const activeClass = useMemo(
    () => getClassById(classes, activeClassId),
    [classes, activeClassId]
  );
  const teamAClass = useMemo(
    () => getClassById(classes, teamAClassId),
    [classes, teamAClassId]
  );
  const teamBClass = useMemo(
    () => getClassById(classes, teamBClassId),
    [classes, teamBClassId]
  );

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timeoutIdsRef.current = timeoutIdsRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timeoutIdsRef.current.push(id);
    return id;
  }, []);

  const clearAllGameTimeouts = useCallback(() => {
    timeoutIdsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutIdsRef.current = [];
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      clearAllGameTimeouts();
      if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    };
  }, [clearAllGameTimeouts]);

  // Firebase Authentication Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setIsAuthReady(true);
      if (!user) {
        cloudQuestionIdsRef.current = [];
        cloudClassIdsRef.current = [];
        hasSeededCloudRef.current = false;
        hasSeededClassesRef.current = false;
      }
    });
    return () => unsub();
  }, []);

  // Check existing GitHub OAuth session on mount
  useEffect(() => {
    let active = true;
    void fetch('/api/auth/github/status', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { connected?: boolean; user?: GitHubUserInfo | null } | null) => {
        if (active && data?.connected && data.user) {
          setGithubUser(data.user);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Attach Firestore Real-Time Listeners ONLY after auth is ready & user is signed in
  useEffect(() => {
    if (!isAuthReady || !firebaseUser || !firebaseUser.emailVerified) return;

    let cancelled = false;
    let unsubQuestions: (() => void) | null = null;
    let unsubRecords: (() => void) | null = null;
    let unsubClasses: (() => void) | null = null;

    const initCloudSync = async () => {
      setIsCloudSyncing(true);
      try {
        const profilePrefs = await ensureUserProfile(firebaseUser, themeId, isMuted);
        if (cancelled) return;

        setThemeId(profilePrefs.themeId);
        saveThemePreference(profilePrefs.themeId);
        setIsMuted(profilePrefs.isMuted);
        fxEngine.setMuted(profilePrefs.isMuted);
        saveMutedPreference(profilePrefs.isMuted);

        unsubQuestions = subscribeUserQuestions(
          firebaseUser.uid,
          (cloudItems) => {
            if (cancelled) return;
            cloudQuestionIdsRef.current = cloudItems.map((q) => q.id);

            if (cloudItems.length === 0 && !hasSeededCloudRef.current) {
              hasSeededCloudRef.current = true;
              const localSeed = questionsRef.current;
              void syncQuestionBankToCloud(firebaseUser.uid, localSeed, []).catch((err) => {
                console.error('Seed cloud bank error:', err);
              });
            } else if (cloudItems.length > 0) {
              hasSeededCloudRef.current = true;
              setQuestions(cloudItems);
              saveQuestionBank(cloudItems);
            }
          },
          () => {
            if (!cancelled) {
              showToast('Không thể đồng bộ ngân hàng câu hỏi đám mây. Đang dùng dữ liệu cục bộ.');
            }
          }
        );

        unsubRecords = subscribeUserRecords(
          firebaseUser.uid,
          (cloudRecords) => {
            if (cancelled) return;
            setRecords((prev) => ({ ...prev, ...cloudRecords }));
          },
          () => {
            if (!cancelled) {
              showToast('Không thể đồng bộ bảng kỷ lục từ Firebase.');
            }
          }
        );

        unsubClasses = subscribeUserClasses(
          firebaseUser.uid,
          (cloudClasses, cloudIds) => {
            if (cancelled) return;
            cloudClassIdsRef.current = cloudIds;

            if (cloudIds.length === 0 && !hasSeededClassesRef.current) {
              hasSeededClassesRef.current = true;
              const localClasses = classesRef.current;
              void syncAllClassesToCloud(firebaseUser.uid, localClasses, []).catch((err) => {
                console.error('Seed cloud classes error:', err);
              });
            } else if (cloudClasses.length > 0) {
              hasSeededClassesRef.current = true;
              setClasses(cloudClasses);
              saveClasses(cloudClasses);
            }
          },
          () => {
            if (!cancelled) {
              showToast('Không thể đồng bộ danh sách lớp từ Firebase.');
            }
          }
        );
      } catch (err) {
        console.error('Firebase sync initialization failed:', err);
        if (!cancelled) {
          showToast('Đồng bộ đám mây tạm gián đoạn — ứng dụng vẫn hoạt động ổn định cục bộ.');
        }
      } finally {
        if (!cancelled) {
          setIsCloudSyncing(false);
        }
      }
    };

    void initCloudSync();

    return () => {
      cancelled = true;
      if (unsubQuestions) unsubQuestions();
      if (unsubRecords) unsubRecords();
      if (unsubClasses) unsubClasses();
    };
    // Intentionally run once per authenticated user session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthReady, firebaseUser?.uid]);

  const handleSignInGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Đăng nhập Google thành công — ngân hàng đề, lớp học và điểm thi đua sẽ tự động đồng bộ!');
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Không thể đăng nhập Google lúc này. Vui lòng thử lại.');
      }
    }
  };

  const handleSignOutGoogle = async () => {
    try {
      await signOut(auth);
      showToast('Đã đăng xuất tài khoản Google. Dữ liệu vẫn được lưu trên thiết bị này.');
    } catch {
      showToast('Không thể đăng xuất lúc này.');
    }
  };

  // Close top-right theme dropdown on outside click or Escape key
  useEffect(() => {
    if (!isThemeMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setIsThemeMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isThemeMenuOpen]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!isTimerRunning || view !== 'playing') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isTimerRunning, view]);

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

  const activeHintCardsCount = useMemo(
    () => cards.filter((c) => !c.isMatched && !c.isMatching && c.hintTurnsLeft > 0).length,
    [cards]
  );

  const handleSelectTheme = (nextTheme: ThemeId) => {
    setThemeId(nextTheme);
    saveThemePreference(nextTheme);
    setIsThemeMenuOpen(false);
    if (firebaseUser && firebaseUser.emailVerified) {
      void updateUserPreferencesInCloud(firebaseUser.uid, { themeId: nextTheme }).catch(() => {});
    }
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    fxEngine.setMuted(next);
    saveMutedPreference(next);
    if (firebaseUser && firebaseUser.emailVerified) {
      void updateUserPreferencesInCloud(firebaseUser.uid, { isMuted: next }).catch(() => {});
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showToast('Trình duyệt không hỗ trợ toàn màn hình trong khung nhúng này.');
    }
  };

  // Class Persistence Helpers (LocalStorage + Firestore Sync)
  const handleSaveSingleClass = useCallback(
    (updatedClass: ClassRoom) => {
      const next = classesRef.current.map((c) => (c.id === updatedClass.id ? updatedClass : c));
      setClasses(next);
      saveClasses(next);
      if (firebaseUser && firebaseUser.emailVerified) {
        void upsertClassRoomInCloud(firebaseUser.uid, updatedClass).catch(() => {
          showToast('Đã lưu lớp cục bộ, đồng bộ đám mây tạm gián đoạn.');
        });
      }
    },
    [firebaseUser, showToast]
  );

  const handleResetAllClassScores = () => {
    const next = classesRef.current.map((c) => ({
      ...c,
      competitionPoints: 0,
      wins: 0,
      gamesPlayed: 0,
      students: c.students.map((s) => ({ ...s, bonusPoints: 0, matchesWon: 0 })),
    }));
    setClasses(next);
    saveClasses(next);
    if (firebaseUser && firebaseUser.emailVerified) {
      void syncAllClassesToCloud(firebaseUser.uid, next, cloudClassIdsRef.current).catch(() => {});
    }
  };

  const handleRestoreDefaultClasses = () => {
    const restored = resetClassesStorage();
    setClasses(restored);
    if (firebaseUser && firebaseUser.emailVerified) {
      void syncAllClassesToCloud(firebaseUser.uid, restored, cloudClassIdsRef.current).catch(
        () => {}
      );
    }
  };

  // Apply end-of-game awards (+2 điểm for top scorer student(s) & competition points for classes)
  const applyMatchAwards = useCallback(
    (finalPlayers: MatchPlayerStat[], finalTeams: { A: TeamStats; B: TeamStats }) => {
      const topScore = Math.max(0, ...finalPlayers.map((p) => p.score));
      const mvpIds =
        topScore > 0 ? finalPlayers.filter((p) => p.score === topScore).map((p) => p.studentId) : [];
      const mvpSet = new Set(mvpIds);
      const mvpNames = finalPlayers.filter((p) => mvpSet.has(p.studentId)).map((p) => p.name);

      const playerScoreMap = new Map<string, number>();
      finalPlayers.forEach((p) => playerScoreMap.set(p.studentId, p.score));

      const changedClasses: ClassRoom[] = [];
      let summary = '';

      if (gameMode === 'solo') {
        const nextClasses = classesRef.current.map((cls) => {
          if (cls.id !== activeClassId) return cls;
          const updated: ClassRoom = {
            ...cls,
            competitionPoints: cls.competitionPoints + 1,
            gamesPlayed: cls.gamesPlayed + 1,
            students: cls.students.map((s) => ({
              ...s,
              bonusPoints: s.bonusPoints + (mvpSet.has(s.id) ? 2 : 0),
              matchesWon: s.matchesWon + (playerScoreMap.get(s.id) ?? 0),
            })),
          };
          changedClasses.push(updated);
          return updated;
        });

        setClasses(nextClasses);
        saveClasses(nextClasses);
        summary =
          mvpNames.length > 0
            ? `${mvpNames.join(', ')} kiếm nhiều cặp nhất (${topScore} cặp) → +2 điểm thưởng! ${getClassById(nextClasses, activeClassId).name} +1 điểm thi đua.`
            : `${getClassById(nextClasses, activeClassId).name} hoàn thành ván (+1 điểm thi đua).`;
      } else {
        const aWon = finalTeams.A.score > finalTeams.B.score;
        const bWon = finalTeams.B.score > finalTeams.A.score;
        const isDraw = finalTeams.A.score === finalTeams.B.score;

        const nextClasses = classesRef.current.map((cls) => {
          if (cls.id !== finalTeams.A.classId && cls.id !== finalTeams.B.classId) return cls;

          const isA = cls.id === finalTeams.A.classId;
          const won = isA ? aWon : bWon;
          const addedCompetition = won ? 2 : isDraw ? 1 : 0;

          const updated: ClassRoom = {
            ...cls,
            competitionPoints: cls.competitionPoints + addedCompetition,
            wins: cls.wins + (won ? 1 : 0),
            gamesPlayed: cls.gamesPlayed + 1,
            students: cls.students.map((s) => ({
              ...s,
              bonusPoints: s.bonusPoints + (mvpSet.has(s.id) ? 2 : 0),
              matchesWon: s.matchesWon + (playerScoreMap.get(s.id) ?? 0),
            })),
          };
          changedClasses.push(updated);
          return updated;
        });

        setClasses(nextClasses);
        saveClasses(nextClasses);

        const classAwardText = isDraw
          ? `${finalTeams.A.name} & ${finalTeams.B.name} hòa nhau (+1 điểm thi đua mỗi lớp)`
          : `${aWon ? finalTeams.A.name : finalTeams.B.name} thắng đối kháng (+2 điểm thi đua)`;

        summary =
          mvpNames.length > 0
            ? `${classAwardText} · Xuất sắc nhất: ${mvpNames.join(', ')} (+2 điểm thưởng)!`
            : `${classAwardText}!`;
      }

      setMvpStudentIds(mvpIds);
      setAwardSummary(summary);

      if (firebaseUser && firebaseUser.emailVerified) {
        changedClasses.forEach((cls) => {
          void upsertClassRoomInCloud(firebaseUser.uid, cls).catch(() => {});
        });
      }
    },
    [activeClassId, firebaseUser, gameMode]
  );

  // Granular Question Bank CRUD (LocalStorage + Firestore Sync)
  const handleAddQuestion = (created: QuestionItem) => {
    const next = [created, ...questions];
    setQuestions(next);
    saveQuestionBank(next);
    if (firebaseUser && firebaseUser.emailVerified) {
      void createUserQuestionInCloud(firebaseUser.uid, created).catch(() => {
        showToast('Đã lưu cục bộ, nhưng chưa đồng bộ được lên đám mây.');
      });
    }
  };

  const handleEditQuestion = (updated: QuestionItem) => {
    const next = questions.map((q) => (q.id === updated.id ? updated : q));
    setQuestions(next);
    saveQuestionBank(next);
    if (firebaseUser && firebaseUser.emailVerified) {
      void updateUserQuestionInCloud(firebaseUser.uid, updated).catch(() => {
        showToast('Đã cập nhật cục bộ, nhưng chưa đồng bộ được lên đám mây.');
      });
    }
  };

  const handleDeleteQuestion = (id: string) => {
    const next = questions.filter((q) => q.id !== id);
    setQuestions(next);
    saveQuestionBank(next);
    if (firebaseUser && firebaseUser.emailVerified) {
      void deleteUserQuestionInCloud(firebaseUser.uid, id).catch(() => {
        showToast('Đã xóa cục bộ, nhưng chưa đồng bộ được lên đám mây.');
      });
    }
  };

  const handleReplaceAllQuestions = (next: QuestionItem[]) => {
    setQuestions(next);
    saveQuestionBank(next);
    if (firebaseUser && firebaseUser.emailVerified) {
      void syncQuestionBankToCloud(firebaseUser.uid, next, cloudQuestionIdsRef.current).catch(
        () => {
          showToast('Đã lưu bộ đề cục bộ, đồng bộ Firebase gặp gián đoạn.');
        }
      );
    }
  };

  const handleRestoreDefaultBank = () => {
    const restored = resetQuestionBankStorage();
    setQuestions(restored);
    setCustomPickedQuestions(null);
    if (firebaseUser && firebaseUser.emailVerified) {
      void syncQuestionBankToCloud(
        firebaseUser.uid,
        restored,
        cloudQuestionIdsRef.current
      ).catch(() => {
        showToast('Đã khôi phục mặc định cục bộ.');
      });
    }
  };

  const handleImportFromGitHub = (imported: {
    questions?: QuestionItem[];
    classes?: ClassRoom[];
  }) => {
    if (imported.questions && imported.questions.length > 0) {
      setQuestions(imported.questions);
      saveQuestionBank(imported.questions);
      if (firebaseUser && firebaseUser.emailVerified) {
        void syncQuestionBankToCloud(
          firebaseUser.uid,
          imported.questions,
          cloudQuestionIdsRef.current
        ).catch(() => {});
      }
    }
    if (imported.classes && imported.classes.length > 0) {
      setClasses(imported.classes);
      saveClasses(imported.classes);
      if (firebaseUser && firebaseUser.emailVerified) {
        void syncAllClassesToCloud(
          firebaseUser.uid,
          imported.classes,
          cloudClassIdsRef.current
        ).catch(() => {});
      }
    }
    showToast('Đã nhập dữ liệu sao lưu từ GitHub thành công!');
  };

  const startGame = useCallback(
    (options?: {
      topicOverride?: TopicFilterId;
      pickedQuestions?: QuestionItem[] | null;
      sizeOverride?: BoardSize;
    }) => {
      clearAllGameTimeouts();

      const topicToUse = options?.topicOverride ?? lastTopicId;
      const picked =
        options && 'pickedQuestions' in options
          ? options.pickedQuestions
          : customPickedQuestions;

      let pool: QuestionItem[];
      let pairTarget: number;
      let scopeTitle: string;
      let scopeId: string;

      if (picked && picked.length >= 6) {
        pool = picked;
        pairTarget = Math.min(15, picked.length);
        scopeTitle = `Bộ đề tự chọn kín (${pairTarget} cặp)`;
        scopeId = 'custom-selected';
      } else {
        pool =
          topicToUse === 'all'
            ? questions
            : questions.filter((q) => q.topicId === topicToUse);
        const requestedSize = options?.sizeOverride ?? boardSize;
        const desiredPairs = BOARD_SIZE_CONFIGS[requestedSize].pairs;
        pairTarget = Math.min(desiredPairs, pool.length);
        scopeTitle =
          topicToUse === 'all'
            ? 'Tổng hợp tất cả bài Lớp 6'
            : TOPIC_MAP[topicToUse].name;
        scopeId = topicToUse;
      }

      const { cards: dealtCards, activeQuestions: dealtQuestions } = buildUniqueGameBoard(
        pool,
        pairTarget
      );

      if (dealtQuestions.length < 6) {
        showToast('Cần tối thiểu 6 câu hỏi có đáp án khác nhau để bắt đầu ván chơi.');
        return;
      }

      const actualSize: BoardSize =
        dealtQuestions.length <= 6 ? 12 : dealtQuestions.length <= 10 ? 20 : 30;

      const clsSingle = getClassById(classesRef.current, activeClassId);
      const clsA = getClassById(classesRef.current, teamAClassId);
      const clsB = getClassById(classesRef.current, teamBClassId);

      const initialPlayers =
        gameMode === 'solo'
          ? createMatchPlayersForClass(clsSingle)
          : [...createMatchPlayersForClass(clsA), ...createMatchPlayersForClass(clsB)];

      const initialTeams = createInitialTeams(clsA, clsB);

      setLastTopicId(topicToUse);
      setCards(dealtCards);
      setActiveQuestions(dealtQuestions);
      setActiveBoardSize(actualSize);
      setActiveScopeTitle(scopeTitle);
      setActiveScopeId(scopeId);
      setSelectedCards([]);
      setIsLocked(false);
      setMatchedPairsCount(0);
      setSoloMoves(0);
      setElapsedSeconds(0);
      setIsTimerRunning(false);
      setConsecutiveMistakes(0);
      setTotalHintsTriggered(0);
      setMatchPlayers(initialPlayers);
      setActiveStudentIdx(0);
      setTeamAStudentIdx(0);
      setTeamBStudentIdx(0);
      setCurrentTurn('A');
      setTeams(initialTeams);
      setMvpStudentIds([]);
      setAwardSummary('');
      setIsVictoryOpen(false);
      setIsNewRecord(false);
      setStatusTone('neutral');
      setStatusBanner(
        gameMode === 'teams'
          ? `Trận đấu ${clsA.name} vs ${clsB.name} — Lượt của ${clsA.students[0]?.name} (${clsA.shortName})!`
          : `${clsSingle.name} — Lượt của ${clsSingle.students[0]?.name}! Ai ghép nhiều nhất được cộng +2 điểm.`
      );
      setView('playing');
    },
    [
      activeClassId,
      boardSize,
      clearAllGameTimeouts,
      customPickedQuestions,
      gameMode,
      lastTopicId,
      questions,
      showToast,
      teamAClassId,
      teamBClassId,
    ]
  );

  // Determine the currently active student for this turn
  const currentActivePlayer = useMemo(() => {
    if (matchPlayers.length === 0) return null;
    if (gameMode === 'solo') {
      return matchPlayers[activeStudentIdx % matchPlayers.length] ?? matchPlayers[0];
    }
    const offset = currentTurn === 'A' ? 0 : 5;
    const localIdx = currentTurn === 'A' ? teamAStudentIdx : teamBStudentIdx;
    return matchPlayers[offset + (localIdx % 5)] ?? matchPlayers[0];
  }, [activeStudentIdx, currentTurn, gameMode, matchPlayers, teamAStudentIdx, teamBStudentIdx]);

  const handleCardSelect = useCallback(
    (clickedCard: GameCard) => {
      if (
        isLocked ||
        clickedCard.isMatched ||
        clickedCard.isMatching ||
        clickedCard.isSelected
      ) {
        return;
      }

      if (!isTimerRunning) {
        setIsTimerRunning(true);
      }

      fxEngine.playFlip();

      const updatedCards = cards.map((c) =>
        c.uid === clickedCard.uid ? { ...c, isFlipped: true, isSelected: true } : c
      );
      setCards(updatedCards);

      const nextSelected = [
        ...selectedCards,
        { ...clickedCard, isFlipped: true, isSelected: true },
      ];
      setSelectedCards(nextSelected);

      if (nextSelected.length < 2) {
        return;
      }

      // Second card flipped — evaluate pair
      setIsLocked(true);
      const [first, second] = nextSelected;
      const isMatch =
        first.questionId === second.questionId && first.kind !== second.kind;

      const nextSoloMoves = soloMoves + 1;
      setSoloMoves(nextSoloMoves);

      const activePlayerIndex =
        gameMode === 'solo'
          ? activeStudentIdx % Math.max(1, matchPlayersRef.current.length)
          : (currentTurn === 'A' ? 0 : 5) +
            ((currentTurn === 'A' ? teamAStudentIdx : teamBStudentIdx) % 5);

      const activePlayer = matchPlayersRef.current[activePlayerIndex];
      const activePlayerName = activePlayer?.name ?? 'Học sinh';

      if (isMatch) {
        const nextMatchedCount = matchedPairsCount + 1;
        const qCard = first.kind === 'question' ? first : second;
        const aCard = first.kind === 'answer' ? first : second;
        const activeTeamName = currentTurn === 'A' ? teams.A.name : teams.B.name;

        setConsecutiveMistakes(0);

        // Update active student's match score
        const nextPlayersSnapshot = matchPlayersRef.current.map((p, idx) => {
          if (idx !== activePlayerIndex) return p;
          const nextStreak = p.streak + 1;
          return {
            ...p,
            score: p.score + 1,
            attempts: p.attempts + 1,
            streak: nextStreak,
            bestStreak: Math.max(p.bestStreak, nextStreak),
          };
        });
        setMatchPlayers(nextPlayersSnapshot);
        matchPlayersRef.current = nextPlayersSnapshot;

        // Update team score if 2-class mode
        let nextTeamsSnapshot = teamsRef.current;
        if (gameMode === 'teams') {
          const cur = teamsRef.current[currentTurn];
          const nextStreak = cur.streak + 1;
          nextTeamsSnapshot = {
            ...teamsRef.current,
            [currentTurn]: {
              ...cur,
              score: cur.score + 1,
              attempts: cur.attempts + 1,
              streak: nextStreak,
              bestStreak: Math.max(cur.bestStreak, nextStreak),
            },
          };
          setTeams(nextTeamsSnapshot);
          teamsRef.current = nextTeamsSnapshot;
        }

        // Step 1: Celebrate green highlight + radiant fireworks + "Vút... Bùmmm!" boom
        scheduleTimeout(() => {
          fxEngine.triggerMatchCelebration(theme.fireworkColors);
          setCards((prev) =>
            prev.map((c) =>
              c.uid === first.uid || c.uid === second.uid
                ? {
                    ...c,
                    isMatching: true,
                    hintTurnsLeft: 0,
                    matchedBy: gameMode === 'teams' ? currentTurn : 'solo',
                  }
                : c
            )
          );
          setStatusTone('success');
          setStatusBanner(
            gameMode === 'teams'
              ? `${activePlayerName} (${activeTeamName}) ghép đúng: ${qCard.content} → ${aCard.content} (+1 điểm, giữ lượt!)`
              : `${activePlayerName} ghép đúng: ${qCard.content} → ${aCard.content} (+1 điểm, giữ lượt!)`
          );

          // Step 2: Vanish matched pair & decrement turns on any other active hint cards
          scheduleTimeout(() => {
            const latestCards = cardsRef.current;
            const pairUids = new Set([first.uid, second.uid]);
            const afterMatch = latestCards.map((c) =>
              pairUids.has(c.uid)
                ? {
                    ...c,
                    isMatching: false,
                    isMatched: true,
                    isSelected: false,
                    hintTurnsLeft: 0,
                  }
                : c
            );

            const { updated: finalCards, expiredCount } = decrementActiveHints(
              afterMatch,
              pairUids
            );

            setCards(finalCards);
            setMatchedPairsCount(nextMatchedCount);
            setSelectedCards([]);
            setIsLocked(false);

            if (expiredCount > 0 && nextMatchedCount < activeQuestions.length) {
              showToast(`Hết 3 lượt — ${expiredCount} thẻ gợi ý đã tự động úp lại.`);
            }

            if (nextMatchedCount === activeQuestions.length) {
              setIsTimerRunning(false);
              if (gameMode === 'solo') {
                const saved = savePersonalRecordIfBest(
                  activeScopeId,
                  activeBoardSize,
                  elapsedSeconds,
                  nextSoloMoves
                );
                setRecords(saved.allRecords);
                setIsNewRecord(saved.isNewRecord);

                if (saved.isNewRecord && firebaseUser && firebaseUser.emailVerified) {
                  void savePersonalRecordToCloud(
                    firebaseUser.uid,
                    activeScopeId,
                    activeBoardSize,
                    elapsedSeconds,
                    nextSoloMoves
                  ).catch(() => {});
                }
              }

              // Award +2 bonus points to MVP student(s) & competition points to class(es)
              applyMatchAwards(matchPlayersRef.current, teamsRef.current);

              scheduleTimeout(() => {
                fxEngine.playVictory(theme.fireworkColors);
                setIsVictoryOpen(true);
              }, 520);
            }
          }, MATCH_CELEBRATE_MS);
        }, 210);
      } else {
        // MISMATCH: 2.3s countdown + advance to next student / team + 5-mistake temporary 3-turn hint
        const nextMistakeCount = consecutiveMistakes + 1;
        const willTriggerHint = nextMistakeCount >= MISTAKES_FOR_HINT;
        const nextTurn: TeamId = currentTurn === 'A' ? 'B' : 'A';
        const nextSoloIdx =
          (activeStudentIdx + 1) % Math.max(1, matchPlayersRef.current.length);
        const nextSoloStudentName = matchPlayersRef.current[nextSoloIdx]?.name ?? 'Học sinh';
        const nextTeamStudentName =
          nextTurn === 'A'
            ? matchPlayersRef.current[teamAStudentIdx % 5]?.name ?? teams.A.name
            : matchPlayersRef.current[5 + (teamBStudentIdx % 5)]?.name ?? teams.B.name;
        const nextTeamName = nextTurn === 'A' ? teams.A.name : teams.B.name;

        // Record failed attempt & reset streak on active student
        const nextPlayersSnapshot = matchPlayersRef.current.map((p, idx) =>
          idx === activePlayerIndex ? { ...p, attempts: p.attempts + 1, streak: 0 } : p
        );
        setMatchPlayers(nextPlayersSnapshot);
        matchPlayersRef.current = nextPlayersSnapshot;

        if (gameMode === 'teams') {
          const updatedTeams = {
            ...teamsRef.current,
            [currentTurn]: {
              ...teamsRef.current[currentTurn],
              attempts: teamsRef.current[currentTurn].attempts + 1,
              streak: 0,
            },
          };
          setTeams(updatedTeams);
          teamsRef.current = updatedTeams;
        }

        scheduleTimeout(() => {
          fxEngine.playMismatch();
          const stamp = Date.now();
          setCards((prev) =>
            prev.map((c) =>
              c.uid === first.uid || c.uid === second.uid
                ? { ...c, isMismatched: true, mismatchKey: stamp }
                : c
            )
          );
          setConsecutiveMistakes(nextMistakeCount);
          setStatusTone('error');
          setStatusBanner(
            willTriggerHint
              ? 'Sai liên tiếp 5 lần — ghi nhớ trong 2,3 giây, hệ thống sắp mở 2 thẻ GỢI Ý trong 3 lượt!'
              : gameMode === 'teams'
                ? `Chưa khớp — ghi nhớ trong 2,3 giây (sắp chuyển lượt sang ${nextTeamStudentName} · ${nextTeamName}).`
                : `Chưa khớp — ghi nhớ trong 2,3 giây (sắp chuyển lượt sang ${nextSoloStudentName}).`
          );

          scheduleTimeout(() => {
            const latestCards = cardsRef.current;
            const { updated: afterHintTick, expiredCount } = decrementActiveHints(latestCards);

            const resetCards = afterHintTick.map((c) =>
              c.uid === first.uid || c.uid === second.uid
                ? {
                    ...c,
                    isSelected: false,
                    isMismatched: false,
                    isFlipped: c.hintTurnsLeft > 0,
                  }
                : c
            );

            let triggeredHintCards: GameCard[] = [];
            let finalCards = resetCards;

            if (willTriggerHint) {
              const eligibleFaceDown = resetCards.filter(
                (c) => !c.isMatched && !c.isMatching && !c.isFlipped && c.hintTurnsLeft === 0
              );
              triggeredHintCards = fisherYatesShuffle(eligibleFaceDown).slice(0, 2);
              const hintUidSet = new Set(triggeredHintCards.map((c) => c.uid));
              finalCards = resetCards.map((c) =>
                hintUidSet.has(c.uid)
                  ? { ...c, hintTurnsLeft: HINT_LIFETIME_TURNS, isFlipped: true }
                  : c
              );
            }

            setCards(finalCards);
            setSelectedCards([]);
            setIsLocked(false);

            // Advance turn cleanly
            if (gameMode === 'solo') {
              setActiveStudentIdx(nextSoloIdx);
            } else {
              if (currentTurn === 'A') {
                setTeamAStudentIdx((prev) => (prev + 1) % 5);
              } else {
                setTeamBStudentIdx((prev) => (prev + 1) % 5);
              }
              setCurrentTurn(nextTurn);
            }

            if (willTriggerHint) {
              setConsecutiveMistakes(0);
              if (triggeredHintCards.length > 0) {
                fxEngine.playHint();
                setTotalHintsTriggered((prev) => prev + triggeredHintCards.length);
                const slotText = triggeredHintCards
                  .map((c) => `#${c.slotNumber}`)
                  .join(' và ');
                setStatusTone('hint');
                setStatusBanner(
                  `Gợi ý tạm thời kích hoạt! Mở ${triggeredHintCards.length} thẻ (${slotText}) trong ${HINT_LIFETIME_TURNS} lượt lật tới.`
                );
              } else {
                setStatusTone('neutral');
                setStatusBanner(
                  gameMode === 'teams'
                    ? `Đang tới lượt ${nextTeamStudentName} (${nextTeamName}).`
                    : `Đang tới lượt ${nextSoloStudentName} — chọn 2 mảnh ghép!`
                );
              }
            } else if (expiredCount > 0) {
              setStatusTone('neutral');
              setStatusBanner(
                gameMode === 'teams'
                  ? `Hết 3 lượt gợi ý · Tới lượt ${nextTeamStudentName} (${nextTeamName}).`
                  : `Hết 3 lượt gợi ý · Tới lượt ${nextSoloStudentName}.`
              );
            } else {
              setStatusTone('neutral');
              setStatusBanner(
                gameMode === 'teams'
                  ? `Đang tới lượt ${nextTeamStudentName} (${nextTeamName}) — chọn 2 mảnh ghép.`
                  : `Đang tới lượt ${nextSoloStudentName} — chọn 2 mảnh ghép.`
              );
            }
          }, MISMATCH_HOLD_MS);
        }, 210);
      }
    },
    [
      activeBoardSize,
      activeQuestions.length,
      activeScopeId,
      activeStudentIdx,
      applyMatchAwards,
      cards,
      consecutiveMistakes,
      currentTurn,
      elapsedSeconds,
      firebaseUser,
      gameMode,
      isLocked,
      isTimerRunning,
      matchedPairsCount,
      scheduleTimeout,
      selectedCards,
      showToast,
      soloMoves,
      teamAStudentIdx,
      teamBStudentIdx,
      teams.A.name,
      teams.B.name,
      theme.fireworkColors,
    ]
  );

  const cloudDisplayName = firebaseUser
    ? firebaseUser.displayName || 'Tài khoản Google'
    : null;

  // Ranked classes for the Danh sách lớp tab & competition snapshot
  const rankedClasses = useMemo(() => {
    return [...classes].sort((a, b) => {
      if (b.competitionPoints !== a.competitionPoints) {
        return b.competitionPoints - a.competitionPoints;
      }
      if (b.wins !== a.wins) return b.wins - a.wins;
      return a.id.localeCompare(b.id);
    });
  }, [classes]);

  const topLeaderClass = useMemo(() => {
    return rankedClasses[0]?.competitionPoints > 0 ? rankedClasses[0] : null;
  }, [rankedClasses]);

  const activeTurnClassStudents = useMemo(() => {
    if (gameMode === 'solo') return matchPlayers;
    return currentTurn === 'A' ? matchPlayers.slice(0, 5) : matchPlayers.slice(5, 10);
  }, [currentTurn, gameMode, matchPlayers]);

  const activeTurnLocalIndex =
    gameMode === 'solo'
      ? activeStudentIdx
      : currentTurn === 'A'
        ? teamAStudentIdx
        : teamBStudentIdx;

  return (
    <div
      className={`flex min-h-screen flex-col transition-colors duration-300 ${theme.pageBgClass} ${theme.textPrimary}`}
    >
      {/* STRICT CLEAN HEADER: ONLY Logo/App Name + 5-Theme Selector + "Quản lý Ngân hàng" */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-300 ${theme.headerBg}`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-8">
          {/* Left: Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              clearAllGameTimeouts();
              setIsTimerRunning(false);
              setView('lobby');
            }}
            className={`flex items-center gap-2.5 rounded-lg text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.textPrimary} ${theme.focusRing}`}
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg font-mono text-sm font-black text-white shadow-sm ring-1 ring-white/25"
              style={{
                background: `linear-gradient(135deg, ${theme.tileShades[0]}, ${theme.tileShades[2]})`,
              }}
            >
              6
            </span>
            <span>MathFlip Pro 6</span>
          </button>

          {/* Right: 5-Theme Selector Dropdown + "Quản lý Ngân hàng" */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* 5-Theme Selector Dropdown */}
            <div ref={themeMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isThemeMenuOpen}
                aria-label="Chọn giao diện nền và bảng màu mảnh ghép"
                onClick={() => setIsThemeMenuOpen((prev) => !prev)}
                className={`inline-flex items-center gap-2 rounded-xl border px-2.5 sm:px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${theme.subPanelBg} ${theme.accentBorder} ${theme.textPrimary} ${theme.focusRing} hover:brightness-110`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-lg ${theme.accentSoftBg} ${theme.accentText}`}
                >
                  {renderThemeIcon(theme.iconKey, 'h-3.5 w-3.5')}
                </span>
                <span className="hidden sm:inline font-bold">{theme.shortName}</span>
                <span className="hidden md:flex items-center gap-0.5" aria-hidden="true">
                  {theme.tileShades.slice(0, 4).map((hex) => (
                    <span
                      key={hex}
                      className="h-2.5 w-2.5 rounded-full ring-1 ring-white/30"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${theme.textMuted} ${
                    isThemeMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isThemeMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Danh sách 5 giao diện màu sắc"
                  className={`absolute right-0 mt-2 w-[310px] sm:w-[356px] overflow-hidden rounded-2xl border shadow-2xl z-50 ${theme.panelBg} ${theme.panelBorder}`}
                >
                  <div className="border-b border-white/10 px-4 py-3">
                    <div className={`text-xs font-extrabold ${theme.textPrimary}`}>
                      Chọn giao diện & bảng màu mảnh ghép
                    </div>
                    <div className={`mt-0.5 text-[11px] ${theme.textMuted}`}>
                      5 chủ đề nền kèm mảnh ghép đa sắc độ đồng bộ tức thì
                    </div>
                  </div>

                  <div className="divide-y divide-white/10 p-1.5">
                    {THEME_LIST.map((t) => {
                      const isActive = t.id === themeId;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onClick={() => handleSelectTheme(t.id)}
                          className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                            isActive
                              ? `${theme.accentSoftBg} ring-1 ring-white/20`
                              : 'hover:bg-white/5'
                          }`}
                        >
                          <span
                            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ring-1 ring-white/25"
                            style={{
                              background: `linear-gradient(135deg, ${t.tileShades[0]}, ${t.tileShades[2]})`,
                            }}
                          >
                            {renderThemeIcon(t.iconKey, 'h-4 w-4')}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`truncate text-xs font-extrabold ${theme.textPrimary}`}>
                                {t.name}
                              </span>
                              {isActive && (
                                <Check className={`h-4 w-4 shrink-0 stroke-[2.5] ${theme.accentText}`} />
                              )}
                            </div>
                            <div className={`text-[11px] font-semibold ${theme.accentText}`}>
                              {t.toneLabel}
                            </div>
                            <p className={`mt-0.5 text-[11px] leading-snug ${theme.textMuted}`}>
                              {t.description}
                            </p>
                            <div className="mt-2 flex items-center gap-1" aria-hidden="true">
                              <span
                                className="h-3.5 w-5 rounded-sm border border-white/25"
                                style={{ backgroundColor: t.pageBgHex }}
                              />
                              <span className="mx-0.5 text-[10px] text-white/30">·</span>
                              {t.tileShades.map((hex) => (
                                <span
                                  key={hex}
                                  className="h-3.5 w-3.5 rounded-sm ring-1 ring-white/20"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* "Quản lý Ngân hàng" Button */}
            <button
              type="button"
              onClick={() => setIsBankModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 sm:px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Quản lý Ngân hàng</span>
              <span className="sm:hidden">Ngân hàng</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl ${theme.panelBg} ${theme.accentBorder} ${theme.textPrimary}`}
        >
          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* MAIN VIEW */}
      {view === 'lobby' ? (
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          {/* 2-TAB NAVIGATION BAR: Tab 1 "Chơi" & Tab 2 "Danh sách lớp" */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Điều hướng chính"
              className={`inline-flex rounded-2xl border p-1.5 shadow-sm ${theme.panelBg} ${theme.panelBorder}`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={lobbyTab === 'play'}
                onClick={() => setLobbyTab('play')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 sm:px-6 py-2.5 text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap ${
                  lobbyTab === 'play' ? theme.activeTab : theme.inactiveTab
                }`}
              >
                <Play className={`h-4 w-4 ${lobbyTab === 'play' ? 'fill-current' : ''}`} />
                <span>Chơi</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={lobbyTab === 'classes'}
                onClick={() => setLobbyTab('classes')}
                className={`inline-flex items-center gap-2 rounded-xl px-4 sm:px-6 py-2.5 text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap ${
                  lobbyTab === 'classes' ? theme.activeTab : theme.inactiveTab
                }`}
              >
                <GraduationCap className="h-4 w-4" />
                <span>Danh sách lớp</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    lobbyTab === 'classes' ? 'bg-black/20' : 'bg-white/10'
                  }`}
                >
                  6/1–6/9
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {firebaseUser ? (
                <div
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${theme.panelBg} ${theme.accentBorder}`}
                >
                  <Cloud className={`h-3.5 w-3.5 shrink-0 ${theme.accentText}`} />
                  <span className={`max-w-[130px] truncate font-semibold ${theme.textPrimary}`}>
                    {isCloudSyncing ? 'Đang đồng bộ...' : cloudDisplayName}
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOutGoogle}
                    title="Đăng xuất Google"
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold hover:bg-white/10 ${theme.textMuted}`}
                  >
                    <LogOut className="h-3 w-3" />
                    Thoát
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSignInGoogle}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Đồng bộ Google
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsGitHubModalOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  githubUser
                    ? `border ${theme.panelBg} ${theme.accentBorder} ${theme.textPrimary}`
                    : theme.secondaryButton
                }`}
              >
                <GitBranch className={`h-3.5 w-3.5 ${githubUser ? theme.accentText : ''}`} />
                <span>{githubUser ? `GitHub: @${githubUser.login}` : 'Kết nối GitHub'}</span>
              </button>

              <a
                href="/api/export/single-html"
                download="index.html"
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Tải 1 file index.html</span>
              </a>

              <button
                type="button"
                onClick={() => setIsRulesOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Luật chơi
              </button>
            </div>
          </div>

          {lobbyTab === 'play' ? (
            /* ================= TAB 1: CHƠI ================= */
            <div role="tabpanel" aria-label="Tab Chơi">
              {/* TOP OF PLAY TAB: "BẮT ĐẦU CHƠI" BAR (Dark when no topic selected, Lights up when selected!) */}
              <div
                className={`mb-6 flex flex-col items-stretch justify-between gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:px-6 sm:py-5 transition-all duration-300 ${
                  selectedLobbyTopic
                    ? `${theme.panelBg} ${theme.accentBorder} shadow-xl`
                    : `${theme.subPanelBg} ${theme.panelBorder}`
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        selectedLobbyTopic ? theme.accentText : theme.textMuted
                      }`}
                    >
                      {selectedLobbyTopic ? 'Sẵn sàng vào ván đấu' : 'Chưa chọn chuyên đề'}
                    </span>
                    <span className="text-white/20">·</span>
                    <button
                      type="button"
                      onClick={() => setLobbyTab('classes')}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold transition-colors hover:bg-white/10 ${theme.textSecondary}`}
                      title="Chuyển sang tab Danh sách lớp để đổi lớp hoặc chế độ đấu"
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      <span>
                        {gameMode === 'solo'
                          ? `${activeClass.name} (5 HS)`
                          : `${teamAClass.shortName} vs ${teamBClass.shortName}`}
                      </span>
                      <span className={`text-[11px] underline ${theme.accentText}`}>Đổi lớp</span>
                    </button>
                  </div>

                  <div
                    className={`mt-1 truncate text-base sm:text-xl font-extrabold tracking-tight ${
                      selectedLobbyTopic ? theme.textPrimary : 'text-white/45'
                    }`}
                  >
                    {selectedLobbyTopic === null
                      ? 'Hãy đánh dấu chọn 1 chuyên đề Toán 6 bên dưới để mở khóa nút Bắt Đầu Chơi'
                      : selectedLobbyTopic === 'all'
                        ? `Chủ đề: Tổng hợp tất cả bài Lớp 6 (${questions.length} câu)`
                        : `Chủ đề: ${TOPIC_MAP[selectedLobbyTopic].name} (${topicCounts[selectedLobbyTopic] ?? 0} câu)`}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!selectedLobbyTopic}
                  onClick={() => {
                    if (selectedLobbyTopic) {
                      setPrepareTopicId(selectedLobbyTopic);
                    }
                  }}
                  className={`inline-flex items-center justify-center gap-2.5 rounded-xl px-7 py-3.5 text-sm sm:text-base font-extrabold transition-all duration-300 whitespace-nowrap shrink-0 ${
                    selectedLobbyTopic
                      ? `${theme.primaryButton} ring-2 ring-white/30 shadow-lg hover:scale-[1.02] hover:brightness-110 active:scale-[0.99] cursor-pointer`
                      : 'border border-white/10 bg-black/55 text-white/30 shadow-none cursor-not-allowed'
                  }`}
                >
                  <Play className={`h-4 w-4 ${selectedLobbyTopic ? 'fill-current' : ''}`} />
                  <span>Bắt Đầu Chơi</span>
                </button>
              </div>

              {/* 6 MATH 6 TOPIC CARDS — CLICK TO MARK/SELECT, LIGHTING UP TOP "BẮT ĐẦU CHƠI" */}
              <section aria-labelledby="topics-heading">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2
                      id="topics-heading"
                      className={`text-base sm:text-lg font-extrabold ${theme.textPrimary}`}
                    >
                      Chọn 1 trong 6 Chuyên đề Toán Lớp 6 (Kết nối tri thức)
                    </h2>
                    <p className={`text-xs ${theme.textMuted}`}>
                      {selectedLobbyTopic
                        ? 'Đã đánh dấu chuyên đề — bấm nút Bắt Đầu Chơi sáng ở phía trên cùng!'
                        : 'Nhấp đánh dấu 1 chuyên đề để kích hoạt nút Bắt Đầu Chơi phía trên cùng'}
                    </p>
                  </div>

                  {/* Quick Mode Switch right inside Play Tab */}
                  <div className={`grid grid-cols-2 gap-1 rounded-xl p-1 ${theme.subPanelBg}`}>
                    <button
                      type="button"
                      onClick={() => setGameMode('solo')}
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                        gameMode === 'solo' ? theme.activeTab : theme.inactiveTab
                      }`}
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      1 Lớp ({activeClass.shortName})
                    </button>
                    <button
                      type="button"
                      onClick={() => setGameMode('teams')}
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                        gameMode === 'teams' ? theme.activeTab : theme.inactiveTab
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      {teamAClass.shortName} vs {teamBClass.shortName}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {/* Topic 1: Tổng hợp tất cả bài Lớp 6 */}
                  {(() => {
                    const isSelected = selectedLobbyTopic === 'all';
                    return (
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() =>
                          setSelectedLobbyTopic((prev) => (prev === 'all' ? null : 'all'))
                        }
                        className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 ${theme.focusRing} ${
                          isSelected
                            ? `${theme.panelBg} ${theme.accentBorder} ring-2 ring-white/30 shadow-xl -translate-y-0.5`
                            : `${theme.panelBg} ${theme.panelBorder} hover:-translate-y-0.5 hover:border-white/35 hover:shadow-lg`
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className={`font-mono font-bold tabular-nums ${theme.accentText}`}>
                              01 · Toàn bộ {questions.length} câu
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-all ${
                                isSelected
                                  ? `${theme.activeTab}`
                                  : 'border border-white/15 bg-black/25 text-white/45'
                              }`}
                            >
                              {isSelected ? (
                                <>
                                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                                  Đã chọn
                                </>
                              ) : (
                                <Sparkles className="h-3.5 w-3.5" />
                              )}
                            </span>
                          </div>

                          <h3
                            className={`mt-2.5 text-base sm:text-lg font-extrabold tracking-tight ${theme.textPrimary}`}
                          >
                            Tổng hợp tất cả bài Lớp 6
                          </h3>
                          <p className={`mt-1.5 text-xs leading-relaxed ${theme.textSecondary}`}>
                            Kết hợp câu hỏi từ cả 5 chuyên đề trọng tâm và tự động lọc đáp án trùng cho
                            các ván ôn tập tổng hợp (6, 10 hoặc 15 cặp).
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
                          <span
                            className={
                              isSelected
                                ? `font-extrabold ${theme.accentText}`
                                : `font-medium ${theme.textMuted}`
                            }
                          >
                            {isSelected
                              ? '✓ Đang đánh dấu — Bấm Bắt Đầu Chơi ở trên'
                              : 'Nhấn để đánh dấu chọn'}
                          </span>
                        </div>
                      </button>
                    );
                  })()}

                  {/* Topics 2–6: Specialized Math 6 Topics */}
                  {TOPICS.map((topic, idx) => {
                    const isSelected = selectedLobbyTopic === topic.id;
                    const count = topicCounts[topic.id] ?? 0;
                    const sampleQuestions = questions
                      .filter((q) => q.topicId === topic.id)
                      .slice(0, 2);
                    const topicRecord = records[getRecordKey(topic.id, boardSize)];
                    const shadeA = theme.tileShades[(idx + 1) % theme.tileShades.length];
                    const shadeB = theme.tileShades[(idx + 3) % theme.tileShades.length];

                    return (
                      <button
                        key={topic.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() =>
                          setSelectedLobbyTopic((prev) => (prev === topic.id ? null : topic.id))
                        }
                        className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 ${theme.focusRing} ${
                          isSelected
                            ? `${theme.panelBg} ${theme.accentBorder} ring-2 ring-white/30 shadow-xl -translate-y-0.5`
                            : `${theme.panelBg} ${theme.panelBorder} hover:-translate-y-0.5 hover:border-white/35 hover:shadow-lg`
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className={`font-mono font-semibold tabular-nums ${theme.textMuted}`}
                            >
                              0{idx + 2} · {count} câu hỏi
                            </span>
                            {isSelected ? (
                              <span
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${theme.activeTab}`}
                              >
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                                Đã chọn
                              </span>
                            ) : (
                              <span
                                className="h-2.5 w-8 rounded-full opacity-90"
                                style={{
                                  background: `linear-gradient(90deg, ${shadeA}, ${shadeB})`,
                                }}
                                aria-hidden="true"
                              />
                            )}
                          </div>

                          <h3
                            className={`mt-2.5 text-base sm:text-lg font-extrabold tracking-tight ${theme.textPrimary}`}
                          >
                            {topic.name}
                          </h3>
                          <p className={`mt-1.5 text-xs leading-relaxed ${theme.textSecondary}`}>
                            {topic.description}
                          </p>

                          {sampleQuestions.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[11px]">
                              {sampleQuestions.map((p) => (
                                <span
                                  key={p.id}
                                  className={`max-w-full truncate rounded-md border border-white/10 bg-black/20 px-2 py-0.5 ${theme.textMuted}`}
                                >
                                  {p.question}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
                          <span
                            className={
                              isSelected
                                ? `font-extrabold ${theme.accentText}`
                                : `font-medium ${theme.textMuted}`
                            }
                          >
                            {isSelected
                              ? '✓ Đang đánh dấu — Bấm Bắt Đầu Chơi ở trên'
                              : 'Nhấn để đánh dấu chọn'}
                          </span>
                          {topicRecord && (
                            <span
                              className={`inline-flex items-center gap-1 font-mono text-[11px] tabular-nums ${theme.textMuted}`}
                            >
                              <Trophy className="h-3 w-3 text-amber-300" />
                              {topicRecord.bestMoves} lượt
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Compact Classroom Settings Strip */}
              <section
                aria-label="Tùy chọn lớp học nhanh"
                className={`mt-6 grid grid-cols-1 gap-4 rounded-2xl border p-4 sm:p-5 md:grid-cols-3 ${theme.panelBg} ${theme.panelBorder}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>
                    Đánh số ô mặt lưng (1–30)
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showSlotNumbers}
                    onClick={() => setShowSlotNumbers((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      showSlotNumbers ? theme.toggleOn : 'bg-white/20'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        showSlotNumbers ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 md:border-x md:border-white/10 md:px-5">
                  <span className={`text-xs font-semibold ${theme.textPrimary}`}>
                    Âm thanh & Pháo hoa “Bùmmm!”
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!isMuted}
                    onClick={toggleMute}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      !isMuted ? theme.toggleOn : 'bg-white/20'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        !isMuted ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-2.5">
                  <Lightbulb className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className={`text-xs ${theme.textSecondary}`}>
                    Sai 5 lần liên tiếp mở 2 thẻ GỢI Ý trong 3 lượt rồi tự úp lại.
                  </span>
                </div>
              </section>
            </div>
          ) : (
            /* ================= TAB 2: DANH SÁCH LỚP (6/1 – 6/9) ================= */
            <div role="tabpanel" aria-label="Tab Danh sách lớp" className="space-y-6">
              {/* Top Panel: Class Picker (1 Class vs 2 Classes Versus) */}
              <section
                aria-labelledby="class-section-heading"
                className={`rounded-2xl border p-4 sm:p-5 shadow-lg ${theme.panelBg} ${theme.panelBorder}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText}`}
                    >
                      <GraduationCap className="h-5 w-5" />
                    </div>
                    <div>
                      <h2
                        id="class-section-heading"
                        className={`text-sm sm:text-base font-extrabold ${theme.textPrimary}`}
                      >
                        Danh sách Lớp học (6/1 – 6/9) & Chọn Đội Thi Đấu
                      </h2>
                      <p className={`text-xs ${theme.textMuted}`}>
                        Mỗi lớp gồm 5 học sinh luân phiên · Người kiếm nhiều cặp nhất +2 điểm ·{' '}
                        {topLeaderClass ? (
                          <strong className="text-amber-300">
                            Dẫn đầu: {topLeaderClass.name} ({topLeaderClass.competitionPoints}đ)
                          </strong>
                        ) : (
                          'Chưa có điểm thi đua'
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Mode Toggle: 1 Class vs 2 Classes */}
                    <div className={`grid grid-cols-2 gap-1 rounded-xl p-1 ${theme.subPanelBg}`}>
                      <button
                        type="button"
                        onClick={() => setGameMode('solo')}
                        className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                          gameMode === 'solo' ? theme.activeTab : theme.inactiveTab
                        }`}
                      >
                        <GraduationCap className="h-3.5 w-3.5" />
                        1 Lớp (5 HS)
                      </button>
                      <button
                        type="button"
                        onClick={() => setGameMode('teams')}
                        className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                          gameMode === 'teams' ? theme.activeTab : theme.inactiveTab
                        }`}
                      >
                        <Users className="h-3.5 w-3.5" />
                        2 Lớp đấu nhau
                      </button>
                    </div>

                    {/* Open "Quản lý lớp" Modal */}
                    <button
                      type="button"
                      onClick={() => {
                        setManageClassId(activeClassId);
                        setClassModalInitialTab('manage');
                        setIsClassModalOpen(true);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${theme.secondaryButton}`}
                    >
                      <Trophy className="h-3.5 w-3.5 text-amber-300" />
                      Quản lý lớp & Thi đua
                    </button>

                    {/* Go straight to Play Tab */}
                    <button
                      type="button"
                      onClick={() => setLobbyTab('play')}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors whitespace-nowrap ${theme.primaryButton}`}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Sang tab Chơi
                    </button>
                  </div>
                </div>

                {gameMode === 'solo' ? (
                  <div className="mt-4 space-y-4">
                    {/* 9 Classes Selector Strip (6/1 – 6/9) */}
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
                      {classes.map((cls) => {
                        const isSelected = cls.id === activeClassId;
                        return (
                          <button
                            key={cls.id}
                            type="button"
                            onClick={() => setActiveClassId(cls.id)}
                            className={`flex flex-col items-center rounded-xl border px-2 py-2.5 text-center transition-all ${
                              isSelected
                                ? `${theme.accentSoftBg} ${theme.accentBorder} ring-1 ring-white/25 shadow-sm`
                                : `${theme.subPanelBg} ${theme.panelBorder} hover:border-white/35`
                            }`}
                          >
                            <span
                              className={`text-xs sm:text-sm font-extrabold ${
                                isSelected ? theme.textPrimary : theme.textSecondary
                              }`}
                            >
                              {cls.shortName}
                            </span>
                            <span
                              className={`mt-0.5 font-mono text-[10px] font-bold tabular-nums ${
                                cls.competitionPoints > 0 ? 'text-amber-300' : theme.textMuted
                              }`}
                            >
                              {cls.competitionPoints} điểm
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Class 5-Student Roster Bar */}
                    <div
                      className={`rounded-xl border p-4 ${theme.subPanelBg} ${theme.panelBorder}`}
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className={`text-sm font-extrabold ${theme.accentText}`}>
                            {activeClass.name}
                          </span>
                          <span className={theme.textMuted}>· {activeClass.note}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setManageClassId(activeClassId);
                            setClassModalInitialTab('manage');
                            setIsClassModalOpen(true);
                          }}
                          className={`text-xs font-bold underline-offset-2 hover:underline ${theme.accentText}`}
                        >
                          Sửa tên 5 học sinh / điểm {activeClass.shortName} →
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                        {activeClass.students.map((st, idx) => (
                          <div
                            key={st.id}
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${theme.panelBg} ${theme.panelBorder}`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className={`font-mono text-[10px] font-bold ${theme.textMuted}`}>
                                {idx + 1}.
                              </span>
                              <span className={`truncate font-bold ${theme.textPrimary}`}>
                                {st.name}
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-bold text-amber-300 shrink-0 tabular-nums">
                              <Award className="h-3 w-3" />
                              {st.bonusPoints}đ
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* 2-Class Versus Picker (e.g. Lớp 6/1 vs Lớp 6/7) */
                  <div className="mt-4 grid grid-cols-1 items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
                    {/* Class A Card */}
                    <div className={`rounded-xl border p-4 ${theme.teamAActive}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-extrabold ${theme.accentText}`}>
                          Đội 1 — Chọn lớp
                        </span>
                        <select
                          value={teamAClassId}
                          onChange={(e) => {
                            const nextA = e.target.value as ClassId;
                            setTeamAClassId(nextA);
                            if (nextA === teamBClassId) {
                              const alt = classes.find((c) => c.id !== nextA)?.id ?? '6-2';
                              setTeamBClassId(alt);
                            }
                          }}
                          aria-label="Chọn lớp đội 1"
                          className={`rounded-lg border bg-black/35 px-2.5 py-1.5 text-xs font-extrabold outline-none ${theme.accentBorder} ${theme.textPrimary}`}
                        >
                          {classes.map((c) => (
                            <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                              {c.name} ({c.competitionPoints}đ thi đua)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {teamAClass.students.map((s) => (
                          <span
                            key={s.id}
                            className="rounded-md border border-white/15 bg-black/25 px-2.5 py-1 text-xs font-semibold text-white/90"
                          >
                            {s.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* VS Badge */}
                    <div className="flex justify-center">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-full border font-mono text-xs font-black ${theme.subPanelBg} ${theme.accentBorder} ${theme.accentText}`}
                      >
                        VS
                      </span>
                    </div>

                    {/* Class B Card */}
                    <div className={`rounded-xl border p-4 ${theme.teamBActive}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-amber-300">
                          Đội 2 — Chọn lớp
                        </span>
                        <select
                          value={teamBClassId}
                          onChange={(e) => {
                            const nextB = e.target.value as ClassId;
                            setTeamBClassId(nextB);
                            if (nextB === teamAClassId) {
                              const alt = classes.find((c) => c.id !== nextB)?.id ?? '6-1';
                              setTeamAClassId(alt);
                            }
                          }}
                          aria-label="Chọn lớp đội 2"
                          className="rounded-lg border border-amber-400/50 bg-black/35 px-2.5 py-1.5 text-xs font-extrabold text-amber-100 outline-none"
                        >
                          {classes.map((c) => (
                            <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                              {c.name} ({c.competitionPoints}đ thi đua)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {teamBClass.students.map((s) => (
                          <span
                            key={s.id}
                            className="rounded-md border border-white/15 bg-black/25 px-2.5 py-1 text-xs font-semibold text-white/90"
                          >
                            {s.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Full 9-Class Competition Overview & Roster Directory */}
              <section
                aria-labelledby="competition-directory-heading"
                className={`rounded-2xl border p-4 sm:p-5 shadow-lg ${theme.panelBg} ${theme.panelBorder}`}
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3
                      id="competition-directory-heading"
                      className={`text-sm sm:text-base font-extrabold ${theme.textPrimary}`}
                    >
                      Bảng Điểm Thi Đua & Danh Sách 9 Lớp (6/1 – 6/9)
                    </h3>
                    <p className={`text-xs ${theme.textMuted}`}>
                      Xếp hạng theo điểm thi đua · Nhấn vào từng lớp để quản lý học sinh hoặc cộng/trừ điểm
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setManageClassId(activeClassId);
                      setClassModalInitialTab('leaderboard');
                      setIsClassModalOpen(true);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${theme.secondaryButton}`}
                  >
                    <Trophy className="h-3.5 w-3.5 text-amber-300" />
                    Bảng điều chỉnh điểm thi đua
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {rankedClasses.map((cls, rankIdx) => {
                    const isTop = rankIdx === 0 && cls.competitionPoints > 0;
                    const totalStudentBonus = cls.students.reduce(
                      (sum, s) => sum + s.bonusPoints,
                      0
                    );
                    return (
                      <div
                        key={cls.id}
                        className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${
                          isTop
                            ? `${theme.accentSoftBg} ${theme.accentBorder} shadow-md`
                            : `${theme.subPanelBg} ${theme.panelBorder}`
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-black ${
                                  isTop
                                    ? 'bg-amber-400/25 text-amber-300 ring-1 ring-amber-300/40'
                                    : 'bg-white/10 text-white/75'
                                }`}
                              >
                                #{rankIdx + 1}
                              </span>
                              <div>
                                <div className={`text-sm font-extrabold ${theme.textPrimary}`}>
                                  {cls.name}
                                </div>
                                <div className={`text-[11px] ${theme.textMuted}`}>
                                  {cls.wins} thắng · {cls.gamesPlayed} ván
                                </div>
                              </div>
                            </div>

                            <div className="text-right">
                              <div className="font-mono text-base font-black text-amber-300 tabular-nums">
                                {cls.competitionPoints}đ
                              </div>
                              <div className={`text-[10px] ${theme.textMuted}`}>Thi đua</div>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {cls.students.map((st) => (
                              <span
                                key={st.id}
                                className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/25 px-2 py-0.5 text-[11px] font-medium text-white/90"
                              >
                                <span>{st.name}</span>
                                {st.bonusPoints > 0 && (
                                  <span className="font-mono text-[10px] font-bold text-amber-300">
                                    +{st.bonusPoints}
                                  </span>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                          <span className={theme.textMuted}>
                            Tổng điểm thưởng HS:{' '}
                            <strong className="font-mono text-amber-300">
                              {totalStudentBonus}đ
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setManageClassId(cls.id);
                              setClassModalInitialTab('manage');
                              setIsClassModalOpen(true);
                            }}
                            className={`font-bold underline-offset-2 hover:underline ${theme.accentText}`}
                          >
                            Quản lý {cls.shortName} →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </main>
      ) : (
        /* ACTIVE GAME ARENA */
        <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-3 py-3 sm:px-6 sm:py-4 lg:px-8">
          {/* Compact Synchronized Scoreboard & HUD */}
          <div
            className={`mb-2.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3.5 sm:px-4 py-2.5 shadow-lg ${theme.panelBg} ${theme.scoreboardBorder}`}
          >
            {/* Left: Back & Scope */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  clearAllGameTimeouts();
                  setIsTimerRunning(false);
                  setView('lobby');
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${theme.secondaryButton}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Menu chính
              </button>

              <div className="min-w-0">
                <h1 className={`truncate text-sm sm:text-base font-bold ${theme.textPrimary}`}>
                  {gameMode === 'solo' ? `${activeClass.name} · ${activeScopeTitle}` : activeScopeTitle}
                </h1>
                <p className={`text-xs tabular-nums ${theme.textMuted}`}>
                  {cards.length} mảnh · Đã ghép {matchedPairsCount}/{activeQuestions.length} cặp
                </p>
              </div>
            </div>

            {/* Center: Scoreboard */}
            {gameMode === 'solo' ? (
              <div className="flex items-center gap-5 sm:gap-7 font-mono text-sm tabular-nums">
                <div className="text-center">
                  <div className={`font-sans text-[11px] font-medium ${theme.textMuted}`}>
                    Đang lượt
                  </div>
                  <div className={`font-sans text-xs sm:text-sm font-extrabold ${theme.accentText}`}>
                    {currentActivePlayer?.name ?? '—'}
                  </div>
                </div>
                <div className="h-6 w-px bg-white/10" aria-hidden="true" />
                <div className="text-center">
                  <div className={`font-sans text-[11px] font-medium ${theme.textMuted}`}>
                    Lượt lật
                  </div>
                  <div className={`font-extrabold ${theme.textPrimary}`}>{soloMoves}</div>
                </div>
                <div className="h-6 w-px bg-white/10" aria-hidden="true" />
                <div className="text-center">
                  <div className={`font-sans text-[11px] font-medium ${theme.textMuted}`}>
                    Thời gian
                  </div>
                  <div className={`font-extrabold ${theme.accentText}`}>
                    {formatDuration(elapsedSeconds)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 sm:gap-3">
                {/* Class A */}
                <div
                  className={`flex items-center gap-2.5 sm:gap-3 rounded-xl border px-3 sm:px-3.5 py-1.5 transition-all ${
                    currentTurn === 'A'
                      ? theme.teamAActive
                      : `${theme.subPanelBg} border-white/10 opacity-70`
                  }`}
                >
                  <div>
                    <div
                      className={`flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap ${theme.textPrimary}`}
                    >
                      <span>{teams.A.name}</span>
                      {currentTurn === 'A' && (
                        <span className={`text-[10px] font-extrabold ${theme.accentText}`}>
                          · Tới lượt
                        </span>
                      )}
                    </div>
                    {teams.A.streak >= 2 && (
                      <div className="text-[10px] font-semibold text-emerald-300 tabular-nums">
                        Chuỗi ×{teams.A.streak}
                      </div>
                    )}
                  </div>
                  <span
                    className={`font-mono text-lg sm:text-xl font-extrabold tabular-nums ${theme.textPrimary}`}
                  >
                    {teams.A.score}
                  </span>
                </div>

                <span className={`text-xs font-bold ${theme.textMuted}`}>VS</span>

                {/* Class B */}
                <div
                  className={`flex items-center gap-2.5 sm:gap-3 rounded-xl border px-3 sm:px-3.5 py-1.5 transition-all ${
                    currentTurn === 'B'
                      ? theme.teamBActive
                      : `${theme.subPanelBg} border-white/10 opacity-70`
                  }`}
                >
                  <div>
                    <div
                      className={`flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap ${theme.textPrimary}`}
                    >
                      <span>{teams.B.name}</span>
                      {currentTurn === 'B' && (
                        <span className="text-[10px] font-extrabold text-amber-300">
                          · Tới lượt
                        </span>
                      )}
                    </div>
                    {teams.B.streak >= 2 && (
                      <div className="text-[10px] font-semibold text-emerald-300 tabular-nums">
                        Chuỗi ×{teams.B.streak}
                      </div>
                    )}
                  </div>
                  <span
                    className={`font-mono text-lg sm:text-xl font-extrabold tabular-nums ${theme.textPrimary}`}
                  >
                    {teams.B.score}
                  </span>
                </div>
              </div>
            )}

            {/* Right: Classroom Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => startGame()}
                title="Xáo trộn chơi lại ván này"
                aria-label="Xáo trộn chơi lại ván này"
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${theme.secondaryButton}`}
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowSlotNumbers((v) => !v)}
                title={showSlotNumbers ? 'Ẩn số thứ tự ô' : 'Hiện số thứ tự ô'}
                aria-label="Bật tắt số thứ tự trên thẻ"
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                  showSlotNumbers
                    ? `${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText}`
                    : `${theme.subPanelBg} ${theme.panelBorder} ${theme.textMuted}`
                }`}
              >
                <Hash className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={toggleMute}
                title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${theme.secondaryButton}`}
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Chiếu toàn màn hình lớp học'}
                aria-label="Bật tắt chế độ toàn màn hình máy chiếu"
                className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${theme.secondaryButton}`}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* 5-STUDENT TURN ROSTER BAR (Đến lượt ai người đó làm — ai cao nhất +2 điểm!) */}
          {activeTurnClassStudents.length > 0 && (
            <div
              className={`mb-3 rounded-xl border px-3 py-2 ${theme.panelBg} ${theme.panelBorder}`}
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className={`font-bold ${theme.accentText}`}>
                  {gameMode === 'solo'
                    ? `5 học sinh ${activeClass.name} — Đến lượt ai người đó lật thẻ:`
                    : `Đội hình 5 học sinh ${currentTurn === 'A' ? teams.A.name : teams.B.name} đang tới lượt:`}
                </span>
                <span className={theme.textMuted}>
                  Cao điểm nhất ván +2 điểm · Nhấn tên để đổi lượt nhanh
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                {activeTurnClassStudents.map((player, idx) => {
                  const isCurrent = idx === activeTurnLocalIndex % 5;
                  return (
                    <button
                      key={player.studentId}
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        if (gameMode === 'solo') {
                          setActiveStudentIdx(idx);
                        } else if (currentTurn === 'A') {
                          setTeamAStudentIdx(idx);
                        } else {
                          setTeamBStudentIdx(idx);
                        }
                        setStatusTone('neutral');
                        setStatusBanner(`Đã chuyển lượt cho ${player.name} — chọn 2 mảnh ghép!`);
                      }}
                      className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-all ${
                        isCurrent
                          ? `${theme.activeTab} border-transparent ring-2 ring-white/30 shadow-md`
                          : `${theme.subPanelBg} ${theme.panelBorder} ${theme.textSecondary} hover:border-white/35`
                      }`}
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-extrabold">{player.name}</span>
                        {isCurrent && (
                          <span className="ml-1 text-[10px] font-black opacity-90">
                            · Lượt
                          </span>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[11px] font-black tabular-nums ${
                          isCurrent ? 'bg-black/20' : 'bg-white/10'
                        }`}
                      >
                        {player.score}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Interactive Fluid 3D Game Board */}
          <GameBoard
            cards={cards}
            boardSize={activeBoardSize}
            theme={theme}
            isLocked={isLocked}
            showSlotNumbers={showSlotNumbers}
            statusBanner={statusBanner}
            statusTone={statusTone}
            consecutiveMistakes={consecutiveMistakes}
            mistakesTarget={MISTAKES_FOR_HINT}
            activeHintCardsCount={activeHintCardsCount}
            elapsedLabel={gameMode === 'teams' ? formatDuration(elapsedSeconds) : undefined}
            onSelectCard={handleCardSelect}
          />
        </main>
      )}

      {/* "Chuẩn bị ván chơi" Modal — Opened by top "Bắt Đầu Chơi" button after marking a topic */}
      {prepareTopicId && (
        <TopicPrepareModal
          theme={theme}
          topicId={prepareTopicId}
          allQuestions={questions}
          classes={classes}
          activeClassId={activeClassId}
          teamAClassId={teamAClassId}
          teamBClassId={teamBClassId}
          initialBoardSize={boardSize}
          initialGameMode={gameMode}
          onChangeGameMode={setGameMode}
          onChangeActiveClassId={setActiveClassId}
          onChangeTeamAClassId={setTeamAClassId}
          onChangeTeamBClassId={setTeamBClassId}
          onClose={() => setPrepareTopicId(null)}
          onPlayRandom={(topicFilter, targetSz) => {
            setBoardSize(targetSz);
            setCustomPickedQuestions(null);
            setPrepareTopicId(null);
            startGame({
              topicOverride: topicFilter,
              pickedQuestions: null,
              sizeOverride: targetSz,
            });
          }}
          onPlaySelected={(picked, resolvedSize) => {
            setBoardSize(resolvedSize);
            setCustomPickedQuestions(picked);
            setPrepareTopicId(null);
            startGame({ pickedQuestions: picked, sizeOverride: resolvedSize });
          }}
        />
      )}

      {/* "Quản lý lớp & Bảng thi đua (6/1 – 6/9)" Modal */}
      {isClassModalOpen && (
        <ClassManagementModal
          theme={theme}
          classes={classes}
          initialClassId={manageClassId}
          initialTab={classModalInitialTab}
          onClose={() => setIsClassModalOpen(false)}
          onSaveClass={handleSaveSingleClass}
          onResetAllScores={handleResetAllClassScores}
          onRestoreDefaults={handleRestoreDefaultClasses}
        />
      )}

      {/* "Quản lý Ngân hàng" Modal (Hidden Answers in List + Add/Edit Popup + Firebase Sync) */}
      {isBankModalOpen && (
        <QuestionBankModal
          theme={theme}
          questions={questions}
          initialTopicFilter={lastTopicId}
          initialBoardSize={boardSize}
          cloudUserName={cloudDisplayName}
          isSyncingCloud={isCloudSyncing}
          onSignInGoogle={handleSignInGoogle}
          onClose={() => setIsBankModalOpen(false)}
          onAddQuestion={handleAddQuestion}
          onEditQuestion={handleEditQuestion}
          onDeleteQuestion={handleDeleteQuestion}
          onReplaceAllQuestions={handleReplaceAllQuestions}
          onRestoreDefaults={handleRestoreDefaultBank}
          onPlayRandom={(topicFilter, targetSz) => {
            setBoardSize(targetSz);
            setCustomPickedQuestions(null);
            setIsBankModalOpen(false);
            startGame({
              topicOverride: topicFilter,
              pickedQuestions: null,
              sizeOverride: targetSz,
            });
          }}
          onPlaySelected={(picked, resolvedSize) => {
            setBoardSize(resolvedSize);
            setCustomPickedQuestions(picked);
            setIsBankModalOpen(false);
            startGame({ pickedQuestions: picked, sizeOverride: resolvedSize });
          }}
        />
      )}

      {isGitHubModalOpen && (
        <GitHubConnectModal
          theme={theme}
          questions={questions}
          classes={classes}
          onClose={() => setIsGitHubModalOpen(false)}
          onUserChange={setGithubUser}
          onImportBackup={handleImportFromGitHub}
          onNotify={showToast}
        />
      )}

      {isRulesOpen && (
        <RulesModal theme={theme} onClose={() => setIsRulesOpen(false)} />
      )}

      {isVictoryOpen && (
        <VictoryModal
          theme={theme}
          mode={gameMode}
          activeClassName={activeClass.name}
          scopeTitle={activeScopeTitle}
          boardSize={activeBoardSize}
          totalPairs={activeQuestions.length}
          soloMoves={soloMoves}
          elapsedSeconds={elapsedSeconds}
          hintsUsedCount={totalHintsTriggered}
          isNewRecord={isNewRecord}
          personalRecord={records[getRecordKey(activeScopeId, activeBoardSize)]}
          teams={teams}
          matchPlayers={matchPlayers}
          mvpStudentIds={mvpStudentIds}
          awardSummary={awardSummary}
          activeQuestions={activeQuestions}
          onPlayAgain={() => startGame()}
          onBackToLobby={() => {
            setIsVictoryOpen(false);
            setView('lobby');
          }}
        />
      )}
    </div>
  );
}
