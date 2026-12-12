/**
 * dsh-gzh-pipeline — Host 半边。
 *
 * 只做三件事：把 gzh-article-pipeline 的 Python 脚本跑起来、
 * 把结果整理成结构化 JSON、把配置存在本机。
 * 渲染全部由 client.js 负责。
 */
import { spawn } from 'node:child_process';
import { mkdir, readFile, readdir, stat, writeFile, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

export const inject = ['connection'];

const fail = (status, message) => Object.assign(new Error(message), { status });
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

const dshHome = process.env.DSH_HOME || join(homedir(), '.dsh');
const dataDir = join(dshHome, 'gzh-pipeline');
const configFile = join(dataDir, 'config.json');
const defaultSkillDir = join(dshHome, 'skills', 'gzh-article-pipeline');

/** 可持久化的字段；其余字段一律忽略，避免把任意键写进配置文件。 */
const defaults = {
  skillDir: defaultSkillDir,
  python: 'python',
  workDir: '',
  profile: 'tool_review',
  title: '',
  digest: '',
  author: '',
  html: '',
  imagesDir: 'images',
  cover: 'cover.png',
};

const profiles = ['brief', 'standard', 'deep', 'tool_review'];

async function readConfig() {
  try {
    const saved = JSON.parse(await readFile(configFile, 'utf8'));
    return { ...defaults, ...(saved && typeof saved === 'object' ? saved : {}) };
  } catch {
    return { ...defaults };
  }
}

async function saveConfig(patch) {
  const next = { ...(await readConfig()) };
  for (const key of Object.keys(defaults)) {
    if (typeof patch[key] === 'string') next[key] = patch[key].trim();
  }
  if (!profiles.includes(next.profile)) next.profile = defaults.profile;
  await mkdir(dataDir, { recursive: true });
  await writeFile(configFile, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** 相对路径按工作目录解析，绝对路径原样使用。 */
function resolvePath(value, base) {
  if (!value) return '';
  return isAbsolute(value) ? resolve(value) : resolve(join(base || process.cwd(), value));
}

/**
 * 跑子进程并收齐输出。Python 在 Windows 默认按 GBK 输出，
 * 这里强制 UTF-8，否则中文日志全是乱码。
 */
function run(command, args, { cwd, timeoutMs = 240000 } = {}) {
  return new Promise((done) => {
    let child;
    try {
      child = spawn(command, args, {
        cwd: cwd || undefined,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
        windowsHide: true,
      });
    } catch (error) {
      done({ code: -1, stdout: '', stderr: String(error?.message || error), timedOut: false });
      return;
    }
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    child.stdout?.on('data', (chunk) => {
      if (stdout.length < 400000) stdout += chunk;
    });
    child.stderr?.on('data', (chunk) => {
      if (stderr.length < 200000) stderr += chunk;
    });
    const finish = (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done({ code, stdout, stderr, timedOut });
    };
    child.on('error', (error) => {
      stderr += String(error?.message || error);
      finish(-1);
    });
    child.on('close', (code) => finish(typeof code === 'number' ? code : -1));
  });
}

/** 读微信推送配置，只回报有没有配好，不把密钥发给浏览器。 */
async function wechatCredentials(skillDir) {
  const file = join(skillDir, 'references', 'config.json');
  try {
    const cfg = JSON.parse(await readFile(file, 'utf8'));
    return {
      configured: Boolean(cfg?.appid && cfg?.appsecret),
      author: typeof cfg?.default_author === 'string' ? cfg.default_author : '',
      path: file,
    };
  } catch {
    return { configured: false, author: '', path: file };
  }
}

async function listArticles(workDir) {
  if (!workDir || !(await exists(workDir))) return [];
  try {
    const rows = await readdir(workDir, { withFileTypes: true });
    return rows
      .filter((row) => row.isFile() && /\.(html?|md)$/i.test(row.name))
      .map((row) => row.name)
      .sort();
  } catch {
    return [];
  }
}

async function inputDirCheck(workDir, imagesDir) {
  if (!workDir || !imagesDir) return { ok: false, count: 0, path: '' };
  const path = resolvePath(imagesDir, workDir);
  try {
    const rows = await readdir(path, { withFileTypes: true });
    const count = rows.filter((row) => row.isFile() && /\.(png|jpe?g|webp|gif)$/i.test(row.name)).length;
    return { ok: true, count, path };
  } catch {
    return { ok: false, count: 0, path };
  }
}

/** 九项检查字段各不相同，逐项拼一句人能读的说明。 */
const detailBuilders = {
  title_quality: (value) => {
    const head = [value.score != null ? `${value.score}/100` : '', value.grade ? `${value.grade} 级` : '', value.length ? `${value.length} 字` : '']
      .filter(Boolean)
      .join(' · ');
    const notes = Array.isArray(value.notes) ? value.notes.filter(Boolean).join('；') : '';
    return [head, notes].filter(Boolean).join(' — ');
  },
  word_count: (value) => {
    const head = value.cjk_chars != null ? `${value.cjk_chars} 个纯汉字` : '';
    return [head, typeof value.note === 'string' ? value.note : ''].filter(Boolean).join(' — ');
  },
  mobile_paragraph_lines: (value) => {
    const count = Number(value.long_paragraph_count) || 0;
    const head = count ? `超长段落 ${count} 个` : '没有超长段落';
    const limit = value.threshold_cjk ? `（阈值 ${value.threshold_cjk} 字）` : '';
    return head + limit;
  },
  ai_buzzwords: (value) => {
    const hits = Array.isArray(value.buzzwords) ? value.buzzwords : [];
    const patterns = Array.isArray(value.mechanical_patterns) ? value.mechanical_patterns : [];
    if (!hits.length && !patterns.length) return '未命中 AI 味词与机械句式';
    return [`AI 味词 ${hits.length} 个`, `机械句式 ${patterns.length} 个`, hits.slice(0, 6).join('、')].filter(Boolean).join(' · ');
  },
  compliance_redlines: (value) => {
    const hard = Array.isArray(value.hard_violations) ? value.hard_violations : [];
    const soft = Array.isArray(value.warnings) ? value.warnings : [];
    if (!hard.length && !soft.length) return '未触碰红线';
    return [`硬违规 ${hard.length} 条`, `提示 ${soft.length} 条`, [...hard, ...soft].slice(0, 4).join('；')].filter(Boolean).join(' · ');
  },
  image_cadence: (value) => {
    const parts = [];
    if (value.image_count != null) parts.push(`${value.image_count} 张图`);
    if (value.cjk_per_image != null) parts.push(`约 ${value.cjk_per_image} 字/图`);
    if (typeof value.note === 'string' && value.note) parts.push(value.note);
    return parts.join(' · ');
  },
  info_density: (value) => {
    const low = Array.isArray(value.low_density_chunks) ? value.low_density_chunks.length : 0;
    const checked = value.chunks_checked != null ? `检查 ${value.chunks_checked} 段` : '';
    return [checked, low ? `低密度 ${low} 段` : '每段都有具体信息'].filter(Boolean).join(' · ');
  },
  opening_and_structure: (value) => {
    const fails = Array.isArray(value.fails) ? value.fails : [];
    const warns = Array.isArray(value.warnings) ? value.warnings : [];
    if (!fails.length && !warns.length) return '开篇与结构正常';
    return [...fails, ...warns].slice(0, 4).join('；');
  },
  leaf_integrity: (value) => {
    const bare = Number(value.bare_text_nodes) || 0;
    if (!bare) return '全部文本都在 leaf 节点里';
    const examples = Array.isArray(value.examples) ? value.examples.slice(0, 2).join(' / ') : '';
    return `裸文本节点 ${bare} 个${examples ? '：' + examples : ''}`;
  },
};

/** 把质检报告压成界面能直接渲染的扁平结构。 */
function flattenReport(report) {
  const names = {
    title_quality: '标题质量',
    word_count: '正文字数',
    mobile_paragraph_lines: '手机段落行数',
    ai_buzzwords: 'AI 味词检测',
    compliance_redlines: '合规红线',
    image_cadence: '配图节奏',
    info_density: '信息密度',
    opening_and_structure: '开篇与结构',
    leaf_integrity: '排版完整性',
  };
  const checks = [];
  const source = report?.checks && typeof report.checks === 'object' ? report.checks : {};
  for (const [key, value] of Object.entries(source)) {
    if (!value || typeof value !== 'object') continue;
    const status = String(value.status || '').toLowerCase();
    let detail = '';
    try {
      detail = detailBuilders[key] ? detailBuilders[key](value) : '';
    } catch {
      detail = '';
    }
    checks.push({ key, label: names[key] || key, status, detail: String(detail).slice(0, 600) });
  }
  const summary = report?.summary && typeof report.summary === 'object' ? report.summary : {};
  const asCount = (value) => (Array.isArray(value) ? value.length : Number(value) || 0);
  const toList = (value) => (Array.isArray(value) ? value.map(String) : []);
  return {
    checks,
    passed: asCount(summary.passed),
    warningCount: asCount(summary.warnings),
    failCount: asCount(summary.hard_fails),
    warnings: toList(summary.warnings),
    hardFails: toList(summary.hard_fails),
    file: typeof report?.file === 'string' ? report.file : '',
  };
}

export function apply(ctx) {
  ctx.effect(() => () => {});

  function route(suffix, methods, handler) {
    ctx.effect(() =>
      ctx.connection.fetch.register({
        path: '/api/gzh-pipeline.' + suffix,
        methods,
        requestBody: 'buffered',
        async fetch(request) {
          try {
            if (request.method === 'POST' && !request.headers.get('content-type')?.startsWith('application/json')) {
              throw fail(415, '请求须为 JSON。');
            }
            return await handler(request, new URL(request.url).searchParams);
          } catch (error) {
            const status = error?.status || 500;
            const message = error?.status ? error.message : String(error?.message || '操作失败。');
            return json({ error: message }, status);
          }
        },
      }),
    );
  }

  async function readJson(request, maxBytes = 200000) {
    if (!request.body) throw fail(400, '缺少请求体。');
    const chunks = [];
    let size = 0;
    for await (const chunk of request.body) {
      size += chunk.length;
      if (size > maxBytes) throw fail(413, '请求体超出大小限制。');
      chunks.push(chunk);
    }
    try {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
      return body;
    } catch {
      throw fail(400, '请求格式错误。');
    }
  }

  /** 环境体检：skill、脚本、凭证、Python、工作目录，一次全报。 */
  route('status', ['GET'], async () => {
    const config = await readConfig();
    const skillDir = resolvePath(config.skillDir, dshHome);
    const validateScript = join(skillDir, 'scripts', 'validate_article.py');
    const pushScript = join(skillDir, 'scripts', 'upload_to_wechat.py');
    const workDir = config.workDir ? resolvePath(config.workDir, dshHome) : '';

    const [skillOk, validateOk, pushOk, workOk] = await Promise.all([
      exists(join(skillDir, 'SKILL.md')),
      exists(validateScript),
      exists(pushScript),
      workDir ? exists(workDir) : Promise.resolve(false),
    ]);
    const credentials = await wechatCredentials(skillDir);

    const pythonResult = await run(config.python || 'python', ['--version'], { timeoutMs: 15000 });
    const pythonVersion = (pythonResult.stdout || pythonResult.stderr || '').trim().split(/\r?\n/)[0] || '';

    const images = await inputDirCheck(workDir, config.imagesDir);
    const articles = await listArticles(workDir);

    return json({
      config: { ...config, skillDir, workDir },
      skill: { ok: skillOk, dir: skillDir, validate: validateOk, push: pushOk },
      wechat: { ...credentials, path: undefined },
      python: { ok: Boolean(pythonVersion), command: config.python, version: pythonVersion },
      workspace: { ok: workOk, dir: workDir, articles, images },
      profiles,
    });
  });

  route('config', ['GET', 'POST'], async (request) => {
    if (request.method === 'POST') {
      const saved = await saveConfig(await readJson(request));
      return json({ config: saved });
    }
    return json({ config: await readConfig() });
  });

  /** 跑质检：写临时 JSON 再读回来，比解析中文标准输出稳。 */
  route('validate', ['POST'], async (request) => {
    const body = await readJson(request);
    const config = await readConfig();
    const skillDir = resolvePath(config.skillDir, dshHome);
    const script = join(skillDir, 'scripts', 'validate_article.py');
    if (!(await exists(script))) throw fail(409, `找不到质检脚本：${script}`);

    const workDir = config.workDir ? resolvePath(config.workDir, dshHome) : '';
    const htmlFile = resolvePath(String(body.html || config.html || ''), workDir);
    if (!htmlFile) throw fail(400, '请先填文章 HTML 路径。');
    if (!(await exists(htmlFile))) throw fail(409, `找不到文章文件：${htmlFile}`);

    const title = String(body.title ?? config.title ?? '').slice(0, 120);
    const profile = profiles.includes(body.profile) ? body.profile : config.profile;
    const reportFile = join(dataDir, `report-${randomUUID()}.json`);

    const args = [script, '--input', htmlFile, '--profile', profile, '--json', reportFile];
    if (title) args.push('--title', title);

    const result = await run(config.python || 'python', args, { cwd: workDir || skillDir });

    let report = null;
    if (await exists(reportFile)) {
      try {
        report = JSON.parse(await readFile(reportFile, 'utf8'));
      } catch {
        report = null;
      }
      await unlink(reportFile).catch(() => {});
    }

    return json({
      ok: Boolean(report),
      code: result.code,
      timedOut: result.timedOut,
      stdout: result.stdout.slice(-20000),
      stderr: result.stderr.slice(-8000),
      report: report ? flattenReport(report) : null,
      target: { html: htmlFile, title, profile },
    });
  });

  /** 推送草稿箱：从脚本标准输出里抓 Draft Media ID。 */
  route('push', ['POST'], async (request) => {
    const body = await readJson(request);
    const config = await readConfig();
    const skillDir = resolvePath(config.skillDir, dshHome);
    const script = join(skillDir, 'scripts', 'upload_to_wechat.py');
    if (!(await exists(script))) throw fail(409, `找不到推送脚本：${script}`);

    const workDir = config.workDir ? resolvePath(config.workDir, dshHome) : '';
    const htmlFile = resolvePath(String(body.html || config.html || ''), workDir);
    if (!htmlFile) throw fail(400, '请先填文章 HTML 路径。');
    if (!(await exists(htmlFile))) throw fail(409, `找不到文章文件：${htmlFile}`);

    const title = String(body.title ?? config.title ?? '').slice(0, 64);
    const digest = String(body.digest ?? config.digest ?? '').slice(0, 120);
    const author = String(body.author ?? config.author ?? '').slice(0, 8);

    const args = [script, '--html', htmlFile];
    const imagesDir = resolvePath(String(config.imagesDir || ''), workDir);
    if (imagesDir && (await exists(imagesDir))) args.push('--images-dir', imagesDir);
    const cover = resolvePath(String(config.cover || ''), workDir);
    if (cover && (await exists(cover))) args.push('--cover', cover);
    if (title) args.push('--title', title);
    if (digest) args.push('--digest', digest);
    if (author) args.push('--author', author);
    if (body.noSafeCrop) args.push('--no-safe-crop');

    const result = await run(config.python || 'python', args, { cwd: workDir || skillDir, timeoutMs: 300000 });
    const output = result.stdout + '\n' + result.stderr;
    const match = output.match(/Draft Media ID:\s*(\S+)/i);

    return json({
      ok: result.code === 0 && Boolean(match),
      code: result.code,
      timedOut: result.timedOut,
      mediaId: match ? match[1] : '',
      stdout: result.stdout.slice(-24000),
      stderr: result.stderr.slice(-8000),
    });
  });

  /** 只读一次文件头，给界面预填标题。 */
  route('inspect', ['POST'], async (request) => {
    const body = await readJson(request);
    const config = await readConfig();
    const workDir = config.workDir ? resolvePath(config.workDir, dshHome) : '';
    const file = resolvePath(String(body.html || ''), workDir);
    if (!file) throw fail(400, '请先填文章 HTML 路径。');
    if (!(await exists(file))) throw fail(409, `找不到文章文件：${file}`);
    const raw = await readFile(file, 'utf8');
    const plain = raw
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const cjk = (plain.match(/[\u4e00-\u9fff]/g) || []).length;
    const images = (raw.match(/<img\b/gi) || []).length;
    return json({ file, bytes: Buffer.byteLength(raw, 'utf8'), cjk, images, preview: plain.slice(0, 240) });
  });
}
