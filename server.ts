import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'mathflip_gh_sid';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const REPO_SEGMENT_REGEX = /^[A-Za-z0-9_.-]{1,100}$/;
const FILE_PATH_REGEX = /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)*$/;

interface GitHubUserProfile {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
}

interface GitHubSession {
  accessToken: string;
  user: GitHubUserProfile;
  createdAt: number;
}

interface PendingOAuthState {
  createdAt: number;
}

const pendingStates = new Map<string, PendingOAuthState>();
const sessions = new Map<string, GitHubSession>();

function cleanupExpiredMaps(): void {
  const now = Date.now();
  for (const [stateKey, meta] of pendingStates.entries()) {
    if (now - meta.createdAt > STATE_TTL_MS) {
      pendingStates.delete(stateKey);
    }
  }
  for (const [sid, session] of sessions.entries()) {
    if (now - session.createdAt > SESSION_TTL_MS) {
      sessions.delete(sid);
    }
  }
}

function getAppBaseUrl(): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  return `http://localhost:${PORT}`;
}

function getGitHubCallbackUrl(): string {
  return `${getAppBaseUrl()}/auth/github/callback`;
}

function isGitHubConfigured(): boolean {
  return Boolean(
    process.env.GITHUB_CLIENT_ID &&
      process.env.GITHUB_CLIENT_ID.trim().length > 0 &&
      process.env.GITHUB_CLIENT_SECRET &&
      process.env.GITHUB_CLIENT_SECRET.trim().length > 0
  );
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function setSessionCookie(res: Response, sid: string): void {
  const maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sid)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function getSessionFromRequest(req: Request): { sid: string; session: GitHubSession } | null {
  cleanupExpiredMaps();
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE_NAME];
  if (!sid) return null;
  const session = sessions.get(sid);
  if (!session) return null;
  return { sid, session };
}

function verifyMutationCsrf(req: Request, res: Response, next: NextFunction): void {
  const requestedWith = req.headers['x-requested-with'];
  const originHeader = req.headers.origin;

  if (requestedWith !== 'MathFlip-GitHub') {
    res.status(403).json({ error: 'Yêu cầu thiếu xác thực tiêu đề bảo mật.' });
    return;
  }

  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host;
      const expectedHost =
        (typeof req.headers['x-forwarded-host'] === 'string'
          ? req.headers['x-forwarded-host'].split(',')[0].trim()
          : undefined) || req.headers.host;

      let appUrlHost = '';
      try {
        appUrlHost = new URL(getAppBaseUrl()).host;
      } catch {
        appUrlHost = '';
      }

      if (originHost !== expectedHost && originHost !== appUrlHost) {
        res.status(403).json({ error: 'Nguồn gốc yêu cầu không hợp lệ.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Nguồn gốc yêu cầu không hợp lệ.' });
      return;
    }
  }

  next();
}

function isSafeHttpsUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeRepoFilePath(rawPath: unknown): string | null {
  if (typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim().replace(/^\/+/, '');
  if (!trimmed || trimmed.length > 120 || trimmed.includes('..')) {
    return null;
  }
  if (!FILE_PATH_REGEX.test(trimmed)) {
    return null;
  }
  return trimmed;
}

async function githubApiRequest<T>(
  endpointPath: string,
  accessToken: string,
  options: { method?: string; body?: unknown } = {}
): Promise<{ ok: boolean; status: number; data: T | null; errorMessage?: string }> {
  const response = await fetch(`https://api.github.com${endpointPath}`, {
    method: options.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'MathFlip-Pro-6',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const errMsg =
      parsed && typeof parsed === 'object' && 'message' in parsed && typeof parsed.message === 'string'
        ? parsed.message
        : `GitHub API error (${response.status})`;
    return { ok: false, status: response.status, data: null, errorMessage: errMsg };
  }

  return { ok: true, status: response.status, data: parsed as T };
}

function escapeHtmlText(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderPopupResultHtml(success: boolean, message: string): string {
  const safeMsg = escapeHtmlText(message);
  const eventType = success ? 'GITHUB_OAUTH_SUCCESS' : 'GITHUB_OAUTH_ERROR';
  return `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>MathFlip Pro 6 — Kết nối GitHub</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #0b221a;
        color: #f8fafc;
        font-family: system-ui, -apple-system, sans-serif;
        padding: 24px;
        text-align: center;
      }
      .card {
        max-width: 420px;
        padding: 24px;
        border-radius: 16px;
        border: 1px solid rgba(255,255,255,0.16);
        background: rgba(15, 23, 42, 0.72);
      }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 13px; color: #cbd5e1; margin: 0; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${success ? 'Kết nối GitHub thành công!' : 'Chưa thể kết nối GitHub'}</h1>
      <p>${safeMsg}</p>
    </div>
    <script>
      (function () {
        if (window.opener) {
          window.opener.postMessage({ type: ${JSON.stringify(eventType)} }, '*');
          setTimeout(function () { window.close(); }, ${success ? 400 : 1800});
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}

async function createServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // 1. GitHub OAuth status & callback info
  app.get('/api/auth/github/status', (req: Request, res: Response) => {
    const active = getSessionFromRequest(req);
    res.json({
      configured: isGitHubConfigured(),
      callbackUrl: getGitHubCallbackUrl(),
      connected: Boolean(active),
      user: active ? active.session.user : null,
    });
  });

  // 2. Construct GitHub OAuth Provider Authorization URL (opened directly in popup)
  app.get('/api/auth/github/url', (_req: Request, res: Response) => {
    cleanupExpiredMaps();

    if (!isGitHubConfigured()) {
      res.status(503).json({
        error: 'Chưa cấu hình GITHUB_CLIENT_ID và GITHUB_CLIENT_SECRET trên máy chủ.',
        callbackUrl: getGitHubCallbackUrl(),
      });
      return;
    }

    const state = crypto.randomBytes(24).toString('hex');
    pendingStates.set(state, { createdAt: Date.now() });

    const params = new URLSearchParams({
      client_id: process.env.GITHUB_CLIENT_ID!.trim(),
      redirect_uri: getGitHubCallbackUrl(),
      scope: 'read:user repo',
      state,
    });

    res.json({
      url: `https://github.com/login/oauth/authorize?${params.toString()}`,
    });
  });

  // 3. GitHub OAuth Callback Handler (handles with & without trailing slash)
  const handleGitHubCallback = async (req: Request, res: Response): Promise<void> => {
    cleanupExpiredMaps();
    const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    const state = typeof req.query.state === 'string' ? req.query.state.trim() : '';
    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

    if (oauthError) {
      res
        .status(400)
        .send(renderPopupResultHtml(false, 'Bạn đã hủy hoặc từ chối quyền truy cập GitHub.'));
      return;
    }

    if (!code || !state || !pendingStates.has(state)) {
      res
        .status(400)
        .send(
          renderPopupResultHtml(
            false,
            'Phiên xác thực GitHub không hợp lệ hoặc đã hết hạn. Vui lòng thử kết nối lại.'
          )
        );
      return;
    }

    // One-time state consumption
    pendingStates.delete(state);

    if (!isGitHubConfigured()) {
      res
        .status(503)
        .send(renderPopupResultHtml(false, 'Thiếu cấu hình GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET.'));
      return;
    }

    try {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': 'MathFlip-Pro-6',
        },
        body: JSON.stringify({
          client_id: process.env.GITHUB_CLIENT_ID!.trim(),
          client_secret: process.env.GITHUB_CLIENT_SECRET!.trim(),
          code,
          redirect_uri: getGitHubCallbackUrl(),
        }),
      });

      const tokenData = (await tokenRes.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };

      if (!tokenRes.ok || !tokenData.access_token) {
        res
          .status(400)
          .send(
            renderPopupResultHtml(
              false,
              tokenData.error_description || 'Không thể đổi mã xác thực với GitHub.'
            )
          );
        return;
      }

      const profileRes = await githubApiRequest<{
        id: number;
        login: string;
        name: string | null;
        avatar_url: string;
        html_url: string;
        public_repos: number;
      }>('/user', tokenData.access_token);

      if (!profileRes.ok || !profileRes.data) {
        res
          .status(502)
          .send(renderPopupResultHtml(false, 'Không thể tải thông tin tài khoản GitHub.'));
        return;
      }

      const user: GitHubUserProfile = {
        id: profileRes.data.id,
        login: profileRes.data.login,
        name: profileRes.data.name,
        avatar_url: isSafeHttpsUrl(profileRes.data.avatar_url),
        html_url: isSafeHttpsUrl(profileRes.data.html_url),
        public_repos: Number(profileRes.data.public_repos) || 0,
      };

      const sid = crypto.randomBytes(32).toString('hex');
      sessions.set(sid, {
        accessToken: tokenData.access_token,
        user,
        createdAt: Date.now(),
      });

      setSessionCookie(res, sid);
      res
        .status(200)
        .send(
          renderPopupResultHtml(
            true,
            `Đã kết nối tài khoản @${user.login}. Cửa sổ này sẽ tự đóng lại.`
          )
        );
    } catch {
      res
        .status(500)
        .send(renderPopupResultHtml(false, 'Có lỗi kết nối tới máy chủ GitHub. Vui lòng thử lại.'));
    }
  };

  app.get(['/auth/github/callback', '/auth/github/callback/'], (req, res) => {
    void handleGitHubCallback(req, res);
  });

  // 4. Logout from GitHub session
  app.post('/api/auth/github/logout', verifyMutationCsrf, (req: Request, res: Response) => {
    const active = getSessionFromRequest(req);
    if (active) {
      sessions.delete(active.sid);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // 5. List authenticated user's GitHub repositories
  app.get('/api/github/repos', async (req: Request, res: Response) => {
    const active = getSessionFromRequest(req);
    if (!active) {
      res.status(401).json({ error: 'Vui lòng kết nối tài khoản GitHub trước.' });
      return;
    }

    try {
      const apiRes = await githubApiRequest<
        Array<{
          id: number;
          name: string;
          full_name: string;
          private: boolean;
          html_url: string;
          description: string | null;
          default_branch: string;
          updated_at: string;
          owner?: { login?: string };
        }>
      >('/user/repos?sort=updated&per_page=30&affiliation=owner,collaborator', active.session.accessToken);

      if (!apiRes.ok || !Array.isArray(apiRes.data)) {
        if (apiRes.status === 401) {
          sessions.delete(active.sid);
          clearSessionCookie(res);
        }
        res.status(apiRes.status || 502).json({
          error: apiRes.errorMessage || 'Không thể tải danh sách Repository từ GitHub.',
        });
        return;
      }

      const repos = apiRes.data.map((r) => ({
        id: r.id,
        name: r.name,
        owner: r.owner?.login || active.session.user.login,
        fullName: r.full_name,
        isPrivate: Boolean(r.private),
        htmlUrl: isSafeHttpsUrl(r.html_url),
        description: r.description ?? '',
        defaultBranch: r.default_branch || 'main',
        updatedAt: r.updated_at,
      }));

      res.json({ repos });
    } catch {
      res.status(502).json({ error: 'Lỗi khi truy vấn GitHub API.' });
    }
  });

  // 6. Create a new GitHub repository
  app.post('/api/github/create-repo', verifyMutationCsrf, async (req: Request, res: Response) => {
    const active = getSessionFromRequest(req);
    if (!active) {
      res.status(401).json({ error: 'Vui lòng kết nối tài khoản GitHub trước.' });
      return;
    }

    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawDesc = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const isPrivate = Boolean(req.body?.isPrivate);

    if (!REPO_SEGMENT_REGEX.test(rawName)) {
      res.status(400).json({
        error: 'Tên repository chỉ được gồm chữ cái, số, dấu gạch ngang (-), gạch dưới (_) hoặc dấu chấm.',
      });
      return;
    }

    try {
      const created = await githubApiRequest<{
        id: number;
        name: string;
        full_name: string;
        private: boolean;
        html_url: string;
        description: string | null;
        default_branch: string;
        updated_at: string;
        owner?: { login?: string };
      }>('/user/repos', active.session.accessToken, {
        method: 'POST',
        body: {
          name: rawName,
          description: rawDesc.slice(0, 200) || 'Dữ liệu MathFlip Pro 6 — Ngân hàng đề & Danh sách lớp 6/1–6/9',
          private: isPrivate,
          auto_init: true,
        },
      });

      if (!created.ok || !created.data) {
        res.status(created.status || 502).json({
          error: created.errorMessage || 'Không thể tạo Repository mới trên GitHub.',
        });
        return;
      }

      res.status(201).json({
        repo: {
          id: created.data.id,
          name: created.data.name,
          owner: created.data.owner?.login || active.session.user.login,
          fullName: created.data.full_name,
          isPrivate: Boolean(created.data.private),
          htmlUrl: isSafeHttpsUrl(created.data.html_url),
          description: created.data.description ?? '',
          defaultBranch: created.data.default_branch || 'main',
          updatedAt: created.data.updated_at,
        },
      });
    } catch {
      res.status(502).json({ error: 'Không thể kết nối GitHub để tạo Repository.' });
    }
  });

  // 7. Push MathFlip Pro 6 backup JSON (questions + classes) into a GitHub repository
  app.post('/api/github/sync-backup', verifyMutationCsrf, async (req: Request, res: Response) => {
    const active = getSessionFromRequest(req);
    if (!active) {
      res.status(401).json({ error: 'Vui lòng kết nối tài khoản GitHub trước.' });
      return;
    }

    const owner = typeof req.body?.owner === 'string' ? req.body.owner.trim() : '';
    const repo = typeof req.body?.repo === 'string' ? req.body.repo.trim() : '';
    const filePath = sanitizeRepoFilePath(req.body?.filePath || 'mathflip-pro6-backup.json');
    const commitMessage =
      typeof req.body?.commitMessage === 'string' && req.body.commitMessage.trim().length > 0
        ? req.body.commitMessage.trim().slice(0, 140)
        : 'Cập nhật sao lưu MathFlip Pro 6';
    const payload = req.body?.payload;

    if (!REPO_SEGMENT_REGEX.test(owner) || !REPO_SEGMENT_REGEX.test(repo) || !filePath) {
      res.status(400).json({ error: 'Thông tin Repository hoặc đường dẫn tệp không hợp lệ.' });
      return;
    }

    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Thiếu dữ liệu sao lưu hợp lệ.' });
      return;
    }

    const encodedOwner = encodeURIComponent(owner);
    const encodedRepo = encodeURIComponent(repo);
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const contentsEndpoint = `/repos/${encodedOwner}/${encodedRepo}/contents/${encodedPath}`;

    try {
      // Check if file already exists to retrieve its SHA for updating
      let existingSha: string | undefined;
      const existing = await githubApiRequest<{ sha?: string }>(
        contentsEndpoint,
        active.session.accessToken
      );
      if (existing.ok && existing.data?.sha) {
        existingSha = existing.data.sha;
      }

      const contentBase64 = Buffer.from(JSON.stringify(payload, null, 2), 'utf8').toString('base64');

      const pushed = await githubApiRequest<{
        content?: { html_url?: string; path?: string };
        commit?: { sha?: string; html_url?: string };
      }>(contentsEndpoint, active.session.accessToken, {
        method: 'PUT',
        body: {
          message: commitMessage,
          content: contentBase64,
          ...(existingSha ? { sha: existingSha } : {}),
        },
      });

      if (!pushed.ok || !pushed.data) {
        res.status(pushed.status || 502).json({
          error: pushed.errorMessage || 'Không thể đẩy tệp sao lưu lên GitHub.',
        });
        return;
      }

      res.json({
        ok: true,
        fileUrl: isSafeHttpsUrl(pushed.data.content?.html_url),
        commitUrl: isSafeHttpsUrl(pushed.data.commit?.html_url),
        path: pushed.data.content?.path || filePath,
      });
    } catch {
      res.status(502).json({ error: 'Lỗi khi đồng bộ tệp lên GitHub.' });
    }
  });

  // 8. Pull/Import MathFlip Pro 6 backup JSON from a GitHub repository
  app.post('/api/github/import-backup', verifyMutationCsrf, async (req: Request, res: Response) => {
    const active = getSessionFromRequest(req);
    if (!active) {
      res.status(401).json({ error: 'Vui lòng kết nối tài khoản GitHub trước.' });
      return;
    }

    const owner = typeof req.body?.owner === 'string' ? req.body.owner.trim() : '';
    const repo = typeof req.body?.repo === 'string' ? req.body.repo.trim() : '';
    const filePath = sanitizeRepoFilePath(req.body?.filePath || 'mathflip-pro6-backup.json');

    if (!REPO_SEGMENT_REGEX.test(owner) || !REPO_SEGMENT_REGEX.test(repo) || !filePath) {
      res.status(400).json({ error: 'Thông tin Repository hoặc đường dẫn tệp không hợp lệ.' });
      return;
    }

    const encodedOwner = encodeURIComponent(owner);
    const encodedRepo = encodeURIComponent(repo);
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const contentsEndpoint = `/repos/${encodedOwner}/${encodedRepo}/contents/${encodedPath}`;

    try {
      const fetched = await githubApiRequest<{ content?: string; encoding?: string }>(
        contentsEndpoint,
        active.session.accessToken
      );

      if (!fetched.ok || !fetched.data?.content) {
        res.status(fetched.status === 404 ? 404 : fetched.status || 502).json({
          error:
            fetched.status === 404
              ? `Không tìm thấy tệp "${filePath}" trong kho ${owner}/${repo}.`
              : fetched.errorMessage || 'Không thể tải tệp sao lưu từ GitHub.',
        });
        return;
      }

      const rawJson = Buffer.from(fetched.data.content.replace(/\n/g, ''), 'base64').toString('utf8');
      const parsed = JSON.parse(rawJson) as {
        questions?: unknown;
        classes?: unknown;
        exportedAt?: string;
      };

      res.json({
        ok: true,
        payload: parsed,
      });
    } catch {
      res.status(400).json({ error: 'Tệp trên GitHub không đúng định dạng sao lưu JSON hợp lệ.' });
    }
  });

  // Helper to read the merged single-file index.html bundle (fixed workspace paths only)
  const readSingleFileHtml = (): string | null => {
    const candidates = [
      path.resolve(__dirname, 'dist', 'index.html'),
      path.resolve(__dirname, 'standalone', 'index.html'),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath, 'utf8');
      }
    }
    return null;
  };

  // 9. Download the merged single-file index.html
  app.get('/api/export/single-html', (_req: Request, res: Response) => {
    const html = readSingleFileHtml();
    if (!html) {
      res
        .status(404)
        .json({ error: 'Chưa tìm thấy tệp index.html đã gộp. Vui lòng chạy npm run build trước.' });
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
    res.send(html);
  });

  // 10. Push the merged single-file index.html directly to a GitHub repository
  app.post(
    '/api/github/deploy-single-html',
    verifyMutationCsrf,
    async (req: Request, res: Response) => {
      const active = getSessionFromRequest(req);
      if (!active) {
        res.status(401).json({ error: 'Vui lòng kết nối tài khoản GitHub trước.' });
        return;
      }

      const owner = typeof req.body?.owner === 'string' ? req.body.owner.trim() : '';
      const repo = typeof req.body?.repo === 'string' ? req.body.repo.trim() : '';
      const commitMessage =
        typeof req.body?.commitMessage === 'string' && req.body.commitMessage.trim().length > 0
          ? req.body.commitMessage.trim().slice(0, 140)
          : 'Cập nhật MathFlip Pro 6 (1 file index.html duy nhất)';

      if (!REPO_SEGMENT_REGEX.test(owner) || !REPO_SEGMENT_REGEX.test(repo)) {
        res.status(400).json({ error: 'Thông tin Repository không hợp lệ.' });
        return;
      }

      const html = readSingleFileHtml();
      if (!html) {
        res.status(404).json({
          error: 'Chưa tìm thấy tệp index.html đã gộp trên máy chủ.',
        });
        return;
      }

      const encodedOwner = encodeURIComponent(owner);
      const encodedRepo = encodeURIComponent(repo);
      const contentsEndpoint = `/repos/${encodedOwner}/${encodedRepo}/contents/index.html`;

      try {
        let existingSha: string | undefined;
        const existing = await githubApiRequest<{ sha?: string }>(
          contentsEndpoint,
          active.session.accessToken
        );
        if (existing.ok && existing.data?.sha) {
          existingSha = existing.data.sha;
        }

        const contentBase64 = Buffer.from(html, 'utf8').toString('base64');

        const pushed = await githubApiRequest<{
          content?: { html_url?: string; path?: string };
          commit?: { html_url?: string };
        }>(contentsEndpoint, active.session.accessToken, {
          method: 'PUT',
          body: {
            message: commitMessage,
            content: contentBase64,
            ...(existingSha ? { sha: existingSha } : {}),
          },
        });

        if (!pushed.ok || !pushed.data) {
          res.status(pushed.status || 502).json({
            error: pushed.errorMessage || 'Không thể đẩy tệp index.html lên GitHub.',
          });
          return;
        }

        res.json({
          ok: true,
          fileUrl: isSafeHttpsUrl(pushed.data.content?.html_url),
          commitUrl: isSafeHttpsUrl(pushed.data.commit?.html_url),
          path: pushed.data.content?.path || 'index.html',
        });
      } catch {
        res.status(502).json({ error: 'Lỗi khi đẩy index.html lên GitHub.' });
      }
    }
  );

  // Mount Vite middleware in development, or serve built dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MathFlip Pro 6 server running on http://0.0.0.0:${PORT}`);
  });
}

void createServer();
