/**
 * 脱离 DSH 的 Host 冒烟测试：用假 ctx 接管 connection.fetch.register，
 * 拿到真实 handler 后直接发 Request。
 *
 *   node tools/test-host.mjs
 *
 * 不测推送（会真的往草稿箱塞文章），也不测 AI 模块的成功分支
 * （假 ctx 没有 llm 服务，只验证它给出正确的 409）。
 */
import { apply } from '../host.js';

const routes = new Map();

const ctx = {
  effect(fn) {
    const dispose = fn();
    return () => (typeof dispose === 'function' ? dispose() : undefined);
  },
  connection: {
    fetch: {
      register(options) {
        routes.set(options.path, options);
        return () => routes.delete(options.path);
      },
    },
  },
};

apply(ctx);
console.log('routes:', [...routes.keys()].map((p) => p.replace('/api/gzh-pipeline.', '')).join(', '));

async function hit(suffix, { method = 'GET', body } = {}) {
  const name = suffix.split('?')[0];
  const path = '/api/gzh-pipeline.' + name;
  const options = routes.get(path);
  if (!options) throw new Error('no route ' + path);
  const init = { method };
  if (body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  const response = await options.fetch(new Request('http://localhost/api/gzh-pipeline.' + suffix, init));
  const type = response.headers.get('content-type') || '';
  const data = type.includes('json') ? await response.json() : { bytes: (await response.arrayBuffer()).byteLength, type };
  return { status: response.status, data };
}

function show(title, result) {
  console.log(`\n=== ${title} => ${result.status} ===`);
  const text = JSON.stringify(result.data);
  console.log(text.length > 1200 ? text.slice(0, 1200) + ' …' : text);
}

show('status', await hit('status'));

show('config POST', await hit('config', {
  method: 'POST',
  body: {
    workDir: 'E:\\deepseek\\gzh-caotang',
    html: 'article.html',
    imagesDir: 'images',
    cover: 'cover.png',
    title: '做自媒体这一个工具就够了！30个功能，不注册不收费',
    profile: 'tool_review',
    author: '沐涵创作日记',
  },
}));

show('projects', await hit('projects'));

show('session GET', await hit('session'));

show('render preview', await hit('render', {
  method: 'POST',
  body: {
    preview: true,
    skin: 'native',
    series: true,
    summary: ['段落短，读着快', '图片走真机截图'],
    theme: { font_size: '15px', line_height: '1.7' },
    markdown: '## 小标题\n\n一段正文。**加粗**也算。\n\n- 列表一\n- 列表二\n\n![工作台](ui-workbench-home.png)\n\n> 引用。\n\n| 项 | 值 |\n| --- | --- |\n| 字号 | 15 |',
  },
}));

show('render 写盘', await hit('render', {
  method: 'POST',
  body: {
    out: 'render-smoke.html',
    markdown: '## 写盘测试\n\n确认文件真的落到了工作目录。',
  },
}));

show('asset 取图', await hit('asset?name=ui-workbench-home.png'));

show('asset 越权样例', await hit('asset?name=..%2F..%2Fconfig.json'));

show('validate', await hit('validate', {
  method: 'POST',
  body: { html: 'article.html', title: '做自媒体这一个工具就够了！30个功能，不注册不收费', profile: 'tool_review' },
}));

show('validate 缺文件', await hit('validate', { method: 'POST', body: { html: 'nope.html' } }));

show('topics 无模型', await hit('topics', { method: 'POST', body: { direction: '测试', count: 3 } }));

show('outline 无模型', await hit('outline', { method: 'POST', body: { topic: '测试' } }));
