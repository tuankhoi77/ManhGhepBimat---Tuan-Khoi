import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderGit2,
  GitBranch,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Unlock,
  X,
} from 'lucide-react';
import { normalizeClassList } from '../data/classes';
import { AppTheme } from '../data/themes';
import { ClassRoom, QuestionItem, TopicId } from '../types';

export interface GitHubUserInfo {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
}

interface GitHubRepoItem {
  id: number;
  name: string;
  owner: string;
  fullName: string;
  isPrivate: boolean;
  htmlUrl: string;
  description: string;
  defaultBranch: string;
  updatedAt: string;
}

interface GitHubConnectModalProps {
  theme: AppTheme;
  questions: QuestionItem[];
  classes: ClassRoom[];
  onClose: () => void;
  onUserChange: (user: GitHubUserInfo | null) => void;
  onImportBackup: (imported: { questions?: QuestionItem[]; classes?: ClassRoom[] }) => void;
  onNotify: (msg: string) => void;
}

const VALID_TOPIC_IDS: Set<string> = new Set([
  'hinh-hoc',
  'so-nguyen',
  'ucln-bcnn',
  'phan-so',
  'tim-x',
]);

function normalizeImportedQuestions(raw: unknown): QuestionItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: QuestionItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as Partial<QuestionItem> | null;
    if (!item || typeof item !== 'object') continue;
    const q = typeof item.question === 'string' ? item.question.trim() : '';
    const a = typeof item.answer === 'string' ? item.answer.trim() : '';
    const topicId =
      typeof item.topicId === 'string' && VALID_TOPIC_IDS.has(item.topicId)
        ? (item.topicId as TopicId)
        : 'so-nguyen';
    if (!q || !a) continue;
    cleaned.push({
      id:
        typeof item.id === 'string' && item.id.trim().length > 0
          ? item.id.trim().slice(0, 64)
          : `gh_q_${Date.now()}_${i}`,
      topicId,
      question: q.slice(0, 220),
      answer: a.slice(0, 120),
    });
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function isSafeHttpsLink(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export const GitHubConnectModal: React.FC<GitHubConnectModalProps> = ({
  theme,
  questions,
  classes,
  onClose,
  onUserChange,
  onImportBackup,
  onNotify,
}) => {
  const [isLoadingStatus, setIsLoadingStatus] = useState<boolean>(true);
  const [isConfigured, setIsConfigured] = useState<boolean>(false);
  const [callbackUrl, setCallbackUrl] = useState<string>(
    `${window.location.origin}/auth/github/callback`
  );
  const [user, setUser] = useState<GitHubUserInfo | null>(null);
  const [repos, setRepos] = useState<GitHubRepoItem[]>([]);
  const [isLoadingRepos, setIsLoadingRepos] = useState<boolean>(false);
  const [selectedRepoFullName, setSelectedRepoFullName] = useState<string>('');
  const [filePath, setFilePath] = useState<string>('mathflip-pro6-backup.json');
  const [commitMessage, setCommitMessage] = useState<string>(
    'Sao lưu ngân hàng Toán 6 & bảng điểm lớp 6/1–6/9'
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isDeployingHtml, setIsDeployingHtml] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [isConnecting, setIsConnecting] = useState<boolean>(false);
  const [isCreatingRepo, setIsCreatingRepo] = useState<boolean>(false);
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [newRepoName, setNewRepoName] = useState<string>('mathflip-pro-6-data');
  const [newRepoPrivate, setNewRepoPrivate] = useState<boolean>(true);
  const [copiedCallback, setCopiedCallback] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lastSyncedUrl, setLastSyncedUrl] = useState<string | null>(null);

  const fetchRepos = useCallback(async () => {
    setIsLoadingRepos(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/github/repos', { credentials: 'include' });
      const data = (await res.json()) as { repos?: GitHubRepoItem[]; error?: string };
      if (!res.ok) {
        if (res.status === 401) {
          setUser(null);
          onUserChange(null);
        }
        setErrorMsg(data.error || 'Không thể tải danh sách Repository.');
        return;
      }
      const list = Array.isArray(data.repos) ? data.repos : [];
      setRepos(list);
      if (list.length > 0 && !selectedRepoFullName) {
        setSelectedRepoFullName(list[0].fullName);
      }
    } catch {
      setErrorMsg('Không thể kết nối tới máy chủ để tải danh sách Repository.');
    } finally {
      setIsLoadingRepos(false);
    }
  }, [onUserChange, selectedRepoFullName]);

  const fetchStatus = useCallback(async () => {
    setIsLoadingStatus(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/github/status', { credentials: 'include' });
      if (!res.ok) {
        throw new Error('Status failed');
      }
      const data = (await res.json()) as {
        configured: boolean;
        callbackUrl: string;
        connected: boolean;
        user: GitHubUserInfo | null;
      };
      setIsConfigured(Boolean(data.configured));
      if (data.callbackUrl) {
        setCallbackUrl(data.callbackUrl);
      }
      setUser(data.user ?? null);
      onUserChange(data.user ?? null);
      if (data.connected && data.user) {
        void fetchRepos();
      }
    } catch {
      setErrorMsg('Không thể kiểm tra trạng thái kết nối GitHub.');
    } finally {
      setIsLoadingStatus(false);
    }
  }, [fetchRepos, onUserChange]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  // Listen for OAuth popup completion via cross-origin postMessage
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (
        origin !== window.location.origin &&
        !origin.endsWith('.run.app') &&
        !origin.includes('localhost')
      ) {
        return;
      }
      if (event.data?.type === 'GITHUB_OAUTH_SUCCESS') {
        setIsConnecting(false);
        setSuccessMsg('Đã kết nối tài khoản GitHub thành công!');
        onNotify('Kết nối GitHub thành công!');
        void fetchStatus();
      } else if (event.data?.type === 'GITHUB_OAUTH_ERROR') {
        setIsConnecting(false);
        setErrorMsg('Quá trình xác thực GitHub đã bị hủy hoặc chưa hoàn tất.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [fetchStatus, onNotify]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleConnectGitHub = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsConnecting(true);
    try {
      const res = await fetch('/api/auth/github/url', { credentials: 'include' });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setIsConnecting(false);
        setErrorMsg(data.error || 'Chưa cấu hình GitHub OAuth trên máy chủ.');
        return;
      }

      // Open GitHub OAuth provider authorization URL directly in popup
      const popup = window.open(data.url, 'github_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setIsConnecting(false);
        setErrorMsg('Trình duyệt đang chặn cửa sổ bật lên (popup). Hãy cho phép popup rồi thử lại.');
      }
    } catch {
      setIsConnecting(false);
      setErrorMsg('Không thể khởi tạo phiên kết nối GitHub.');
    }
  };

  const handleDisconnect = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await fetch('/api/auth/github/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'MathFlip-GitHub',
        },
      });
      setUser(null);
      setRepos([]);
      setSelectedRepoFullName('');
      setLastSyncedUrl(null);
      onUserChange(null);
      onNotify('Đã ngắt kết nối tài khoản GitHub.');
    } catch {
      setErrorMsg('Không thể đăng xuất khỏi GitHub lúc này.');
    }
  };

  const handleCreateRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmed = newRepoName.trim();
    if (!trimmed) {
      setErrorMsg('Vui lòng nhập tên Repository mới.');
      return;
    }

    setIsCreatingRepo(true);
    try {
      const res = await fetch('/api/github/create-repo', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MathFlip-GitHub',
        },
        body: JSON.stringify({
          name: trimmed,
          isPrivate: newRepoPrivate,
          description: 'Dữ liệu MathFlip Pro 6 — Ngân hàng câu hỏi Toán 6 & Danh sách lớp 6/1–6/9',
        }),
      });
      const data = (await res.json()) as { repo?: GitHubRepoItem; error?: string };
      if (!res.ok || !data.repo) {
        setErrorMsg(data.error || 'Không thể tạo Repository mới.');
        return;
      }
      setRepos((prev) => [data.repo!, ...prev]);
      setSelectedRepoFullName(data.repo.fullName);
      setShowCreateForm(false);
      setSuccessMsg(`Đã tạo thành công kho lưu trữ ${data.repo.fullName} trên GitHub!`);
      onNotify(`Đã tạo Repository ${data.repo.fullName}`);
    } catch {
      setErrorMsg('Không thể kết nối GitHub để tạo Repository.');
    } finally {
      setIsCreatingRepo(false);
    }
  };

  const selectedRepo = repos.find((r) => r.fullName === selectedRepoFullName) ?? null;

  const handlePushBackup = async () => {
    if (!selectedRepo) {
      setErrorMsg('Vui lòng chọn 1 Repository để lưu dữ liệu.');
      return;
    }
    setIsSyncing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setLastSyncedUrl(null);

    try {
      const payload = {
        app: 'MathFlip Pro 6',
        version: 1,
        exportedAt: new Date().toISOString(),
        summary: {
          totalQuestions: questions.length,
          totalClasses: classes.length,
        },
        questions,
        classes,
      };

      const res = await fetch('/api/github/sync-backup', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MathFlip-GitHub',
        },
        body: JSON.stringify({
          owner: selectedRepo.owner,
          repo: selectedRepo.name,
          filePath: filePath.trim() || 'mathflip-pro6-backup.json',
          commitMessage: commitMessage.trim() || 'Sao lưu dữ liệu MathFlip Pro 6',
          payload,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        fileUrl?: string;
        path?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Không thể đẩy dữ liệu lên GitHub.');
        return;
      }

      setLastSyncedUrl(isSafeHttpsLink(data.fileUrl));
      setSuccessMsg(
        `Đã đẩy thành công ${questions.length} câu hỏi & ${classes.length} lớp (6/1–6/9) vào ${selectedRepo.fullName}/${data.path}!`
      );
      onNotify(`Đã sao lưu dữ liệu lên GitHub (${selectedRepo.name})!`);
    } catch {
      setErrorMsg('Lỗi mạng khi đẩy dữ liệu lên GitHub.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeploySingleHtml = async () => {
    if (!selectedRepo) {
      setErrorMsg('Vui lòng chọn 1 Repository để đẩy tệp index.html.');
      return;
    }
    setIsDeployingHtml(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setLastSyncedUrl(null);

    try {
      const res = await fetch('/api/github/deploy-single-html', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MathFlip-GitHub',
        },
        body: JSON.stringify({
          owner: selectedRepo.owner,
          repo: selectedRepo.name,
          commitMessage: 'Đẩy bản gộp MathFlip Pro 6 (1 file index.html duy nhất)',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        fileUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Không thể đẩy tệp index.html lên GitHub.');
        return;
      }

      setLastSyncedUrl(isSafeHttpsLink(data.fileUrl));
      setSuccessMsg(
        `Đã đẩy thành công toàn bộ game (1 file index.html duy nhất) lên ${selectedRepo.fullName}/index.html!`
      );
      onNotify(`Đã đẩy index.html lên GitHub (${selectedRepo.name})!`);
    } catch {
      setErrorMsg('Lỗi mạng khi đẩy index.html lên GitHub.');
    } finally {
      setIsDeployingHtml(false);
    }
  };

  const handlePullBackup = async () => {
    if (!selectedRepo) {
      setErrorMsg('Vui lòng chọn 1 Repository để tải dữ liệu về.');
      return;
    }
    setIsImporting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/github/import-backup', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MathFlip-GitHub',
        },
        body: JSON.stringify({
          owner: selectedRepo.owner,
          repo: selectedRepo.name,
          filePath: filePath.trim() || 'mathflip-pro6-backup.json',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        payload?: { questions?: unknown; classes?: unknown };
        error?: string;
      };
      if (!res.ok || !data.ok || !data.payload) {
        setErrorMsg(data.error || 'Không thể tải tệp sao lưu từ GitHub.');
        return;
      }

      const normalizedQuestions = normalizeImportedQuestions(data.payload.questions);
      const normalizedClasses = Array.isArray(data.payload.classes)
        ? normalizeClassList(data.payload.classes)
        : undefined;

      if (!normalizedQuestions && !normalizedClasses) {
        setErrorMsg('Tệp trên GitHub không chứa dữ liệu câu hỏi hoặc danh sách lớp hợp lệ.');
        return;
      }

      onImportBackup({
        questions: normalizedQuestions,
        classes: normalizedClasses,
      });

      setSuccessMsg(
        `Đã khôi phục từ ${selectedRepo.fullName}: ${normalizedQuestions ? `${normalizedQuestions.length} câu hỏi` : 'giữ nguyên câu hỏi'} & ${normalizedClasses ? '9 lớp (6/1–6/9)' : 'giữ nguyên lớp'}.`
      );
    } catch {
      setErrorMsg('Lỗi mạng khi tải dữ liệu từ GitHub.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 2000);
    } catch {
      onNotify('Hãy bôi đen và sao chép đường dẫn Callback ở khung phía trên.');
    }
  };

  const safeProfileUrl = isSafeHttpsLink(user?.html_url);
  const safeAvatarUrl = isSafeHttpsLink(user?.avatar_url);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${theme.panelBg} ${theme.panelBorder} ${theme.textPrimary}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${theme.accentSoftBg} ${theme.accentBorder} ${theme.accentText}`}
            >
              <GitBranch className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 id="github-modal-title" className="truncate text-base font-extrabold">
                Kết nối GitHub — Sao lưu & Đồng bộ Kho lưu trữ
              </h2>
              <p className={`truncate text-xs ${theme.textMuted}`}>
                Kết nối tài khoản GitHub qua OAuth để lưu trữ ngân hàng Toán 6 & bảng điểm lớp 6/1–6/9
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại GitHub"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {errorMsg && (
            <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs font-semibold text-rose-200">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-200">
              <span>{successMsg}</span>
              {lastSyncedUrl && (
                <a
                  href={lastSyncedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline hover:text-white"
                >
                  Xem tệp trên GitHub
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}

          {isLoadingStatus ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs font-semibold text-white/70">
              <RefreshCw className="h-4 w-4 animate-spin" />
              Đang kiểm tra kết nối GitHub...
            </div>
          ) : !user ? (
            <div className="space-y-4">
              {/* Connect CTA Card */}
              <div className={`rounded-xl border p-5 ${theme.subPanelBg} ${theme.panelBorder}`}>
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h3 className="text-sm font-extrabold">
                      {isConfigured
                        ? 'Sẵn sàng kết nối tài khoản GitHub'
                        : 'Cần cấu hình GitHub OAuth trong Secrets'}
                    </h3>
                    <p className={`mt-1 text-xs leading-relaxed ${theme.textSecondary}`}>
                      {isConfigured
                        ? 'Đăng nhập bằng cửa sổ GitHub OAuth an toàn để xem danh sách Repository, tạo kho mới và sao lưu/khôi phục toàn bộ dữ liệu MathFlip Pro 6.'
                        : 'Để kích hoạt đăng nhập GitHub OAuth thật, hãy tạo OAuth App trên GitHub và thêm 2 khóa bí mật GITHUB_CLIENT_ID và GITHUB_CLIENT_SECRET vào mục Secrets.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!isConfigured || isConnecting}
                    onClick={handleConnectGitHub}
                    className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap shrink-0 ${
                      isConfigured
                        ? `${theme.primaryButton} shadow-md hover:brightness-110`
                        : 'border border-white/10 bg-black/40 text-white/35 cursor-not-allowed'
                    }`}
                  >
                    <GitBranch className="h-4 w-4" />
                    <span>{isConnecting ? 'Đang mở GitHub...' : 'Kết nối GitHub'}</span>
                  </button>
                </div>
              </div>

              {/* OAuth App Callback Reference */}
              <div className={`rounded-xl border p-4 text-xs ${theme.subPanelBg} ${theme.panelBorder}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold">Thông số Authorization Callback URL</span>
                  <a
                    href="https://github.com/settings/developers"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 font-bold hover:underline ${theme.accentText}`}
                  >
                    Mở GitHub Developer Settings
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <code className="flex-1 overflow-x-auto rounded-lg border border-white/10 bg-black/35 px-3 py-2 font-mono text-[11px] text-emerald-200">
                    {callbackUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyCallback}
                    className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap ${theme.secondaryButton}`}
                  >
                    {copiedCallback ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                        Đã chép
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Sao chép
                      </>
                    )}
                  </button>
                </div>

                <p className={`mt-2.5 text-[11px] leading-relaxed ${theme.textMuted}`}>
                  Biến môi trường cần đặt trong phần <strong>Secrets</strong>:{' '}
                  <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">
                    GITHUB_CLIENT_ID
                  </code>{' '}
                  và{' '}
                  <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">
                    GITHUB_CLIENT_SECRET
                  </code>
                  . Khóa bí mật luôn nằm trên máy chủ và không bao giờ lộ ra trình duyệt.
                </p>
              </div>
            </div>
          ) : (
            /* CONNECTED VIEW */
            <div className="space-y-4">
              {/* Connected Account Header */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${theme.subPanelBg} ${theme.accentBorder}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {safeAvatarUrl ? (
                    <img
                      src={safeAvatarUrl}
                      alt={user.login}
                      className="h-11 w-11 rounded-full border border-white/25 object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 font-bold">
                      {user.login.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-extrabold">
                        {user.name || user.login}
                      </span>
                      <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        Đã kết nối
                      </span>
                    </div>
                    <div className={`flex items-center gap-2 text-xs ${theme.textMuted}`}>
                      <span>@{user.login}</span>
                      <span>·</span>
                      <span>{user.public_repos} repo công khai</span>
                      {safeProfileUrl && (
                        <a
                          href={safeProfileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-0.5 font-semibold hover:underline ${theme.accentText}`}
                        >
                          Trang GitHub
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-500/25"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Ngắt kết nối
                </button>
              </div>

              {/* Repository Picker & Create New Repo */}
              <div className={`rounded-xl border p-4 ${theme.subPanelBg} ${theme.panelBorder}`}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FolderGit2 className={`h-4 w-4 ${theme.accentText}`} />
                    <span className="text-xs sm:text-sm font-extrabold">
                      Chọn Repository GitHub ({repos.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${theme.secondaryButton}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Tạo Repo mới
                    </button>
                    <button
                      type="button"
                      disabled={isLoadingRepos}
                      onClick={() => void fetchRepos()}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold ${theme.secondaryButton}`}
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isLoadingRepos ? 'animate-spin' : ''}`} />
                      Làm mới
                    </button>
                  </div>
                </div>

                {showCreateForm && (
                  <form
                    onSubmit={handleCreateRepo}
                    className="mb-3 flex flex-col gap-2.5 rounded-xl border border-white/15 bg-black/25 p-3 sm:flex-row sm:items-center"
                  >
                    <input
                      type="text"
                      value={newRepoName}
                      onChange={(e) => setNewRepoName(e.target.value)}
                      placeholder="vd: mathflip-pro-6-data"
                      className="flex-1 rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-white/40"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/85 whitespace-nowrap cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newRepoPrivate}
                        onChange={(e) => setNewRepoPrivate(e.target.checked)}
                        className="rounded"
                      />
                      Riêng tư (Private)
                    </label>
                    <button
                      type="submit"
                      disabled={isCreatingRepo}
                      className={`rounded-lg px-3.5 py-2 text-xs font-extrabold whitespace-nowrap ${theme.primaryButton}`}
                    >
                      {isCreatingRepo ? 'Đang tạo...' : 'Tạo ngay'}
                    </button>
                  </form>
                )}

                {isLoadingRepos ? (
                  <div className="py-5 text-center text-xs text-white/60">
                    Đang tải danh sách kho lưu trữ từ GitHub...
                  </div>
                ) : repos.length === 0 ? (
                  <div className="py-5 text-center text-xs text-white/60">
                    Chưa có Repository nào. Bạn hãy bấm “Tạo Repo mới” ở góc trên.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <select
                      value={selectedRepoFullName}
                      onChange={(e) => setSelectedRepoFullName(e.target.value)}
                      aria-label="Chọn kho lưu trữ GitHub"
                      className="w-full rounded-xl border border-white/20 bg-black/35 px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-white/45"
                    >
                      {repos.map((r) => (
                        <option key={r.id} value={r.fullName} className="bg-slate-900 text-white">
                          {r.fullName} {r.isPrivate ? '(Riêng tư)' : '(Công khai)'}
                        </option>
                      ))}
                    </select>

                    {selectedRepo && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/70">
                        <span className="inline-flex items-center gap-1.5">
                          {selectedRepo.isPrivate ? (
                            <Lock className="h-3.5 w-3.5 text-amber-300" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5 text-emerald-300" />
                          )}
                          Nhánh mặc định: <strong className="text-white">{selectedRepo.defaultBranch}</strong>
                        </span>
                        {isSafeHttpsLink(selectedRepo.htmlUrl) && (
                          <a
                            href={selectedRepo.htmlUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1 font-bold hover:underline ${theme.accentText}`}
                          >
                            Mở trên GitHub
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Sync Actions: Push & Pull Backup */}
              <div className={`rounded-xl border p-4 space-y-3 ${theme.subPanelBg} ${theme.panelBorder}`}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={`mb-1 block text-[11px] font-bold ${theme.textMuted}`}>
                      Đường dẫn tệp trên GitHub
                    </label>
                    <input
                      type="text"
                      value={filePath}
                      onChange={(e) => setFilePath(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-black/35 px-3 py-2 font-mono text-xs text-white outline-none focus:border-white/40"
                    />
                  </div>
                  <div>
                    <label className={`mb-1 block text-[11px] font-bold ${theme.textMuted}`}>
                      Lời nhắn Commit
                    </label>
                    <input
                      type="text"
                      value={commitMessage}
                      onChange={(e) => setCommitMessage(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-xs text-white outline-none focus:border-white/40"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                  <button
                    type="button"
                    disabled={!selectedRepo || isSyncing || isImporting || isDeployingHtml}
                    onClick={handlePushBackup}
                    className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all ${
                      selectedRepo
                        ? `${theme.primaryButton} hover:brightness-110`
                        : 'bg-white/10 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    <CloudUpload className="h-4 w-4" />
                    <span>
                      {isSyncing
                        ? 'Đang đẩy lên GitHub...'
                        : `Đẩy sao lưu (${questions.length} câu & 9 lớp)`}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!selectedRepo || isSyncing || isImporting || isDeployingHtml}
                    onClick={handlePullBackup}
                    className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                      selectedRepo
                        ? theme.secondaryButton
                        : 'bg-white/10 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    <CloudDownload className="h-4 w-4" />
                    <span>{isImporting ? 'Đang tải về...' : 'Tải sao lưu từ GitHub về web'}</span>
                  </button>
                </div>

                {/* Push / Download Single Self-Contained index.html */}
                <div className="flex flex-col gap-2 border-t border-white/10 pt-3 sm:flex-row">
                  <button
                    type="button"
                    disabled={!selectedRepo || isSyncing || isImporting || isDeployingHtml}
                    onClick={handleDeploySingleHtml}
                    className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all ${
                      selectedRepo
                        ? theme.secondaryButton
                        : 'bg-white/10 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    <FileCode2 className="h-4 w-4 text-amber-300" />
                    <span>
                      {isDeployingHtml
                        ? 'Đang đẩy index.html...'
                        : 'Đẩy 1 file index.html lên GitHub'}
                    </span>
                  </button>

                  <a
                    href="/api/export/single-html"
                    download="index.html"
                    className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${theme.secondaryButton}`}
                  >
                    <Download className="h-4 w-4" />
                    <span>Tải về máy (index.html)</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
