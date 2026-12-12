# dsh-gzh-pipeline

把 [gzh-article-pipeline](https://github.com/lukaizj/gzh-article-pipeline) 这套公众号流水线，做成 DSH 里的一个**工作台**。

skill 是后端，插件是前端。左侧十个模块，从选题一路走到草稿箱。

![icon](icon.svg)

## 工作台有什么

| 模块 | 干什么 | 后端 |
|---|---|---|
| 总览 | 环境七项灯、项目列表、草稿箱篇数 | Host |
| 选题 | 按工具实测准则出 3~10 个选题，带分数与风险 | 宿主模型 |
| 大纲 | 小节结构 + 要点 + 配图位规划 | 宿主模型 |
| 写作 | 按大纲出正文，可编辑，实时字数 | 宿主模型 |
| 排版 | Markdown → 微信 HTML，右侧实时预览 | `scripts/render.py` |
| 配图 | 生图并直接落盘到 images | Magpie 服务 |
| 质检 | 九项检查，硬失败给出具体位置 | `validate_article.py` |
| 推送 | 新建草稿，回显 Draft Media ID | `upload_to_wechat.py` |
| 草稿箱 | 最近 20 篇草稿 | 微信 draft/batchget |
| 设置 | 路径、凭证、档位 | 本地配置 |

链路是连着的：选题选中后能直接生成大纲，大纲能直接写正文，正文能直接预览和写盘，写盘后能直接质检和推送。中间产物存在 `~/.dsh/gzh-pipeline/session.json`，切模块不丢。

## 安装

```
DSH → Plugins → Add plugin → 选这个目录
```

装完左侧栏出现「公众号流水线」。

## 前置条件

1. 已装 skill：`~/.dsh/skills/gzh-article-pipeline`（或在设置里改 `skillDir`）
2. 本机能跑 `python`
3. `<skillDir>/references/config.json` 有 `appid` / `appsecret`，否则质检能跑、推送不能
4. DSH 里选好默认模型，否则选题/大纲/写作会返回 409

## 排版模块支持的 Markdown

```
## 小标题
普通段落，连续行会合成一段。
- 列表项
1. 有序项
> 引用
| 表头 | 表头 |
| --- | --- |
``` 代码块 ```
![图注](图片文件名.png)
---            分隔线
:::warn 提示 :::
:::note 碎碎念 :::
:::summary 结论 :::
```

**加粗**、`行内代码`、[链接](https://example.com) 都支持。

三个可调项：`font_size` / `line_height` / `letter_spacing` / `text_align`，对应模板的 `_t()` 主题键。

## 接口

全部在 `/api/gzh-pipeline.` 下，Host 用 `ctx.connection.fetch.register` 注册：

`status` `config` `session` `projects` `read` `render` `asset` `validate` `push` `drafts` `topics` `outline` `write` `image`

## 验证

```
node tools/test-host.mjs
```

用假 ctx 接管 `connection.fetch.register`，直接打真实 handler。覆盖状态、项目、渲染预览、写盘、图片、越权拦截、质检、缺文件 409、无模型 409。**不覆盖**推送（会真的往草稿箱塞文章）和 AI 成功分支（假 ctx 没有 llm 服务）。

## 边界

- 推送是**新建**草稿。微信 `draft/update` 对这类图文返回 `53403`，重复推送会在草稿箱留同名多条，需到公众号后台手动删。
- 预览里的图片走 `/api/gzh-pipeline.asset`，只认 `images` 目录下的文件名，路径分隔符会被剔除。
- 不负责抓网页。素材要你自己准备好放到工作目录。
- 选题/大纲/写作的质量取决于宿主模型和提示词，出稿后建议自己过一遍再推。

## License

MIT
