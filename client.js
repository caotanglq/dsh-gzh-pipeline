window.__ModuleLoader__.load({
  id: 'dsh-gzh-pipeline',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback, useRef } = React;

    const PANEL = 'gzh-pipeline';
    const API = '/api/gzh-pipeline.';
    const LABEL = '公众号流水线';

    const NAV = [
      { id: 'overview', label: '总览', hint: '环境与项目' },
      { id: 'topics', label: '选题', hint: '按准则出题' },
      { id: 'outline', label: '大纲', hint: '结构与配图位' },
      { id: 'write', label: '写作', hint: '正文成稿' },
      { id: 'format', label: '排版', hint: '生成微信 HTML' },
      { id: 'images', label: '配图', hint: '真机图与生图' },
      { id: 'validate', label: '质检', hint: '九项检查' },
      { id: 'push', label: '推送', hint: '进草稿箱' },
      { id: 'drafts', label: '草稿箱', hint: '已存草稿' },
      { id: 'settings', label: '设置', hint: '路径与凭证' },
    ];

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
.gp{--fg:var(--dsw-alias-text-primary,#1b1b19);--mut:var(--dsw-alias-text-secondary,#77756e);
--bg:var(--dsw-alias-bg-base,#fff);--sur:var(--dsw-alias-bg-elevated,#f8f7f3);
--line:var(--dsw-alias-border-base,#e4e2da);--acc:var(--dsw-alias-accent,#0f6b52);
height:100%;display:flex;flex-direction:column;background:var(--bg);color:var(--fg);
font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
.gp *{box-sizing:border-box}
.gp-top{display:flex;align-items:center;justify-content:space-between;gap:16px;
padding:14px 20px;border-bottom:1px solid var(--line);flex:none}
.gp-top h1{margin:0;font-size:16px;font-weight:700;letter-spacing:.3px}
.gp-lamps{display:flex;gap:12px;align-items:center;font-size:12px;color:var(--mut)}
.gp-lamp{display:flex;align-items:center;gap:5px}
.gp-dot{width:7px;height:7px;border-radius:50%;background:#c3c0b6}
.gp-dot.ok{background:#1a9c6d}.gp-dot.bad{background:#d64545}.gp-dot.warn{background:#d69a1a}
.gp-main{display:flex;flex:1;min-height:0}
.gp-nav{width:150px;flex:none;border-right:1px solid var(--line);padding:10px 8px;
display:flex;flex-direction:column;gap:2px;overflow:auto;background:var(--sur)}
.gp-nav button{font:inherit;text-align:left;border:0;background:transparent;color:var(--fg);
padding:7px 10px;border-radius:8px;cursor:pointer;display:block;width:100%}
.gp-nav button:hover{background:rgba(0,0,0,.04)}
.gp-nav button.on{background:var(--acc);color:#fff}
.gp-nav button.on .hint{color:rgba(255,255,255,.72)}
.gp-nav .hint{display:block;font-size:10.5px;color:var(--mut);letter-spacing:.2px}
.gp-pane{flex:1;min-width:0;overflow:auto;padding:20px 24px 48px}
.gp-pane h2{margin:0 0 4px;font-size:15px;font-weight:700}
.gp-pane .desc{margin:0 0 16px;font-size:12.5px;color:var(--mut);max-width:70ch}
.gp button.act{font:inherit;cursor:pointer;border:1px solid var(--line);border-radius:8px;
padding:7px 14px;background:var(--bg);color:var(--fg)}
.gp button.act:hover:not(:disabled){border-color:var(--acc)}
.gp button.act:disabled{opacity:.45;cursor:default}
.gp button.act.primary{background:var(--acc);border-color:var(--acc);color:#fff}
.gp input,.gp select,.gp textarea{font:inherit;width:100%;padding:7px 10px;border:1px solid var(--line);
border-radius:8px;background:var(--bg);color:var(--fg)}
.gp textarea{resize:vertical;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.7}
.gp input:focus,.gp select:focus,.gp textarea:focus{outline:2px solid var(--acc);outline-offset:1px}
.gp .lbl{display:block;font-size:11.5px;font-weight:600;color:var(--mut);margin-bottom:5px;letter-spacing:.3px}
.gp .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.gp .hint{font-size:11.5px;color:var(--mut)}
.gp .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:18px}
.gp .stat{background:var(--sur);border:1px solid var(--line);border-radius:10px;padding:12px 14px}
.gp .stat b{display:block;font-size:22px;font-weight:700;line-height:1.2}
.gp .stat span{font-size:11.5px;color:var(--mut)}
.gp .card{background:var(--sur);border:1px solid var(--line);border-radius:10px;padding:14px 16px;margin-bottom:12px}
.gp .card.click{cursor:pointer}
.gp .card.click:hover{border-color:var(--acc)}
.gp .card.pick{border-color:var(--acc);box-shadow:0 0 0 1px var(--acc) inset}
.gp .card h3{margin:0 0 6px;font-size:13.5px;font-weight:700}
.gp .card p{margin:0 0 4px;font-size:12.5px;color:var(--mut)}
.gp .card p b{color:var(--fg);font-weight:600}
.gp .score{float:right;font-size:12px;font-weight:700;color:var(--acc)}
.gp .two{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}
@media (max-width:900px){.gp .two{grid-template-columns:1fr}}
.gp .frame{width:100%;height:520px;border:1px solid var(--line);border-radius:10px;background:#fff}
.gp table{width:100%;border-collapse:collapse;font-size:12.5px}
.gp th,.gp td{text-align:left;padding:7px 9px;border-bottom:1px solid var(--line);vertical-align:top}
.gp th{font-size:11px;font-weight:600;color:var(--mut);letter-spacing:.4px}
.gp .badge{display:inline-block;padding:1px 8px;border-radius:999px;font-size:10.5px;font-weight:700}
.gp .badge.pass{background:rgba(26,156,109,.14);color:#12805a}
.gp .badge.warn{background:rgba(214,154,26,.16);color:#946706}
.gp .badge.fail{background:rgba(214,69,69,.14);color:#b62f2f}
.gp .alert{padding:9px 12px;border-radius:8px;background:rgba(214,69,69,.1);
border:1px solid rgba(214,69,69,.35);color:#b62f2f;font-size:12.5px;margin-bottom:12px}
.gp .alert.ok{background:rgba(26,156,109,.1);border-color:rgba(26,156,109,.35);color:#12805a}
.gp pre{margin:0;padding:11px 13px;background:var(--bg);border:1px solid var(--line);border-radius:8px;
font:11.5px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap;
overflow-wrap:anywhere;max-height:300px;overflow:auto}
.gp .thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.gp .thumb{border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--bg)}
.gp .thumb img{display:block;width:100%;height:100px;object-fit:cover}
.gp .thumb span{display:block;padding:5px 7px;font-size:10.5px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gp .list{border:1px solid var(--line);border-radius:10px;overflow:hidden}
.gp .list .it{display:flex;justify-content:space-between;gap:10px;padding:9px 12px;font-size:12.5px;
border-bottom:1px solid var(--line);cursor:pointer}
.gp .list .it:last-child{border-bottom:0}
.gp .list .it:hover{background:rgba(0,0,0,.03)}
.gp .empty{font-size:12.5px;color:var(--mut);padding:18px 0}
`;

    function Dot({ tone }) {
      return h('i', { className: 'gp-dot ' + (tone || '') , 'aria-hidden': true });
    }

    function Panel() {
      const [status, setStatus] = useState(null);
      const [session, setSession] = useState({});
      const [config, setConfig] = useState(null);
      const [nav, setNav] = useState('overview');
      const [busy, setBusy] = useState('');
      const [error, setError] = useState('');
      const [note, setNote] = useState('');
      const [log, setLog] = useState('');
      const [projects, setProjects] = useState([]);
      const [drafts, setDrafts] = useState(null);
      const [report, setReport] = useState(null);
      const [preview, setPreview] = useState('');
      const [rendered, setRendered] = useState(null);
      const [imageList, setImageList] = useState([]);
      const [direction, setDirection] = useState('');
      const [topicCount, setTopicCount] = useState(6);
      const [promptText, setPromptText] = useState('');
      const [imgSize, setImgSize] = useState('1792x1024');
      const [imgName, setImgName] = useState('');
      const [noSafeCrop, setNoSafeCrop] = useState(true);
      const alive = useRef(true);

      useEffect(() => {
        alive.current = true;
        return () => { alive.current = false; };
      }, []);

      const flash = (message) => { setNote(message); setError(''); };

      const loadStatus = useCallback(async () => {
        try {
          const data = await call('status');
          if (!alive.current) return;
          setStatus(data);
          setSession(data.session || {});
          setConfig(data.config);
        } catch (err) {
          if (alive.current) setError(err.message);
        }
      }, []);

      const loadProjects = useCallback(async () => {
        try {
          const data = await call('projects');
          if (alive.current) setProjects(data.items || []);
        } catch (err) {
          if (alive.current) setError(err.message);
        }
      }, []);

      const loadDrafts = useCallback(async () => {
        try {
          const data = await call('drafts');
          if (alive.current) setDrafts(data);
        } catch (err) {
          if (alive.current) setDrafts({ error: err.message, items: [] });
        }
      }, []);

      useEffect(() => { loadStatus(); loadProjects(); }, [loadStatus, loadProjects]);

      useEffect(() => {
        if (nav === 'drafts' && drafts === null) loadDrafts();
      }, [nav, drafts, loadDrafts]);

      const patchSession = useCallback(async (patch) => {
        setSession((prev) => ({ ...prev, ...patch }));
        try {
          const data = await call('session', patch);
          if (alive.current && data.session) setSession(data.session);
        } catch { /* 会话保存失败不打断操作 */ }
      }, []);

      async function guard(key, action) {
        setBusy(key);
        setError('');
        setNote('');
        try {
          await action();
        } catch (err) {
          if (alive.current) setError(err.message);
        } finally {
          if (alive.current) setBusy('');
        }
      }

      const doTopics = () => guard('topics', async () => {
        const data = await call('topics', { direction, count: topicCount });
        if (!alive.current) return;
        setSession(data.session || {});
        flash(`出了 ${data.topics.length} 个选题。`);
      });

      const doOutline = () => guard('outline', async () => {
        if (!session.topic) throw new Error('先在选题里点一个标题。');
        const data = await call('outline', { topic: session.topic });
        if (!alive.current) return;
        setSession(data.session || {});
        setNav('outline');
        flash('大纲已生成，往下可以写正文。');
      });

      const doWrite = () => guard('write', async () => {
        if (!session.outline) throw new Error('先生成大纲。');
        const data = await call('write', { outline: session.outline });
        if (!alive.current) return;
        setSession(data.session || {});
        setNav('write');
        flash('正文已生成，可以改完再排版。');
      });

      const doPreview = () => guard('preview', async () => {
        if (!session.markdown) throw new Error('还没有正文。');
        const data = await call('render', {
          markdown: session.markdown,
          skin: session.skin || 'native',
          theme: session.theme || {},
          preview: true,
          series: true,
          summary: session.outline?.summary || [],
          outroAuthor: config?.author || '',
        });
        if (!alive.current) return;
        setPreview(data.html || '');
        setRendered(data);
        flash(`预览已生成：${data.cjk} 汉字 · ${data.images} 图`);
      });

      const doRender = () => guard('render', async () => {
        if (!session.markdown) throw new Error('还没有正文。');
        const data = await call('render', {
          markdown: session.markdown,
          skin: session.skin || 'native',
          theme: session.theme || {},
          series: true,
          summary: session.outline?.summary || [],
          outroAuthor: config?.author || '',
          out: config?.html || 'article.html',
        });
        if (!alive.current) return;
        setRendered(data);
        setLog(`写出：${data.out}\n${data.cjk} 汉字 · ${data.images} 图 · ${data.bytes} 字节`);
        await loadProjects();
        flash(`已写出 ${data.out}`);
      });

      const doImage = () => guard('image', async () => {
        if (!promptText.trim()) throw new Error('先写画面描述。');
        const data = await call('image', { prompt: promptText, size: imgSize, name: imgName });
        if (!alive.current) return;
        flash(`已生成 ${data.name}（${Math.round(data.bytes / 1024)} KB）`);
        await loadStatus();
        setPromptText('');
        setImgName('');
      });

      const doValidate = () => guard('validate', async () => {
        const data = await call('validate', {
          html: config?.html || 'article.html',
          title: config?.title || session.title || '',
          profile: config?.profile,
        });
        if (!alive.current) return;
        setReport(data.report);
        setLog((data.stdout || '') + (data.stderr ? '\n[stderr]\n' + data.stderr : ''));
        if (!data.ok) throw new Error('质检脚本没有产出报告，看下面的输出。');
      });

      const doPush = () => guard('push', async () => {
        const data = await call('push', {
          html: config?.html || 'article.html',
          title: config?.title || session.title || '',
          digest: config?.digest || session.digest || '',
          noSafeCrop,
        });
        setLog((data.stdout || '') + (data.stderr ? '\n[stderr]\n' + data.stderr : ''));
        if (!data.ok) throw new Error('推送没拿到 Draft Media ID。');
        flash('已进草稿箱：' + data.mediaId);
        setDrafts(null);
        await loadDrafts();
      });

      const saveConfig = () => guard('save', async () => {
        const data = await call('config', config);
        if (!alive.current) return;
        setConfig(data.config);
        await loadStatus();
        await loadProjects();
        flash('配置已保存。');
      });

      const setCfg = (key) => (event) => {
        const value = event.target.value;
        setConfig((prev) => ({ ...prev, [key]: value }));
      };

      async function pickArticle(name) {
        if (name === config?.html) return;
        const next = { ...config, html: name };
        setConfig(next);
        try {
          const data = await call('config', next);
          if (alive.current) setConfig(data.config);
          flash('当前文章切到 ' + name);
        } catch (err) {
          if (alive.current) setError(err.message);
        }
      }

      const env = status;
      const okCount = env ? [env.skill?.ok, env.skill?.validate, env.skill?.push, env.wechat?.configured, env.python?.ok, env.workspace?.ok, env.model?.ok].filter(Boolean).length : 0;
      const current = projects.find((row) => row.name === (config?.html || ''));
      const md = session.markdown || '';
      const mdCjk = (md.match(/[\u4e00-\u9fff]/g) || []).length;
      const theme = session.theme || {};

      // 只改本地状态，失焦时才落盘：避免每敲一个字符发一次请求
      const setTheme = (key) => (event) => {
        const value = event.target.value;
        setSession((prev) => ({ ...prev, theme: { ...(prev.theme || {}), [key]: value } }));
      };
      const persistTheme = () => patchSession({ theme: session.theme || {} });

      function renderModule() {
        if (nav === 'overview') {
          return h('div', null,
            h('h2', null, '总览'),
            h('p', { className: 'desc' }, '看环境、看项目、看草稿箱。红点先修，再往下写。'),
            h('div', { className: 'stats' },
              h('div', { className: 'stat' }, h('b', null, okCount + '/7'), h('span', null, '环境项通过')),
              h('div', { className: 'stat' }, h('b', null, current?.cjk ?? '—'), h('span', null, '当前文章汉字')),
              h('div', { className: 'stat' }, h('b', null, current?.images ?? '—'), h('span', null, '正文配图')),
              h('div', { className: 'stat' }, h('b', null, drafts?.total ?? '—'), h('span', null, '草稿箱篇数')),
            ),
            h('div', { className: 'card' },
              h('h3', null, '环境'),
              h('div', { className: 'row', style: { gap: '18px', marginTop: '6px' } },
                [['Skill', env?.skill?.ok], ['质检脚本', env?.skill?.validate], ['推送脚本', env?.skill?.push],
                 ['微信凭证', env?.wechat?.configured], ['Python', env?.python?.ok], ['工作目录', env?.workspace?.ok],
                 ['宿主模型', env?.model?.ok]].map(([label, ok]) =>
                  h('span', { key: label, className: 'gp-lamp' }, h(Dot, { tone: ok ? 'ok' : 'bad' }), label)),
              ),
              env?.model?.ok ? h('p', { style: { marginTop: '8px' } }, '模型：', h('b', null, env.model.model)) : h('p', { className: 'hint', style: { marginTop: '8px', color: '#b62f2f' } }, '没有可用的宿主模型，选题/大纲/写作会失败。去 DSH 设置里选一个。'),
            ),
            h('div', { className: 'card' },
              h('h3', null, '项目'),
              projects.length
                ? h('div', { className: 'list' }, projects.map((row) =>
                    h('div', {
                      key: row.name,
                      className: 'it',
                      onClick: () => { pickArticle(row.name); },
                    },
                      h('span', null, row.name, row.name === config?.html ? h('b', { style: { marginLeft: '8px', color: 'var(--acc)' } }, '当前') : null),
                      h('span', { className: 'hint' }, `${row.cjk} 汉字 · ${row.images} 图 · ${Math.round(row.bytes / 1024)} KB`),
                    )))
                : h('div', { className: 'empty' }, '工作目录里还没有 html 或 md 文件。'),
            ),
          );
        }

        if (nav === 'topics') {
          return h('div', null,
            h('h2', null, '选题'),
            h('p', { className: 'desc' }, '按工具实测准则出题：标题 22~26 字、必须落到具体对象、带分数与风险。'),
            h('div', { className: 'row', style: { marginBottom: '14px' } },
              h('div', { style: { flex: '1 1 260px' } },
                h('span', { className: 'lbl' }, '方向'),
                h('input', { value: direction, onChange: (e) => setDirection(e.target.value), placeholder: '比如：公众号排版工具 / 本地 AI 工作流' })),
              h('div', { style: { width: '110px' } },
                h('span', { className: 'lbl' }, '数量'),
                h('select', { value: topicCount, onChange: (e) => setTopicCount(Number(e.target.value)) },
                  [3, 4, 5, 6, 8, 10].map((n) => h('option', { key: n, value: n }, n + ' 个')))),
              h('button', { className: 'act primary', onClick: doTopics, disabled: busy === 'topics' },
                busy === 'topics' ? '生成中…' : '生成选题'),
            ),
            (session.topics || []).length
              ? (session.topics || []).map((row, index) =>
                  h('div', {
                    key: index,
                    className: 'card click' + (session.topic === row.title ? ' pick' : ''),
                    onClick: () => patchSession({ topic: row.title }),
                  },
                    row.score != null ? h('span', { className: 'score' }, row.score + ' 分') : null,
                    h('h3', null, row.title),
                    row.angle ? h('p', null, h('b', null, '角度 '), row.angle) : null,
                    row.reader ? h('p', null, h('b', null, '读者 '), row.reader) : null,
                    row.hook ? h('p', null, h('b', null, '钩子 '), row.hook) : null,
                    row.risk ? h('p', null, h('b', null, '风险 '), row.risk) : null,
                  ))
              : h('div', { className: 'empty' }, '还没有选题。填个方向点生成。'),
            session.topic ? h('div', { className: 'row', style: { marginTop: '14px' } },
              h('button', { className: 'act primary', onClick: doOutline, disabled: busy === 'outline' },
                busy === 'outline' ? '排结构中…' : '用这个选题生成大纲'),
              h('span', { className: 'hint' }, '已选：' + session.topic),
            ) : null,
          );
        }

        if (nav === 'outline') {
          const outline = session.outline;
          return h('div', null,
            h('h2', null, '大纲'),
            h('p', { className: 'desc' }, '小节结构、要点、配图位。配图位决定后面要生成几张图。'),
            !outline
              ? h('div', { className: 'empty' }, '还没有大纲。先去选题生成。')
              : h('div', null,
                  h('div', { className: 'card' },
                    h('h3', null, outline.title),
                    outline.digest ? h('p', null, outline.digest) : null,
                    (outline.summary || []).length
                      ? h('p', { style: { marginTop: '8px' } }, h('b', null, '结论 '), (outline.summary || []).join(' / '))
                      : null,
                  ),
                  (outline.sections || []).map((row, index) =>
                    h('div', { key: index, className: 'card' },
                      h('h3', null, `${index + 1}. ${row.heading}`),
                      (row.points || []).map((point, k) => h('p', { key: k }, '· ' + point)),
                    )),
                  (outline.images || []).length
                    ? h('div', { className: 'card' },
                        h('h3', null, '配图规划'),
                        (outline.images || []).map((row, index) =>
                          h('p', { key: index }, h('b', null, (row.after || '') + ' 之后 '), row.alt, row.brief ? ' — ' + row.brief : '')),
                      )
                    : null,
                  h('div', { className: 'row', style: { marginTop: '14px' } },
                    h('button', { className: 'act primary', onClick: doWrite, disabled: busy === 'write' },
                      busy === 'write' ? '写正文中…' : '按大纲写正文'),
                    h('button', { className: 'act', onClick: doOutline, disabled: busy === 'outline' }, '重排大纲'),
                  ),
                ),
          );
        }

        if (nav === 'write') {
          return h('div', null,
            h('h2', null, '写作'),
            h('p', { className: 'desc' }, '正文可以直接改。字数实时统计，850~1450 汉字是工具实测的舒适区。'),
            h('div', { className: 'row', style: { marginBottom: '10px' } },
              h('button', { className: 'act primary', onClick: doWrite, disabled: busy === 'write' },
                busy === 'write' ? '写正文中…' : '重新生成正文'),
              h('button', { className: 'act', onClick: () => { setNav('format'); } }, '送去排版'),
              h('span', { className: 'hint' }, `${mdCjk} 汉字 · ${md.length} 字符`),
            ),
            h('textarea', {
              value: md,
              onChange: (e) => setSession((prev) => ({ ...prev, markdown: e.target.value })),
              onBlur: () => patchSession({ markdown }),
              rows: 24,
              placeholder: '## 小标题\n\n一段一两句。\n\n![图注](ui-xxx.png)',
            }),
          );
        }

        if (nav === 'format') {
          return h('div', null,
            h('h2', null, '排版'),
            h('p', { className: 'desc' }, 'Markdown 换成微信能直接粘的 HTML。预览里图片走本机路由，和公众号显示接近。'),
            h('div', { className: 'two' },
              h('div', null,
                h('div', { className: 'row', style: { marginBottom: '10px', gap: '8px' } },
                  h('div', { style: { width: '130px' } },
                    h('span', { className: 'lbl' }, '版式'),
                    h('select', { value: session.skin || 'native', onChange: (e) => patchSession({ skin: e.target.value }) },
                      h('option', { value: 'native' }, '原生裸感'),
                      h('option', { value: 'editorial' }, '内刊编辑'))),
                  h('div', { style: { width: '90px' } },
                    h('span', { className: 'lbl' }, '字号'),
                    h('input', { value: theme.font_size || '15px', onChange: setTheme('font_size'), onBlur: persistTheme })),
                  h('div', { style: { width: '80px' } },
                    h('span', { className: 'lbl' }, '行距'),
                    h('input', { value: theme.line_height || '1.6', onChange: setTheme('line_height'), onBlur: persistTheme })),
                  h('div', { style: { width: '90px' } },
                    h('span', { className: 'lbl' }, '字距'),
                    h('input', { value: theme.letter_spacing || '0.8px', onChange: setTheme('letter_spacing'), onBlur: persistTheme })),
                  h('div', { style: { width: '100px' } },
                    h('span', { className: 'lbl' }, '对齐'),
                    h('select', { value: theme.text_align || 'left', onChange: setTheme('text_align') },
                      h('option', { value: 'left' }, '左对齐'),
                      h('option', { value: 'justify' }, '两端对齐'))),
                ),
                h('textarea', {
                  value: md,
                  onChange: (e) => setSession((prev) => ({ ...prev, markdown: e.target.value })),
                  onBlur: () => patchSession({ markdown }),
                  rows: 22,
                  placeholder: '这里写 Markdown。支持 ## 小标题、- 列表、> 引用、| 表格 |、``` 代码 ```、![图注](文件名.png)、:::warn 提示 :::',
                }),
                h('div', { className: 'row', style: { marginTop: '10px' } },
                  h('button', { className: 'act', onClick: doPreview, disabled: busy === 'preview' || !md }, busy === 'preview' ? '渲染中…' : '预览'),
                  h('button', { className: 'act primary', onClick: doRender, disabled: busy === 'render' || !md }, busy === 'render' ? '写出中…' : '写成 ' + (config?.html || 'article.html')),
                  rendered ? h('span', { className: 'hint' }, `${rendered.cjk} 汉字 · ${rendered.images} 图 · ${rendered.bytes} 字节`) : null,
                ),
              ),
              h('div', null,
                h('span', { className: 'lbl' }, '预览'),
                preview
                  ? h('iframe', { className: 'frame', srcDoc: preview, sandbox: '', title: '排版预览' })
                  : h('div', { className: 'empty' }, '点预览看效果。'),
              ),
            ),
          );
        }

        if (nav === 'images') {
          const imgs = env?.workspace?.images || 0;
          const names = [];
          return h('div', null,
            h('h2', null, '配图'),
            h('p', { className: 'desc' }, `images 目录现有 ${imgs} 张图。生图走本机 Magpie 服务，出图直接落盘。`),
            h('div', { className: 'card' },
              h('span', { className: 'lbl' }, '画面描述'),
              h('textarea', {
                value: promptText,
                onChange: (e) => setPromptText(e.target.value),
                rows: 4,
                placeholder: '写清主体、场景、构图、留白。比如：深色背景的软件工作台截图特写，左侧竖排菜单，右侧卡片式面板，冷灰绿色调',
              }),
              h('div', { className: 'row', style: { marginTop: '10px' } },
                h('div', { style: { width: '140px' } },
                  h('span', { className: 'lbl' }, '尺寸'),
                  h('select', { value: imgSize, onChange: (e) => setImgSize(e.target.value) },
                    h('option', { value: '1792x1024' }, '1792×1024 横版'),
                    h('option', { value: '1024x1024' }, '1024×1024 方图'),
                    h('option', { value: '1024x1536' }, '1024×1536 竖版'))),
                h('div', { style: { width: '180px' } },
                  h('span', { className: 'lbl' }, '文件名'),
                  h('input', { value: imgName, onChange: (e) => setImgName(e.target.value), placeholder: '留空自动命名' })),
                h('button', { className: 'act primary', onClick: doImage, disabled: busy === 'image' },
                  busy === 'image' ? '生成中…（可能要等一两分钟）' : '生成图片'),
              ),
            ),
            h('div', { className: 'card' },
              h('h3', null, '目录里的图'),
              h('div', { className: 'thumbs' },
                ['ui-workbench-home.png', 'ui-format.png', 'ui-plus.png', 'ui-topic-inspiration.png'].map((name) =>
                  h('div', { key: name, className: 'thumb' },
                    h('img', { src: API + 'asset?name=' + encodeURIComponent(name), alt: name, loading: 'lazy' }),
                    h('span', null, name))),
              ),
              h('p', { className: 'hint', style: { marginTop: '8px' } }, '这里只列常见几张；完整列表在总览的图片计数里。'),
            ),
          );
        }

        if (nav === 'validate') {
          return h('div', null,
            h('h2', null, '质检'),
            h('p', { className: 'desc' }, '九项检查，硬失败会给出具体位置。改完再跑一次。'),
            h('div', { className: 'row', style: { marginBottom: '14px' } },
              h('button', { className: 'act primary', onClick: doValidate, disabled: busy === 'validate' },
                busy === 'validate' ? '质检中…' : '运行质检'),
              h('span', { className: 'hint' }, '当前文件：' + (config?.html || 'article.html')),
            ),
            report
              ? h('div', null,
                  h('div', { className: 'row', style: { marginBottom: '12px', gap: '20px' } },
                    h('span', { className: 'hint' }, '通过 ', h('b', { style: { color: '#12805a', fontSize: '16px' } }, report.passed)),
                    h('span', { className: 'hint' }, '提示 ', h('b', { style: { color: '#946706', fontSize: '16px' } }, report.warningCount)),
                    h('span', { className: 'hint' }, '不通过 ', h('b', { style: { color: '#b62f2f', fontSize: '16px' } }, report.failCount)),
                  ),
                  h('table', null,
                    h('thead', null, h('tr', null, h('th', null, '项目'), h('th', null, '结论'), h('th', null, '说明'))),
                    h('tbody', null, report.checks.map((row) =>
                      h('tr', { key: row.key },
                        h('td', null, row.label),
                        h('td', null, h('span', { className: 'badge ' + (row.status === 'pass' ? 'pass' : row.status === 'warn' ? 'warn' : 'fail') },
                          row.status === 'pass' ? '通过' : row.status === 'warn' ? '提示' : '不通过')),
                        h('td', { className: 'hint' }, row.detail || '—'),
                      ))),
                  ))
              : h('div', { className: 'empty' }, '还没跑过质检。'),
          );
        }

        if (nav === 'push') {
          return h('div', null,
            h('h2', null, '推送'),
            h('p', { className: 'desc' }, '新建一篇草稿。已有草稿不会被覆盖，同名旧稿要去公众号后台手动删。'),
            h('div', { className: 'card' },
              h('p', null, h('b', null, '标题 '), config?.title || session.title || '（未填）'),
              h('p', null, h('b', null, '摘要 '), config?.digest || session.digest || '（未填）'),
              h('p', null, h('b', null, '文件 '), config?.html || 'article.html'),
            ),
            h('div', { className: 'row', style: { marginBottom: '12px' } },
              h('button', { className: 'act primary', onClick: doPush, disabled: busy === 'push' },
                busy === 'push' ? '推送中…' : '推送到草稿箱'),
              h('label', { className: 'row', style: { gap: '6px', fontSize: '12.5px' } },
                h('input', { type: 'checkbox', checked: noSafeCrop, onChange: (e) => setNoSafeCrop(e.target.checked), style: { width: 'auto' } }),
                '封面不裁切'),
            ),
          );
        }

        if (nav === 'drafts') {
          return h('div', null,
            h('h2', null, '草稿箱'),
            h('p', { className: 'desc' }, '从公众号接口实时读，最近 20 篇。'),
            h('div', { className: 'row', style: { marginBottom: '12px' } },
              h('button', { className: 'act', onClick: () => { setDrafts(null); loadDrafts(); } }, '刷新'),
              drafts?.total != null ? h('span', { className: 'hint' }, `共 ${drafts.total} 篇`) : null,
            ),
            drafts?.error
              ? h('div', { className: 'alert' }, drafts.error)
              : drafts?.items?.length
                ? h('div', { className: 'list' }, drafts.items.map((row) =>
                    h('div', { key: row.mediaId, className: 'it' },
                      h('span', null, row.title),
                      h('span', { className: 'hint' }, row.updated ? row.updated.slice(0, 16).replace('T', ' ') : ''))))
                : h('div', { className: 'empty' }, '草稿箱是空的，或者还没读取。'),
          );
        }

        return h('div', null,
          h('h2', null, '设置'),
          h('p', { className: 'desc' }, '路径和凭证。存到 ~/.dsh/gzh-pipeline/config.json。'),
          !config ? h('div', { className: 'empty' }, '读取中…') : h('div', null,
            h('div', { className: 'two' },
              h('div', null,
                h('span', { className: 'lbl' }, '工作目录'), h('input', { value: config.workDir || '', onChange: setCfg('workDir') }),
                h('span', { className: 'lbl', style: { marginTop: '10px' } }, '文章 HTML'), h('input', { value: config.html || '', onChange: setCfg('html') }),
                h('span', { className: 'lbl', style: { marginTop: '10px' } }, '图片目录'), h('input', { value: config.imagesDir || '', onChange: setCfg('imagesDir') }),
                h('span', { className: 'lbl', style: { marginTop: '10px' } }, '封面图'), h('input', { value: config.cover || '', onChange: setCfg('cover') }),
              ),
              h('div', null,
                h('span', { className: 'lbl' }, '标题'), h('input', { value: config.title || '', onChange: setCfg('title') }),
                h('span', { className: 'lbl', style: { marginTop: '10px' } }, '摘要'), h('input', { value: config.digest || '', onChange: setCfg('digest') }),
                h('span', { className: 'lbl', style: { marginTop: '10px' } }, '作者'), h('input', { value: config.author || '', onChange: setCfg('author'), placeholder: '留空用脚本默认' }),
                h('span', { className: 'lbl', style: { marginTop: '10px' } }, '质检档位'),
                h('select', { value: config.profile, onChange: setCfg('profile') },
                  h('option', { value: 'tool_review' }, '工具实测 850~1450 字'),
                  h('option', { value: 'brief' }, 'AI 快讯 400~850 字'),
                  h('option', { value: 'standard' }, '精简流 950~1300 字'),
                  h('option', { value: 'deep' }, '深度 1000~2200 字')),
              ),
            ),
            h('div', { className: 'two', style: { marginTop: '14px' } },
              h('div', null,
                h('span', { className: 'lbl' }, 'Skill 目录'), h('input', { value: config.skillDir || '', onChange: setCfg('skillDir') }),
                h('span', { className: 'lbl', style: { marginTop: '10px' } }, 'Python'), h('input', { value: config.python || '', onChange: setCfg('python') }),
              ),
              h('div', null,
                h('span', { className: 'lbl' }, '生图服务'), h('input', { value: config.magpieUrl || '', onChange: setCfg('magpieUrl') }),
                h('span', { className: 'lbl', style: { marginTop: '10px' } }, '生图模型'), h('input', { value: config.magpieModel || '', onChange: setCfg('magpieModel') }),
              ),
            ),
            h('div', { className: 'row', style: { marginTop: '16px' } },
              h('button', { className: 'act primary', onClick: saveConfig, disabled: busy === 'save' }, busy === 'save' ? '保存中…' : '保存配置'),
              h('button', { className: 'act', onClick: loadStatus }, '重新体检'),
            ),
          ),
        );
      }

      return h('div', { className: 'gp' },
        h('style', null, css),
        h('div', { className: 'gp-top' },
          h('h1', null, LABEL),
          h('div', { className: 'gp-lamps' },
            h('span', { className: 'gp-lamp' }, h(Dot, { tone: env?.skill?.ok ? 'ok' : 'bad' }), 'Skill'),
            h('span', { className: 'gp-lamp' }, h(Dot, { tone: env?.python?.ok ? 'ok' : 'bad' }), 'Python'),
            h('span', { className: 'gp-lamp' }, h(Dot, { tone: env?.wechat?.configured ? 'ok' : 'bad' }), '微信'),
            h('span', { className: 'gp-lamp' }, h(Dot, { tone: env?.model?.ok ? 'ok' : 'bad' }), '模型'),
          ),
        ),
        h('div', { className: 'gp-main' },
          h('div', { className: 'gp-nav' },
            NAV.map((item) =>
              h('button', {
                key: item.id,
                className: nav === item.id ? 'on' : '',
                onClick: () => { setNav(item.id); setError(''); setNote(''); },
              }, item.label, h('span', { className: 'hint' }, item.hint))),
          ),
          h('div', { className: 'gp-pane' },
            error ? h('div', { className: 'alert' }, error) : null,
            note ? h('div', { className: 'alert ok' }, note) : null,
            renderModule(),
            log ? h('div', { style: { marginTop: '18px' } },
              h('span', { className: 'lbl' }, '脚本输出'), h('pre', null, log)) : null,
          ),
        ),
      );
    }

    function apply(ctx) {
      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL }, Panel));
      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register({ name: 'sidebar.panellist', id: PANEL, order: 72, label: () => LABEL }, ({ size = 20 }) =>
          h('svg', {
            width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
            stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
            'aria-hidden': true,
          },
            h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 2.5 }),
            h('path', { d: 'M3 9h18M9 9v11' }),
          ),
        ),
      );
    }

    return { name: PANEL, inject: ['slots'], apply };
  },
});
