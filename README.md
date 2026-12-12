# dsh-gzh-pipeline

把 [gzh-article-pipeline](https://github.com/lukaizj/gzh-article-pipeline) 这套公众号写作流水线，包成 DSH 里的一个图形面板。

![面板](icon.svg)

## 它解决什么

命令行里跑 `validate_article.py` / `upload_to_wechat.py` 要记参数、要处理 GBK 乱码、要自己从刷屏日志里翻 Media ID。这个插件把这三件事做成一个界面：

- 环境一次体检，红在哪一目了然
- 质检结果渲染成 9 行表格，PASS / 提示 / 不通过分色
- 推送按钮，成功后直接把 Draft Media ID 打在界面上

## 安装

本地目录安装：

```
DSH → Plugins → Add plugin → 选这个目录
```

装完在左侧栏出现「公众号流水线」，点进去即可。

## 配置

首次打开先在「文章配置」里填工作目录和 HTML 文件名，点保存。配置落在 `~/.dsh/gzh-pipeline/config.json`。

需要覆盖的字段：

| 字段 | 说明 |
|---|---|
| `skillDir` | skill 所在目录，默认 `~/.dsh/skills/gzh-article-pipeline` |
| `python` | Python 可执行名，默认 `python` |
| `workDir` | 构建产物目录，HTML 与图片的相对路径以它为基准 |
| `html` | 文章 HTML 文件名 |
| `imagesDir` | 正文插图目录 |
| `cover` | 封面图 |
| `profile` | 质检档位：`tool_review` / `brief` / `standard` / `deep` |

## 接口

Host 注册了 6 条路由，全部挂在 `/api/gzh-pipeline.` 下：

| 路由 | 方法 | 作用 |
|---|---|---|
| `status` | GET | 环境体检 |
| `config` | GET / POST | 读写配置 |
| `validate` | POST | 跑质检，返回结构化报告 |
| `push` | POST | 推送草稿箱，返回 Media ID |
| `inspect` | POST | 读文章头，返回字数、图片数、预览 |

## 边界

- 只调本机脚本，不联网、不调用任何模型服务。
- 推送新建草稿；微信接口不支持直接修改这类图文，重复推送会产生同名草稿。
- 不负责选题与写作，那部分仍然交给 Agent。

## License

MIT
