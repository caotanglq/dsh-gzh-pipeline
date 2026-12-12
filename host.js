/**
 * dsh-gzh-pipeline — Host 半边（工作台版）。
 *
 * skill 是后端，这里是它的接口层：把 Python 脚本、宿主模型、生图服务
 * 收拢成一组路由，前端只负责画工作台。
 */
import { spawn } from 'node:child_process';
import { mkdir, readFile, readdir, stat, writeFile, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { extname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

export const inject = ['connection'];

const fail = (status, message) => Object.assign(new Error(message), { status });
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

const dshHome = process.env.DSH_HOME || join(homedir(), '.dsh');
const pluginRoot = fileURLToPath(new URL('.', import.meta.url));
const renderScript = join(pluginRoot, 'scripts', 'render.py');
const dataDir = join(dshHome, 'gzh-pipeline');
const configFile = join(dataDir, 'config.json');
const sessionFile = join(dataDir, 'session.json');
const defaultSkillDir = join(dshHome, 'skills', 'gzh-article-pipeline');

const IMAGE_EXT = /\.(png|jpe?g|webp|gif)$/i;
const ARTICLE_EXT = /\.(html?|md)$/i;
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };

const defaults = {
  skillDir: defaultSkillDir,
  python: 'python',
  workDir: '',
  profile: 'tool_review',
  title: '',
  digest: '',
  author: '',
  html: 'article.html',
  imagesDir: 'images',
  cover: 'cover.png',
  magpieUrl: 'http://127.0.0.1:3425',
  magpieKey: 'magpie',
  magpieModel: 'gptfree-pool/gpt-image-2.6',
};

const profiles = ['brief', 'standard', 'deep', 'tool_review'];
const sessionKeys = ['topics', 'topic', 'outline', 'markdown', 'title', 'digest', 'skin', 'theme'];

async function readJsonFile(file, fallback) {
  try {
    const saved = JSON.parse(await readFile(file, 'utf8'));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

async function writeJsonFile(file, value) {
  await mkdir(dataDir, { recursive: true });
  await writeFile(file, JSON.stringify(value, null, 2), 'utf8');
}

async function readConfig() {
  return { ...defaults, ...(await readJsonFile(configFile, {})) };
}

async function saveConfig(patch) {
  const next = { ...(await readConfig()) };
  for (const key of Object.keys(defaults)) {
    if (typeof patch[key] === 'string') next[key] = patch[key].trim();
  }
  if (!profiles.includes(next.profile)) next.profile = defaults.profile;
  await writeJsonFile(configFile, next);
  return next;
}

async function readSession() {
  return await readJsonFile(sessionFile, {});
}

async function saveSession(patch) {
  const next = { ...(await readSession()) };
  for (const key of sessionKeys) {
    if (key in patch) next[key] = patch[key];
  }
  await writeJsonFile(sessionFile, next);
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

function resolvePath(value, base) {
  if (!value) return '';
  return isAbsolute(value) ? resolve(value) : resolve(join(base || process.cwd(), value));
}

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
      if (stdout.length < 600000) stdout += chunk;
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

/** 用 skill 自带的 Python 跑个脚本，路径统一从这里拿。 */
async function skillScript(config, name) {
  const skillDir = resolvePath(config.skillDir, dshHome);
  const script = join(skillDir, 'scripts', name);
  if (!(await exists(script))) throw fail(409, `找不到脚本：${script}`);
  return { script, skillDir };
}

async function wechatCredentials(skillDir) {
  const file = join(skillDir, 'references', 'config.json');
  try {
    const cfg = JSON.parse(await readFile(file, 'utf8'));
    return {
      configured: Boolean(cfg?.appid && cfg?.appsecret),
      appid: cfg?.appid || '',
      appsecret: cfg?.appsecret || '',
      author: typeof cfg?.default_author === 'string' ? cfg.default_author : '',
    };
  } catch {
    return { configured: false, appid: '', appsecret: '', author: '' };
  }
}

async function listDir(dir, pattern) {
  if (!dir || !(await exists(dir))) return [];
  try {
    const rows = await readdir(dir, { withFileTypes: true });
    const out = [];
    for (const row of rows) {
      if (!row.isFile() || !pattern.test(row.name)) continue;
      const full = join(dir, row.name);
      const info = await stat(full).catch(() => null);
      out.push({ name: row.name, bytes: info?.size || 0, mtime: info?.mtime?.toISOString?.() || '' });
    }
    return out.sort((a, b) => (a.mtime < b.mtime ? 1 : -1));
  } catch {
    return [];
  }
}

async function articleStats(file) {
  try {
    const raw = await readFile(file, 'utf8');
    const plain = raw.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
    return {
      bytes: Buffer.byteLength(raw, 'utf8'),
      cjk: (plain.match(/[\u4e00-\u9fff]/g) || []).length,
      images: (raw.match(/<img\b/gi) || []).length,
    };
  } catch {
    return { bytes: 0, cjk: 0, images: 0 };
  }
}

/* ---------- 宿主模型 ---------- */

function llmTarget(ctx) {
  try {
    const read = (name) => (typeof ctx.get === 'function' ? ctx.get(name) : ctx.reflect.get(name));
    const llm = read('llm');
    const selection = read('agentDefaultModel')?.currentSelection?.();
    if (!llm || typeof llm.prepareCall !== 'function' || !selection?.provider || !selection?.model) return null;
    return { llm, provider: selection.provider, model: selection.model };
  } catch {
    return null;
  }
}

const LLM_HINTS = {
  NO_ADAPTER: '宿主还没有可用的模型提供方，请在 DSH 模型设置里选一个。',
  MISSING_CREDENTIAL: '宿主模型缺少凭据，请在 DSH 设置里登录或填 API Key。',
  INVALID_CREDENTIAL: '宿主模型凭据无效，请在 DSH 设置里重填。',
  AUTH: '宿主模型鉴权失败，请检查账号或 API Key。',
  QUOTA: '宿主模型额度用尽，请切换模型或稍后重试。',
  RATE_LIMIT: '宿主模型限流，稍后重试。',
  CONTEXT_WINDOW_EXCEEDED: '输入超出模型上下文，请缩短后重试。',
  EMPTY_RESPONSE: '模型返回空内容，请重试。',
};

function llmFailure(error) {
  const code = error?.code || '';
  return LLM_HINTS[code] ? `${LLM_HINTS[code]}（${code}）` : error?.message || '模型调用失败。';
}

async function askModel(target, system, input, maxTokens = 8000) {
  const deadline = AbortSignal.timeout(240000);
  let call;
  try {
    call = await target.llm.prepareCall({ provider: target.provider, model: target.model, maxTokens }, deadline);
  } catch (error) {
    throw fail(502, llmFailure(error));
  }
  const messages = [{ role: 'user', content: [{ type: 'text', text: input }] }];
  let text = '';
  let finish;
  try {
    for await (const chunk of call.stream({ ...call.config, system, messages, signal: deadline })) {
      if (chunk.type === 'text-delta') text += chunk.text;
      else if (chunk.type === 'finish') finish = chunk.reason;
    }
  } catch (error) {
    if (deadline.aborted) throw fail(504, '模型超时（240 秒），请重试或换更快的模型。');
    throw fail(502, llmFailure(error));
  }
  if (finish?.kind === 'error') throw fail(502, llmFailure(finish.failure));
  if (!text.trim()) throw fail(502, '模型没有返回内容，请重试。');
  return text;
}

function parseJsonReply(text) {
  const raw = String(text || '').trim().replace(/^```[a-zA-Z]*\s*/, '').replace(/\s*```$/, '');
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) throw fail(502, '模型没有返回 JSON，请重试。');
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    throw fail(502, '模型返回的 JSON 无法解析，请重试。');
  }
}

/* ---------- 提示词 ---------- */

const STYLE_BANS = `禁用词（质检会直接判不通过）：赋能、抓手、打法、闭环、颗粒度、对齐、沉淀、底层逻辑、心智、调性。
禁用句式：在当今…的时代、众所周知、不言而喻、综上所述、总而言之、最后总结一下、不仅…而且。
禁用红线：后台回复领暗号、评论区盖楼、全网最全／绝对第一／永久破解／100%有效、速看／马上删／惊呆了。
禁用极限化与恐吓式营销话术。`;

const TOPIC_SYSTEM = `你是微信公众号选题策划，按「工具实测流」准则出题。

原则：
1. 选题必须落在一个具体对象上：某个工具、某个功能、某个可复现的操作。
2. 读者点开是因为想知道「这东西到底行不行」，不是被情绪词勾住。
3. 标题 22~26 个汉字，含至少一个具体名词（工具名、场景名或数字）。
4. 每个选题要写清读者为什么点、以及写出来最大的风险是什么。

${STYLE_BANS}

只返回 JSON，结构：
{"topics":[{"title":"标题","angle":"从哪个角度切入","reader":"写给谁","hook":"第一句钩子","score":0,"risk":"最大风险"}]}
score 用 0~100 的整数表示爆款潜力。不要输出 JSON 以外的任何文字。`;

const OUTLINE_SYSTEM = `你是公众号结构编辑，按「工具实测流」排结构。

要求：
1. 5~7 个小节，每个小节 2~4 个要点，要点必须是可验证的具体内容。
2. summary 写 3 条，每条不超过 20 字，是全文结论而不是目录。
3. images 规划 5~8 个配图位，用 after 指明插在哪一个小节之后，brief 写清画面里应该出现什么。
4. 不要写正文，只给结构。

${STYLE_BANS}

只返回 JSON：
{"title":"","digest":"不超过80字的摘要","summary":["","",""],"sections":[{"heading":"小节标题","points":["要点"]}],"images":[{"after":"小节标题","alt":"图注","brief":"画面要求"}]}
不要输出 JSON 以外的任何文字。`;

const WRITE_SYSTEM = `你是公众号作者，写「工具实测流」长文。

硬性要求：
1. 每段 1~3 句，单段不超过 50 个汉字。手机上一行一句最好读。
2. 开头三句内必须给出结论，不要铺垫背景。
3. 用 Markdown 写：## 做小节标题，正文直接写段落，不要用加粗堆重点。
4. 配图位写成单独一行：![图注](图片文件名.png)，文件名用英文小写加连字符。
5. 总字数控制在 850~1450 个纯汉字。
6. 只写正文，不要写标题、不要写「总结」小节、不要写结尾引导关注。

${STYLE_BANS}

细节要求：凡是能具体的地方必须具体，写清楚数字、位置、操作顺序、失败时的提示语。
不要写「这个功能很强大」这种没有信息量的判断。

直接输出 Markdown 正文，不要加代码围栏，不要任何解释。`;

/* ---------- 生图 ---------- */

async function magpieGenerate(config, prompt, size) {
  const base = String(config.magpieUrl || '').replace(/\/+$/, '');
  if (!base) throw fail(400, '没有配置生图服务地址。');
  let response;
  try {
    response = await fetch(base + '/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + (config.magpieKey || 'magpie'),
      },
      body: JSON.stringify({ model: config.magpieModel, prompt, size, n: 1 }),
      signal: AbortSignal.timeout(300000),
    });
  } catch (error) {
    throw fail(502, `连不上生图服务（${base}）：${error?.message || error}`);
  }
  const text = await response.text();
  if (!response.ok) throw fail(502, `生图服务返回 HTTP ${response.status}：${text.slice(0, 300)}`);
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw fail(502, '生图服务返回的不是 JSON。');
  }
  const item = data?.data?.[0];
  const b64 = item?.b64_json;
  if (!b64) throw fail(502, '生图服务没有返回图片数据。');
  return Buffer.from(b64, 'base64');
}

