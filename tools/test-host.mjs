/**
 * 脱离 DSH 的 Host 冒烟测试：用假 ctx 接管 connection.fetch.register，
 * 拿到真实 handler 后直接发 Request。只测只读与质检，不碰推送。
 *
 *   node tools/test-host.mjs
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
console.log('routes:', [...routes.keys()].join(', '));

async function hit(path, { method = 'GET', body } = {}) {
  const options = routes.get(path);
  if (!options) throw new Error('no route ' + path);
  const init = { method };
  if (body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  const response = await options.fetch(new Request('http://localhost' + path, init));
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

const status = await hit('/api/gzh-pipeline.status');
console.log('\n=== status', status.status, '===');
console.log(JSON.stringify(status.data, null, 2));

const saved = await hit('/api/gzh-pipeline.config', {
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
});
console.log('\n=== config POST', saved.status, '===');
console.log(JSON.stringify(saved.data, null, 2));

const inspect = await hit('/api/gzh-pipeline.inspect', { method: 'POST', body: { html: 'article.html' } });
console.log('\n=== inspect', inspect.status, '===');
console.log(JSON.stringify(inspect.data, null, 2));

const report = await hit('/api/gzh-pipeline.validate', {
  method: 'POST',
  body: { html: 'article.html', title: '做自媒体这一个工具就够了！30个功能，不注册不收费', profile: 'tool_review' },
});
console.log('\n=== validate', report.status, '===');
console.log('ok:', report.data.ok, 'code:', report.data.code, 'timedOut:', report.data.timedOut);
console.log('summary:', report.data.report?.passed, '/', report.data.report?.warningCount, '/', report.data.report?.failCount);
for (const row of report.data.report?.checks || []) {
  console.log(`  [${row.status.padEnd(4)}] ${row.label.padEnd(8)} ${row.detail}`);
}

const bad = await hit('/api/gzh-pipeline.validate', { method: 'POST', body: { html: 'nope.html' } });
console.log('\n=== validate 缺失文件 => 期望 409 ===');
console.log(bad.status, JSON.stringify(bad.data));
