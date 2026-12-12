# 公众号流水线 · 面板说明

这不是一个配置表单，是一条能跑完的链路。

## 为什么要做成工作台

`gzh-article-pipeline` 是命令行 skill：要记参数、要处理 GBK 乱码、要从刷屏日志里翻 Media ID。原先把质检和推送各做一个按钮，等于把命令行搬上屏幕，做的事没变。

工作台版的区别是**中间产物在模块之间流动**：选题 → 大纲 → 正文 → HTML → 质检 → 草稿。每一步的产出存在 `~/.dsh/gzh-pipeline/session.json`，切换模块不丢，可以来回改。

## 后端边界

| 谁干活 | 干什么 |
|---|---|
| 宿主模型（`ctx.get('llm')`） | 选题、大纲、写作。没有选定默认模型时返回 409 并说明去哪配 |
| skill 的 Python 脚本 | 质检、推送 |
| 插件自带 `scripts/render.py` | 把 Markdown 换成微信 HTML，调 skill 的排版模板 |
| Magpie 服务 | 生图，出图直接写进 images |
| 微信开放接口 | 读草稿箱列表 |

插件自己不写排版逻辑，只调用 `references/olive_journal_template.py`。模板升级，面板跟着变。

## 排版是怎么做的

`render.py` 把 Markdown 切成块，每块映射到一个模板组件：

- `## 标题` → `section_title_native`
- 段落 → `p_native`
- `- 列表` → 逐条 `p_native`
- `> 引用` → `quote_card`
- `| 表格 |` → `comparison_table`
- 围栏代码 → `code_block`
- `![图注](x.png)` → `screenshot_card`
- `---` → `divider`
- `:::summary / :::` → `summary_30s_card`

收尾走 `clean_wechat_html` → `fix_cjk_spacing_text` → `fix_cjk_bold_punctuation` → `convert_links_to_footnotes` → `inject_wechat_darkmode`，和官方构建脚本同一条流水。

主题通过 `load_theme({...})` 注入，只接受模板认识的键：`font_size` `line_height` `letter_spacing` `text_align` `text_color` `accent_color` `heading_size` `heading_color` `text_light` `quote_bg` `quote_border`。值里出现 `;` `"` `'` `<` `>` 会被丢掉，防止跳出 style 属性。

## 已知边界

- **推送新建草稿，不覆盖。** 微信 `draft/update` 对图文消息返回 `53403`（不支持修改文章类型），只能新建。重复推送会在草稿箱留同名多条。
- **预览图片**走 `/api/gzh-pipeline.asset?name=xxx`，只认 `images` 目录下的文件名，路径分隔符和 `..` 会被剔除，返回 400。
- **AI 模块不可离线。** 宿主没模型时选题、大纲、写作都返回 409，质检和排版不受影响。
- **不抓网页。** skill 里抓取类的能力没有搬进面板，素材要自己放进工作目录。
- 写作用的是固定提示词，风格约束（段落短、去 AI 味、禁词表）与 `validate_article.py` 的判定标准对齐，但模型不保证遵守，出稿仍建议跑一次质检。
