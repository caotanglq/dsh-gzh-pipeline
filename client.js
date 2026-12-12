window.__ModuleLoader__.load({
  id: 'dsh-gzh-pipeline',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback, useRef } = React;

    const PANEL = 'gzh-pipeline';
    const API = '/api/gzh-pipeline.';
    const LABEL = '公众号流水线';

    async function call(path, body) {
      const options =
        body === undefined
          ? { method: 'GET' }
          : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
      const response = await fetch(API + path, options);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `请求失败（${response.status}）`);
      return data;
    }

    const css = `
.gp{--gp-fg:var(--dsw-alias-text-primary,#1b1b19);--gp-muted:var(--dsw-alias-text-secondary,#77756e);
--gp-bg:var(--dsw-alias-bg-base,#ffffff);--gp-surface:var(--dsw-alias-bg-elevated,#f7f6f2);
--gp-line:var(--dsw-alias-border-base,#e3e1d9);--gp-accent:var(--dsw-alias-accent,#0f6b52);
height:100%;overflow:auto;background:var(--gp-bg);color:var(--gp-fg);
font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
.gp *{box-sizing:border-box}
.gp-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;
padding:24px 28px 18px;border-bottom:1px solid var(--gp-line)}
.gp-head h1{margin:0;font-size:20px;font-weight:700;letter-spacing:.2px}
.gp-sub{margin:6px 0 0;font-size:13px;color:var(--gp-muted);max-width:62ch}
.gp-body{padding:20px 28px 48px;max-width:1080px;display:flex;flex-direction:column;gap:16px}
.gp-card{background:var(--gp-surface);border:1px solid var(--gp-line);border-radius:12px;padding:18px 20px}
.gp-card h2{margin:0 0 14px;font-size:15px;font-weight:700;letter-spacing:.2px}
.gp button{font:inherit;cursor:pointer;border:1px solid var(--gp-line);border-radius:8px;
padding:7px 14px;background:var(--gp-bg);color:var(--gp-fg);transition:border-color .15s}
.gp button:hover:not(:disabled){border-color:var(--gp-accent)}
.gp button:disabled{opacity:.45;cursor:default}
.gp button.primary{background:var(--gp-accent);border-color:var(--gp-accent);color:#fff}
.gp input,.gp select{font:inherit;width:100%;padding:7px 10px;border:1px solid var(--gp-line);
border-radius:8px;background:var(--gp-bg);color:var(--gp-fg)}
.gp input:focus,.gp select:focus{outline:2px solid var(--gp-accent);outline-offset:1px}
.gp label{display:block}
.gp .lbl{display:block;font-size:12px;font-weight:600;color:var(--gp-muted);margin-bottom:5px;letter-spacing:.3px}
.gp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.gp-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px}
.gp-hint{font-size:12px;color:var(--gp-muted)}
.gp-checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px}
.gp-check{display:flex;align-items:flex-start;gap:8px;font-size:13px;padding:8px 10px;
background:var(--gp-bg);border:1px solid var(--gp-line);border-radius:8px;min-width:0}
.gp-check .txt{min-width:0;overflow-wrap:anywhere}
.gp-check .txt b{display:block;font-weight:600}
.gp-check .txt span{color:var(--gp-muted);font-size:11.5px}
.gp-dot{width:8px;height:8px;border-radius:50%;flex:none;margin-top:6px;background:#b9b6ac}
.gp-dot.ok{background:#1a9c6d}.gp-dot.bad{background:#d64545}.gp-dot.warn{background:#d69a1a}
.gp-table{width:100%;border-collapse:collapse;font-size:13px;margin-top:4px}
.gp-table th,.gp-table td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--gp-line);vertical-align:top}
.gp-table th{font-size:11.5px;font-weight:600;color:var(--gp-muted);letter-spacing:.4px}
.gp-badge{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.4px}
.gp-badge.pass{background:rgba(26,156,109,.14);color:#12805a}
.gp-badge.warn{background:rgba(214,154,26,.16);color:#946706}
.gp-badge.fail{background:rgba(214,69,69,.14);color:#b62f2f}
.gp-summary{display:flex;gap:18px;flex-wrap:wrap;font-size:13px;margin-bottom:12px}
.gp-summary b{font-size:16px;font-weight:700}
.gp pre{margin:0;padding:12px 14px;background:var(--gp-bg);border:1px solid var(--gp-line);
border-radius:8px;font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
white-space:pre-wrap;overflow-wrap:anywhere;max-height:340px;overflow:auto;color:var(--gp-fg)}
.gp-alert{padding:10px 14px;border-radius:8px;background:rgba(214,69,69,.1);
border:1px solid rgba(214,69,69,.35);color:#b62f2f;font-size:13px}
.gp-ok{background:rgba(26,156,109,.1);border-color:rgba(26,156,109,.35);color:#12805a}
.gp-mono{font:12.5px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow-wrap:anywhere}
.gp-empty{font-size:13px;color:var(--gp-muted)}
`;

    function Card({ title, children }) {
      return h('section', { className: 'gp-card' }, h('h2', null, title), children);
    }

    function Check({ ok, warn, label, detail }) {
      const tone = ok ? 'ok' : warn ? 'warn' : 'bad';
      return h(
        'div',
        { className: 'gp-check' },
        h('i', { className: 'gp-dot ' + tone, 'aria-hidden': true }),
        h(
          'div',
          { className: 'txt' },
          h('b', null, label),
          detail ? h('span', null, detail) : null,
        ),
      );
    }

    function Field({ label, hint, children }) {
      return h(
        'label',
        null,
        h('span', { className: 'lbl' }, label),
        children,
        hint ? h('span', { className: 'gp-hint' }, hint) : null,
      );
    }

    function Badge({ status }) {
      const tone = status === 'pass' ? 'pass' : status === 'warn' ? 'warn' : 'fail';
      const text = status === 'pass' ? '通过' : status === 'warn' ? '提示' : '不通过';
      return h('span', { className: 'gp-badge ' + tone }, text);
    }

    function Panel() {
      const [status, setStatus] = useState(null);
      const [form, setForm] = useState(null);
      const [error, setError] = useState('');
      const [note, setNote] = useState('');
      const [busy, setBusy] = useState('');
      const [report, setReport] = useState(null);
      const [pushResult, setPushResult] = useState(null);
      const [log, setLog] = useState('');
      const [noSafeCrop, setNoSafeCrop] = useState(true);
      const alive = useRef(true);

      useEffect(() => {
        alive.current = true;
        return () => {
          alive.current = false;
        };
      }, []);

      const load = useCallback(async () => {
        setBusy('status');
        setError('');
        try {
          const data = await call('status');
          if (!alive.current) return;
          setStatus(data);
          setForm((prev) => prev || { ...data.config });
        } catch (err) {
          if (alive.current) setError(err.message);
        } finally {
          if (alive.current) setBusy('');
        }
      }, []);

      useEffect(() => {
        load();
      }, [load]);

      const patch = (key) => (event) => {
        const value = event.target.value;
        setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
        setNote('');
      };

      async function saveConfig() {
        if (!form) return;
        setBusy('save');
        setError('');
        setNote('');
        try {
          const data = await call('config', form);
          if (!alive.current) return;
          setForm({ ...data.config });
          setNote('配置已保存到本机。');
          await load();
        } catch (err) {
          if (alive.current) setError(err.message);
        } finally {
          if (alive.current) setBusy('');
        }
      }

      async function runValidate() {
        if (!form) return;
        setBusy('validate');
        setError('');
        setNote('');
        setReport(null);
        try {
          const data = await call('validate', {
            html: form.html,
            title: form.title,
            profile: form.profile,
          });
          if (!alive.current) return;
          setReport(data);
          setLog((data.stdout || '') + (data.stderr ? '\n[stderr]\n' + data.stderr : ''));
          if (!data.ok) setError('质检脚本没有产出报告，请看下方日志。');
        } catch (err) {
          if (alive.current) setError(err.message);
        } finally {
          if (alive.current) setBusy('');
        }
      }

      async function runPush() {
        if (!form) return;
        setBusy('push');
        setError('');
        setNote('');
        setPushResult(null);
        try {
          const data = await call('push', {
            html: form.html,
            title: form.title,
            digest: form.digest,
            author: form.author,
            noSafeCrop,
          });
          if (!alive.current) return;
          setPushResult(data);
          setLog((data.stdout || '') + (data.stderr ? '\n[stderr]\n' + data.stderr : ''));
          if (!data.ok) setError('推送没有拿到 Draft Media ID，请看下方日志。');
        } catch (err) {
          if (alive.current) setError(err.message);
        } finally {
          if (alive.current) setBusy('');
        }
      }

      const env = status;
      const articles = env?.workspace?.articles || [];
      const reportData = report?.report;

      return h(
        'div',
        { className: 'gp' },
        h('style', null, css),
        h(
          'header',
          { className: 'gp-head' },
          h(
            'div',
            null,
            h('h1', null, LABEL),
            h('p', { className: 'gp-sub' }, '质检与推送都调用本机 gzh-article-pipeline 的 Python 脚本，稿子不经过第三方。'),
          ),
          h('button', { type: 'button', onClick: load, disabled: busy === 'status' }, busy === 'status' ? '检查中…' : '刷新环境'),
        ),
        h(
          'div',
          { className: 'gp-body' },
          error ? h('div', { className: 'gp-alert' }, error) : null,
          note ? h('div', { className: 'gp-alert gp-ok' }, note) : null,

          h(
            Card,
            { title: '环境体检' },
            env
              ? h(
                  'div',
                  { className: 'gp-checks' },
                  h(Check, {
                    ok: env.skill?.ok,
                    label: 'Skill 目录',
                    detail: env.skill?.dir || '未填写',
                  }),
                  h(Check, {
                    ok: env.skill?.validate,
                    label: '质检脚本',
                    detail: env.skill?.validate ? 'validate_article.py' : '缺失',
                  }),
                  h(Check, {
                    ok: env.skill?.push,
                    label: '推送脚本',
                    detail: env.skill?.push ? 'upload_to_wechat.py' : '缺失',
                  }),
                  h(Check, {
                    ok: env.wechat?.configured,
                    label: '微信凭证',
                    detail: env.wechat?.configured ? 'appid / appsecret 已配置' : 'references/config.json 缺少 appid 或 appsecret',
                  }),
                  h(Check, {
                    ok: env.python?.ok,
                    label: 'Python',
                    detail: env.python?.ok ? env.python.version : `执行 ${env.python?.command} 失败`,
                  }),
                  h(Check, {
                    ok: env.workspace?.ok,
                    label: '工作目录',
                    detail: env.workspace?.dir || '未填写',
                  }),
                  h(Check, {
                    ok: env.workspace?.images?.ok,
                    warn: env.workspace?.images?.ok && env.workspace?.images?.count === 0,
                    label: '正文图片',
                    detail: env.workspace?.images?.ok
                      ? `${env.workspace.images.count} 张 · ${env.workspace.images.path}`
                      : '图片目录不存在',
                  }),
                )
              : h('div', { className: 'gp-empty' }, '正在读取环境…'),
          ),

          form
            ? h(
                Card,
                { title: '文章配置' },
                h(
                  'div',
                  { className: 'gp-grid' },
                  h(Field, { label: '工作目录', hint: '构建产物的目录' }, h('input', { value: form.workDir || '', onChange: patch('workDir'), placeholder: '例如 E:\\deepseek\\gzh-caotang' })),
                  h(
                    Field,
                    { label: '文章 HTML' },
                    h(
                      'div',
                      { style: { display: 'flex', gap: '8px' } },
                      h('input', { value: form.html || '', onChange: patch('html'), placeholder: 'article.html', list: 'gp-articles' }),
                      h('datalist', { id: 'gp-articles' }, articles.map((name) => h('option', { key: name, value: name }))),
                    ),
                    articles.length ? h('span', { className: 'gp-hint' }, `目录内发现 ${articles.length} 个文件`) : null,
                  ),
                  h(Field, { label: '图片目录', hint: '正文插图，相对工作目录' }, h('input', { value: form.imagesDir || '', onChange: patch('imagesDir') })),
                  h(Field, { label: '封面图', hint: '相对工作目录' }, h('input', { value: form.cover || '', onChange: patch('cover') })),
                  h(Field, { label: '标题' }, h('input', { value: form.title || '', onChange: patch('title'), placeholder: '推送时用的标题' })),
                  h(
                    Field,
                    { label: '质检档位' },
                    h(
                      'select',
                      { value: form.profile, onChange: patch('profile') },
                      h('option', { value: 'tool_review' }, '工具实测 850~1450 字'),
                      h('option', { value: 'brief' }, 'AI 快讯 400~850 字'),
                      h('option', { value: 'standard' }, '精简流 950~1300 字'),
                      h('option', { value: 'deep' }, '深度 1000~2200 字'),
                    ),
                  ),
                  h(Field, { label: '作者' }, h('input', { value: form.author || '', onChange: patch('author'), placeholder: '留空则用脚本默认' })),
                ),
                h(
                  Field,
                  { label: '摘要' },
                  h('textarea', {
                    value: form.digest || '',
                    onChange: patch('digest'),
                    rows: 3,
                    style: {
                      width: '100%',
                      font: 'inherit',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--gp-line)',
                      background: 'var(--gp-bg)',
                      color: 'var(--gp-fg)',
                      resize: 'vertical',
                    },
                    placeholder: '不超过 120 字',
                  }),
                ),
                h(
                  'div',
                  { className: 'gp-row' },
                  h('button', { type: 'button', className: 'primary', onClick: saveConfig, disabled: busy === 'save' }, busy === 'save' ? '保存中…' : '保存配置'),
                  h('span', { className: 'gp-hint' }, '存在 ~/.dsh/gzh-pipeline/config.json'),
                ),
              )
            : null,

          h(
            Card,
            { title: '质检' },
            h(
              'div',
              { className: 'gp-row' },
              h('button', { type: 'button', className: 'primary', onClick: runValidate, disabled: busy === 'validate' }, busy === 'validate' ? '质检中…' : '运行质检'),
              h('span', { className: 'gp-hint' }, '9 项检查：标题、字数、段落、AI 味、红线、配图、密度、结构、排版完整性'),
            ),
            reportData
              ? h(
                  'div',
                  { style: { marginTop: '16px' } },
                  h(
                    'div',
                    { className: 'gp-summary' },
                    h('span', null, '通过 ', h('b', null, reportData.passed)),
                    h('span', null, '提示 ', h('b', null, reportData.warningCount)),
                    h('span', null, '不通过 ', h('b', null, reportData.failCount)),
                  ),
                  h(
                    'table',
                    { className: 'gp-table' },
                    h('thead', null, h('tr', null, h('th', null, '项目'), h('th', null, '结论'), h('th', null, '说明'))),
                    h(
                      'tbody',
                      null,
                      reportData.checks.map((row) =>
                        h(
                          'tr',
                          { key: row.key },
                          h('td', null, row.label),
                          h('td', null, h(Badge, { status: row.status })),
                          h('td', { className: 'gp-hint' }, row.detail || '—'),
                        ),
                      ),
                    ),
                  ),
                )
              : null,
          ),

          h(
            Card,
            { title: '推送草稿箱' },
            h(
              'div',
              { className: 'gp-row' },
              h('button', { type: 'button', className: 'primary', onClick: runPush, disabled: busy === 'push' }, busy === 'push' ? '推送中…' : '推送到草稿箱'),
              h(
                'label',
                { style: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' } },
                h('input', {
                  type: 'checkbox',
                  checked: noSafeCrop,
                  onChange: (event) => setNoSafeCrop(event.target.checked),
                  style: { width: 'auto' },
                }),
                '不裁封面（保留原图满版）',
              ),
            ),
            h('p', { className: 'gp-hint', style: { marginTop: '10px' } }, '草稿新建，不会覆盖已有草稿；同名旧稿需要到公众号后台手动删除。'),
            pushResult
              ? h(
                  'div',
                  { style: { marginTop: '14px' } },
                  h(
                    'div',
                    { className: 'gp-row', style: { marginTop: 0 } },
                    h('span', { className: 'gp-hint' }, pushResult.ok ? '已进入草稿箱' : '未完成'),
                    pushResult.mediaId
                      ? h('span', { className: 'gp-mono', style: { color: 'var(--gp-accent)', fontWeight: 600 } }, pushResult.mediaId)
                      : null,
                  ),
                )
              : null,
          ),

          h(Card, { title: '运行日志' }, h('pre', null, log || '运行质检或推送后，脚本输出会显示在这里。')),
        ),
      );
    }

    function apply(ctx) {
      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL }, Panel));
      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register({ name: 'sidebar.panellist', id: PANEL, order: 72, label: () => LABEL }, ({ size = 20 }) =>
          h(
            'svg',
            {
              width: size,
              height: size,
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 1.7,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
              'aria-hidden': true,
            },
            h('rect', { x: 4, y: 3, width: 16, height: 18, rx: 2.5 }),
            h('path', { d: 'M8 8h8M8 12h8M8 16h4' }),
          ),
        ),
      );
    }

    return { name: PANEL, inject: ['slots'], apply };
  },
});