/* ---------- 微信草稿 ---------- */

async function wechatToken(credentials) {
  if (!credentials.configured) throw fail(409, 'references/config.json 里没有 appid / appsecret。');
  const url =
    'https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=' +
    encodeURIComponent(credentials.appid) +
    '&secret=' +
    encodeURIComponent(credentials.appsecret);
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  const data = await response.json().catch(() => ({}));
  if (!data.access_token) throw fail(502, `获取 access_token 失败：${data.errmsg || '未知错误'}`);
  return data.access_token;
}

/* ---------- 报告扁平化 ---------- */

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
    return (count ? `超长段落 ${count} 个` : '没有超长段落') + (value.threshold_cjk ? `（阈值 ${value.threshold_cjk} 字）` : '');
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
    return [(value.chunks_checked != null ? `检查 ${value.chunks_checked} 段` : ''), low ? `低密度 ${low} 段` : '每段都有具体信息'].filter(Boolean).join(' · ');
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

const checkNames = {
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

function flattenReport(report) {
  const checks = [];
  const source = report?.checks && typeof report.checks === 'object' ? report.checks : {};
  for (const [key, value] of Object.entries(source)) {
    if (!value || typeof value !== 'object') continue;
    let detail = '';
    try {
      detail = detailBuilders[key] ? detailBuilders[key](value) : '';
    } catch {
      detail = '';
    }
    checks.push({ key, label: checkNames[key] || key, status: String(value.status || '').toLowerCase(), detail: String(detail).slice(0, 600) });
  }
  const summary = report?.summary && typeof report.summary === 'object' ? report.summary : {};
  const asCount = (value) => (Array.isArray(value) ? value.length : Number(value) || 0);
  return {
    checks,
    passed: asCount(summary.passed),
    warningCount: asCount(summary.warnings),
    failCount: asCount(summary.hard_fails),
    file: typeof report?.file === 'string' ? report.file : '',
  };
}

/* ---------- 路由 ---------- */

export function apply(ctx) {
  function route(suffix, methods, handler) {
    ctx.effect(() =>
      ctx.connection.fetch.register({
        path: '/api/gzh-pipeline.' + suffix,
        methods,
        requestBody: 'buffered',
        async fetch(request) {
          try {
            const result = await handler(request, new URL(request.url).searchParams);
            return result instanceof Response ? result : json(result);
          } catch (error) {
            const status = error?.status || 500;
            return json({ error: error?.status ? error.message : String(error?.message || '操作失败。') }, status);
          }
        },
      }),
    );
  }

  async function readBody(request, maxBytes = 400000) {
    if (!request.body) throw fail(400, '缺少请求体。');
    const chunks = [];
    let size = 0;
    for await (const chunk of request.body) {
      size += chunk.length;
      if (size > maxBytes) throw fail(413, '请求体过大。');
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

  async function workDirOf(config) {
    return config.workDir ? resolvePath(config.workDir, dshHome) : '';
  }

  route('status', ['GET'], async () => {
    const config = await readConfig();
    const skillDir = resolvePath(config.skillDir, dshHome);
    const workDir = await workDirOf(config);
    const credentials = await wechatCredentials(skillDir);

    const [skillOk, validateOk, pushOk, workOk] = await Promise.all([
      exists(join(skillDir, 'SKILL.md')),
      exists(join(skillDir, 'scripts', 'validate_article.py')),
      exists(join(skillDir, 'scripts', 'upload_to_wechat.py')),
      workDir ? exists(workDir) : Promise.resolve(false),
    ]);
    const pythonResult = await run(config.python || 'python', ['--version'], { timeoutMs: 15000 });
    const pythonVersion = (pythonResult.stdout || pythonResult.stderr || '').trim().split(/\r?\n/)[0] || '';

    const articles = await listDir(workDir, ARTICLE_EXT);
    const images = await listDir(workDir ? join(workDir, config.imagesDir) : '', IMAGE_EXT);
    const target = await llmTarget(ctx);

    return json({
      config: { ...config, skillDir, workDir, magpieKey: config.magpieKey ? '已配置' : '' },
      skill: { ok: skillOk, dir: skillDir, validate: validateOk, push: pushOk },
      wechat: { configured: credentials.configured, author: credentials.author },
      python: { ok: Boolean(pythonVersion), command: config.python, version: pythonVersion },
      model: target ? { ok: true, provider: target.provider, model: target.model } : { ok: false },
      workspace: { ok: workOk, dir: workDir, articles, images: images.length },
      profiles,
      session: await readSession(),
    });
  });

  route('config', ['GET', 'POST'], async (request) => {
    if (request.method === 'POST') return json({ config: await saveConfig(await readBody(request)) });
    return json({ config: await readConfig() });
  });

  route('session', ['GET', 'POST'], async (request) => {
    if (request.method === 'POST') return json({ session: await saveSession(await readBody(request)) });
    return json({ session: await readSession() });
  });

  /** 项目列表：每篇文章带上真实字数与图片数，作为工作台总览。 */
  route('projects', ['GET'], async () => {
    const config = await readConfig();
    const workDir = await workDirOf(config);
    if (!workDir) return json({ ok: false, items: [] });
    const files = await listDir(workDir, ARTICLE_EXT);
    const items = [];
    for (const file of files) {
      const stats = extname(file.name).toLowerCase() === '.html'
        ? await articleStats(join(workDir, file.name))
        : { bytes: file.bytes, cjk: 0, images: 0 };
      items.push({ ...file, ...stats });
    }
    return json({ ok: true, dir: workDir, items });
  });

  route('read', ['POST'], async (request) => {
    const body = await readBody(request);
    const config = await readConfig();
    const workDir = await workDirOf(config);
    const file = resolvePath(String(body.name || ''), workDir);
    if (!file || !(await exists(file))) throw fail(409, '文件不存在。');
    const raw = await readFile(file, 'utf8');
    return json({ name: String(body.name || ''), bytes: Buffer.byteLength(raw, 'utf8'), content: raw.slice(0, 400000) });
  });

  /** 排版：Markdown 交给插件的 render.py，返回预览 HTML 或写盘结果。 */
  route('render', ['POST'], async (request) => {
    const body = await readBody(request, 800000);
    const config = await readConfig();
    const workDir = await workDirOf(config);
    const python = config.python || 'python';

    const spec = {
      markdown: String(body.markdown || ''),
      skin: body.skin === 'editorial' ? 'editorial' : 'native',
      theme: body.theme && typeof body.theme === 'object' ? body.theme : {},
      images_base: workDir ? join(workDir, config.imagesDir) : '',
      preview: Boolean(body.preview),
      title: String(body.title || ''),
    };
    if (body.series === true) {
      if (Array.isArray(body.summary) && body.summary.length) spec.summary = body.summary.map(String);
      if (body.portal && typeof body.portal === 'object' && body.portal.url) spec.portal = body.portal;
      if (body.outroAuthor) spec.outro_author = String(body.outroAuthor);
    }
    if (!spec.preview) {
      const target = String(body.out || config.html || 'article.html');
      spec.out = resolvePath(target, workDir);
    }

    const specFile = join(dataDir, `render-${randomUUID()}.json`);
    await mkdir(dataDir, { recursive: true });
    await writeFile(specFile, JSON.stringify(spec), 'utf8');

    const script = renderScript;
    const result = await run(python, [script, specFile], { cwd: workDir || dataDir, timeoutMs: 120000 });
    await unlink(specFile).catch(() => {});

    let parsed = null;
    const text = (result.stdout || '').trim();
    const start = text.indexOf('{');
    if (start >= 0) {
      try {
        parsed = JSON.parse(text.slice(start));
      } catch {
        parsed = null;
      }
    }
    if (!parsed) {
      throw fail(502, `渲染失败：${(result.stderr || text || '无输出').slice(-600)}`);
    }
    if (!parsed.ok) throw fail(502, parsed.error || '渲染失败。');
    // 预览里把绝对路径换成插件自己的图片路由，否则 iframe 里全是裂图
    if (parsed.html) {
      parsed.html = String(parsed.html).replace(
        /(<img\b[^>]*?src=")([^"]+)(")/gi,
        (whole, head, src, tail) => {
          const name = String(src).split(/[\\/]/).pop();
          return IMAGE_EXT.test(name) ? `${head}/api/gzh-pipeline.asset?name=${encodeURIComponent(name)}${tail}` : whole;
        },
      );
    }
    return json({ ...parsed, stderr: (result.stderr || '').slice(-2000) });
  });

  /** 只读图片，供预览用。文件名去掉任何路径分隔符，防目录穿越。 */
  route('asset', ['GET'], async (request, params) => {
    const raw = params.get('name') || '';
    const safe = raw.replace(/[\\/]/g, '').replace(/\.\./g, '');
    if (!safe || !IMAGE_EXT.test(safe)) throw fail(400, '文件名不合法。');
    const config = await readConfig();
    const workDir = await workDirOf(config);
    if (!workDir) throw fail(409, '还没有配置工作目录。');
    const file = join(workDir, config.imagesDir || 'images', safe);
    if (!(await exists(file))) throw fail(404, '图片不存在。');
    const bytes = await readFile(file);
    return new Response(bytes, {
      headers: {
        'Content-Type': MIME[extname(safe).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'private, max-age=300',
      },
    });
  });

  route('validate', ['POST'], async (request) => {
    const body = await readBody(request);
    const config = await readConfig();
    const { script } = await skillScript(config, 'validate_article.py');
    const workDir = await workDirOf(config);
    const htmlFile = resolvePath(String(body.html || config.html || ''), workDir);
    if (!htmlFile) throw fail(400, '请先填文章 HTML 路径。');
    if (!(await exists(htmlFile))) throw fail(409, `找不到文章文件：${htmlFile}`);

    const title = String(body.title ?? config.title ?? '').slice(0, 120);
    const profile = profiles.includes(body.profile) ? body.profile : config.profile;
    const reportFile = join(dataDir, `report-${randomUUID()}.json`);
    await mkdir(dataDir, { recursive: true });

    const args = [script, '--input', htmlFile, '--profile', profile, '--json', reportFile];
    if (title) args.push('--title', title);
    const result = await run(config.python || 'python', args, { cwd: workDir || dataDir });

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
      stdout: result.stdout.slice(-20000),
      stderr: result.stderr.slice(-8000),
      report: report ? flattenReport(report) : null,
      target: { html: htmlFile, title, profile },
    });
  });

  route('push', ['POST'], async (request) => {
    const body = await readBody(request);
    const config = await readConfig();
    const { script } = await skillScript(config, 'upload_to_wechat.py');
    const workDir = await workDirOf(config);
    const htmlFile = resolvePath(String(body.html || config.html || ''), workDir);
    if (!htmlFile) throw fail(400, '请先填文章 HTML 路径。');
    if (!(await exists(htmlFile))) throw fail(409, `找不到文章文件：${htmlFile}`);

    const args = [script, '--html', htmlFile];
    const imagesDir = resolvePath(String(config.imagesDir || ''), workDir);
    if (imagesDir && (await exists(imagesDir))) args.push('--images-dir', imagesDir);
    const cover = resolvePath(String(config.cover || ''), workDir);
    if (cover && (await exists(cover))) args.push('--cover', cover);
    const title = String(body.title ?? config.title ?? '').slice(0, 64);
    const digest = String(body.digest ?? config.digest ?? '').slice(0, 120);
    const author = String(body.author ?? config.author ?? '').slice(0, 8);
    if (title) args.push('--title', title);
    if (digest) args.push('--digest', digest);
    if (author) args.push('--author', author);
    if (body.noSafeCrop) args.push('--no-safe-crop');

    const result = await run(config.python || 'python', args, { cwd: workDir || dataDir, timeoutMs: 300000 });
    const output = result.stdout + '\n' + result.stderr;
    const match = output.match(/Draft Media ID:\s*(\S+)/i);
    return json({
      ok: result.code === 0 && Boolean(match),
      code: result.code,
      mediaId: match ? match[1] : '',
      stdout: result.stdout.slice(-24000),
      stderr: result.stderr.slice(-8000),
    });
  });

  /** 草稿箱列表：工作台总览要知道现在堆了几篇。 */
  route('drafts', ['GET'], async () => {
    const config = await readConfig();
    const skillDir = resolvePath(config.skillDir, dshHome);
    const credentials = await wechatCredentials(skillDir);
    const token = await wechatToken(credentials);
    const response = await fetch(
      'https://api.weixin.qq.com/cgi-bin/draft/batchget?access_token=' + encodeURIComponent(token),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offset: 0, count: 20, no_content: 1 }),
        signal: AbortSignal.timeout(20000),
      },
    );
    const data = await response.json().catch(() => ({}));
    if (data.errcode) throw fail(502, `读取草稿箱失败：${data.errmsg || data.errcode}`);
    const items = (data.item || []).map((row) => ({
      mediaId: row.media_id,
      title: row.content?.news_item?.[0]?.title || '(无标题)',
      updated: row.update_time ? new Date(row.update_time * 1000).toISOString() : '',
    }));
    return json({ ok: true, total: data.total_count || items.length, items });
  });

  route('topics', ['POST'], async (request) => {
    const body = await readBody(request);
    const target = llmTarget(ctx);
    if (!target) throw fail(409, '宿主还没有选定默认模型，请在 DSH 模型设置里选一个。');
    const direction = String(body.direction || '').slice(0, 300) || '公众号工具实测向';
    const count = Math.min(Math.max(Number(body.count) || 6, 3), 10);
    const input = `方向：${direction}\n要 ${count} 个选题。`;
    const reply = await askModel(target, TOPIC_SYSTEM, input, 4000);
    const data = parseJsonReply(reply);
    const topics = Array.isArray(data.topics) ? data.topics.slice(0, count) : [];
    if (!topics.length) throw fail(502, '模型没有给出选题。');
    const session = await saveSession({ topics });
    return json({ ok: true, topics, session });
  });

  route('outline', ['POST'], async (request) => {
    const body = await readBody(request);
    const target = llmTarget(ctx);
    if (!target) throw fail(409, '宿主还没有选定默认模型。');
    const topic = String(body.topic || '').slice(0, 200);
    if (!topic) throw fail(400, '请先选一个选题。');
    const reply = await askModel(target, OUTLINE_SYSTEM, `选题：${topic}`, 6000);
    const data = parseJsonReply(reply);
    if (!Array.isArray(data.sections) || !data.sections.length) throw fail(502, '模型没有给出小节结构。');
    const outline = {
      title: String(data.title || topic),
      digest: String(data.digest || ''),
      summary: Array.isArray(data.summary) ? data.summary.map(String).slice(0, 3) : [],
      sections: data.sections.map((row) => ({
        heading: String(row?.heading || ''),
        points: Array.isArray(row?.points) ? row.points.map(String) : [],
      })),
      images: Array.isArray(data.images)
        ? data.images.map((row) => ({ after: String(row?.after || ''), alt: String(row?.alt || ''), brief: String(row?.brief || '') }))
        : [],
    };
    const session = await saveSession({ outline, title: outline.title, digest: outline.digest });
    return json({ ok: true, outline, session });
  });

  route('write', ['POST'], async (request) => {
    const body = await readBody(request);
    const target = llmTarget(ctx);
    if (!target) throw fail(409, '宿主还没有选定默认模型。');
    const outline = body.outline && typeof body.outline === 'object' ? body.outline : (await readSession()).outline;
    if (!outline || !Array.isArray(outline.sections) || !outline.sections.length) throw fail(400, '请先生成大纲。');
    const plan = JSON.stringify(
      {
        title: outline.title,
        summary: outline.summary,
        sections: outline.sections,
        images: outline.images,
      },
      null,
      2,
    );
    const reply = await askModel(target, WRITE_SYSTEM, `按这份大纲写正文：\n${plan}`, 12000);
    const markdown = String(reply).trim().replace(/^```[a-zA-Z]*\s*/, '').replace(/\s*```$/, '');
    const session = await saveSession({ markdown });
    return json({ ok: true, markdown, session });
  });

  /** 配图：Magpie 出图，直接落到 images 目录。 */
  route('image', ['POST'], async (request) => {
    const body = await readBody(request);
    const config = await readConfig();
    const workDir = await workDirOf(config);
    if (!workDir) throw fail(409, '请先配置工作目录。');
    const prompt = String(body.prompt || '').trim();
    if (!prompt) throw fail(400, '请填写画面描述。');
    const size = String(body.size || '1792x1024');
    const bytes = await magpieGenerate(config, prompt, size);

    const dir = join(workDir, config.imagesDir || 'images');
    await mkdir(dir, { recursive: true });
    const name = String(body.name || '').trim().replace(/[^\w.-]/g, '') || `gen-${Date.now()}.png`;
    const filename = IMAGE_EXT.test(name) ? name : name + '.png';
    await writeFile(join(dir, filename), bytes);
    return json({ ok: true, name: filename, bytes: bytes.length });
  });
}
