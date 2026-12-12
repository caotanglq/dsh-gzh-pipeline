# -*- coding: utf-8 -*-
"""
通用 Markdown → 微信公众号 HTML 渲染器（插件自带）。

从 gzh-article-pipeline 的 references/olive_journal_template.py 借组件，
不复制它的内容，只调用。输入一份 JSON spec，输出 JSON 结果。

spec:
  markdown      必填，正文 Markdown
  out           写出路径；省略或 preview=true 时只返回 html
  preview       true 表示不落盘
  skin          native | editorial，默认 native
  theme         {font_size, line_height, letter_spacing, text_align,
                 text_color, accent_color, heading_size, heading_color}
  images_base   图片相对路径基准目录
  title         仅用于结果里的字数统计
  summary       30 秒结论卡的项目数组，有就插在最前
  portal        {url, title, url_label, tip, footer_note}，有就插在结尾
  outro_author  作者名，有就插关注卡

stdout 只输出一份 JSON，模板自身的打印一律转到 stderr。
"""
from __future__ import annotations

import json
import os
import re
import sys

SKILL_REFS = os.environ.get(
    "GZH_SKILL_REFS",
    os.path.join(os.path.expanduser("~"), ".dsh", "skills", "gzh-article-pipeline", "references"),
)
sys.path.insert(0, SKILL_REFS)

_tpl_out = sys.stdout
sys.stdout = sys.stderr

try:
    from olive_journal_template import (  # noqa: E402
        author_ramble_card,
        clean_wechat_html,
        code_block,
        comparison_table,
        convert_links_to_footnotes,
        divider,
        fix_cjk_bold_punctuation,
        fix_cjk_spacing_text,
        inject_wechat_darkmode,
        official_portal_card,
        outro_follow_card,
        p_editorial,
        p_native,
        quote_card,
        screenshot_card,
        section_title_editorial,
        section_title_native,
        strong_native,
        summary_30s_card,
        load_theme,
        warn_native,
    )
except Exception as exc:  # 模板缺失时给出可读错误，而不是裸 traceback
    _tpl_out.write(json.dumps({"ok": False, "error": "无法导入排版模板：%s" % exc}, ensure_ascii=False))
    raise SystemExit(0)

sys.stdout = _tpl_out

THEME_KEYS = (
    "font_size",
    "line_height",
    "letter_spacing",
    "text_align",
    "text_color",
    "accent_color",
    "heading_size",
    "heading_color",
    "text_light",
    "quote_bg",
    "quote_border",
)


def build_theme(raw):
    """只接受模板认识的键，值统一转字符串，避免把非法结构塞进 inline style。"""
    theme = {}
    if not isinstance(raw, dict):
        return theme
    for key in THEME_KEYS:
        value = raw.get(key)
        if value is None or value == "":
            continue
        text = str(value).strip()
        # 挡住能跳出 style 属性的字符
        if not text or any(ch in text for ch in ';"\'<>'):
            continue
        theme[key] = text
    return theme


def inline(text):
    """把行内 Markdown 换成本模板的组件。先做转义，再处理强调。"""
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    text = re.sub(r"\*\*(.+?)\*\*", lambda m: strong_native(m.group(1)), text)
    text = re.sub(r"`([^`]+)`", r'<code style="font-size:13px;background:#f4f2ec;padding:1px 5px;border-radius:4px;">\1</code>', text)
    text = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r'<a href="\2" style="color:#0f6b52;">\1</a>', text)
    return text


IMAGE_ONLY = re.compile(r"^!\[([^\]]*)\]\(([^)]+)\)\s*$")
TABLE_ROW = re.compile(r"^\s*\|.*\|\s*$")


def parse_blocks(markdown):
    """把 Markdown 切成块，块之间不做空行合并，保持作者原意。"""
    lines = markdown.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    blocks = []
    i = 0
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        if not stripped:
            i += 1
            continue

        # 围栏代码块
        if stripped.startswith("```"):
            lang = stripped[3:].strip()
            body = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith("```"):
                body.append(lines[i])
                i += 1
            i += 1
            blocks.append({"type": "code", "lang": lang, "lines": body})
            continue

        # ::: 指令块
        if stripped.startswith(":::") and not stripped.startswith(":::{") and stripped[3:].strip() and not stripped[3:].strip().startswith("{"):
            kind = stripped[3:].strip()
            body = []
            i += 1
            while i < len(lines) and lines[i].strip() != ":::":
                body.append(lines[i])
                i += 1
            i += 1
            blocks.append({"type": kind, "lines": [b for b in body if b.strip()]})
            continue

        if stripped == "---":
            blocks.append({"type": "divider"})
            i += 1
            continue

        if stripped.startswith("#"):
            level = len(stripped) - len(stripped.lstrip("#"))
            blocks.append({"type": "heading", "level": level, "text": stripped[level:].strip()})
            i += 1
            continue

        img = IMAGE_ONLY.match(stripped)
        if img:
            blocks.append({"type": "image", "alt": img.group(1).strip(), "src": img.group(2).strip()})
            i += 1
            continue

        if stripped.startswith(">"):
            body = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                body.append(lines[i].strip().lstrip(">").strip())
                i += 1
            blocks.append({"type": "quote", "text": " ".join(x for x in body if x)})
            continue

        if TABLE_ROW.match(line):
            rows = []
            while i < len(lines) and TABLE_ROW.match(lines[i]):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r":?-{2,}:?", c) for c in cells if c):
                    rows.append(cells)
                i += 1
            if rows:
                blocks.append({"type": "table", "rows": rows})
            continue

        if re.match(r"^[-*+]\s+", stripped) or re.match(r"^\d+[.)]\s+", stripped):
            items = []
            ordered = bool(re.match(r"^\d+[.)]\s+", stripped))
            while i < len(lines):
                probe = lines[i].strip()
                if not probe:
                    break
                match = re.match(r"^(?:[-*+]|\d+[.)])\s+(.*)$", probe)
                if not match:
                    break
                items.append(match.group(1).strip())
                i += 1
            blocks.append({"type": "list", "items": items, "ordered": ordered})
            continue

        # 普通段落：连续非空行合成一段
        para = []
        while i < len(lines):
            probe = lines[i].strip()
            if not probe:
                break
            if (
                probe.startswith("#")
                or probe.startswith("```")
                or probe.startswith(">")
                or probe == "---"
                or IMAGE_ONLY.match(probe)
                or TABLE_ROW.match(lines[i])
                or re.match(r"^(?:[-*+]|\d+[.)])\s+", probe)
                or probe.startswith(":::")
            ):
                break
            para.append(probe)
            i += 1
        if para:
            blocks.append({"type": "para", "text": " ".join(para)})

    return blocks


def render(spec):
    skin = "editorial" if str(spec.get("skin") or "").lower() == "editorial" else "native"
    theme = build_theme(spec.get("theme"))
    load_theme(theme or None)

    images_base = spec.get("images_base") or None
    markdown = str(spec.get("markdown") or "")
    blocks = parse_blocks(markdown)

    title_fn = section_title_editorial if skin == "editorial" else section_title_native
    para_fn = p_editorial if skin == "editorial" else p_native

    parts = []
    counts = {"heading": 0, "para": 0, "image": 0, "list": 0, "quote": 0, "table": 0, "code": 0, "divider": 0}

    summary = spec.get("summary")
    if isinstance(summary, list) and summary:
        parts.append(summary_30s_card([str(x) for x in summary if str(x).strip()]))

    for block in blocks:
        kind = block["type"]

        if kind == "heading":
            counts["heading"] += 1
            parts.append(title_fn(inline(block["text"])))
            continue

        if kind == "para":
            counts["para"] += 1
            parts.append(para_fn(inline(block["text"])))
            continue

        if kind == "image":
            counts["image"] += 1
            parts.append(screenshot_card(block["src"], images_base=images_base, caption=block["alt"] or None))
            continue

        if kind == "list":
            counts["list"] += 1
            for index, item in enumerate(block["items"], 1):
                marker = f"{index}. " if block["ordered"] else "· "
                parts.append(para_fn(marker + inline(item)))
            continue

        if kind == "quote":
            counts["quote"] += 1
            parts.append(quote_card(inline(block["text"]), ""))
            continue

        if kind == "table":
            counts["table"] += 1
            rows = block["rows"]
            if len(rows) >= 2:
                parts.append(comparison_table(rows[0], rows[1:]))
            else:
                for row in rows:
                    parts.append(para_fn(inline(" | ".join(row))))
            continue

        if kind == "code":
            counts["code"] += 1
            parts.append(code_block(block["lang"] or "bash", block["lines"]))
            continue

        if kind == "divider":
            counts["divider"] += 1
            parts.append(divider())
            continue

        if kind == "summary":
            parts.append(summary_30s_card([inline(x.lstrip("-* ").strip()) for x in block["lines"]]))
            continue

        if kind == "note":
            parts.append(author_ramble_card("<br/>".join(inline(x) for x in block["lines"])))
            continue

        if kind == "warn":
            parts.append(warn_native(inline(" ".join(block["lines"]))))
            continue

    portal = spec.get("portal")
    if isinstance(portal, dict) and portal.get("url"):
        parts.append(
            official_portal_card(
                url=str(portal["url"]),
                title=str(portal.get("title") or "入口"),
                url_label=str(portal.get("url_label") or "直接打开："),
                tip=str(portal.get("tip") or ""),
                footer_note=str(portal.get("footer_note") or ""),
            )
        )

    author = spec.get("outro_author")
    if author:
        parts.append(outro_follow_card(author=str(author)))

    html = "\n".join(parts)
    html = clean_wechat_html(html, cjk_spacing=True, bold_punct=True, darkmode=True, footnotes=True)
    html = fix_cjk_spacing_text(html)
    html = fix_cjk_bold_punctuation(html)
    html = convert_links_to_footnotes(html)
    html = inject_wechat_darkmode(html)

    load_theme(None)
    return html, blocks, counts


def main():
    raw = ""
    if len(sys.argv) > 1 and sys.argv[1] != "-":
        with open(sys.argv[1], "r", encoding="utf-8") as handle:
            raw = handle.read()
    else:
        raw = sys.stdin.buffer.read().decode("utf-8")

    try:
        spec = json.loads(raw)
        if not isinstance(spec, dict):
            raise ValueError("spec 必须是对象")
    except Exception as exc:
        sys.stdout.write(json.dumps({"ok": False, "error": "spec 解析失败：%s" % exc}, ensure_ascii=False))
        return

    try:
        html, blocks, counts = render(spec)
    except Exception as exc:
        sys.stdout.write(json.dumps({"ok": False, "error": "渲染失败：%s" % exc}, ensure_ascii=False))
        return

    plain = re.sub(r"<[^>]+>", " ", html)
    cjk = len(re.findall(r"[\u4e00-\u9fff]", plain))
    images = len(re.findall(r"<img\b", html, re.I))

    result = {
        "ok": True,
        "bytes": len(html.encode("utf-8")),
        "cjk": cjk,
        "images": images,
        "blocks": counts,
        "block_count": len(blocks),
    }

    if spec.get("preview") or not spec.get("out"):
        result["html"] = html
    else:
        out_path = os.path.abspath(str(spec["out"]))
        os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)
        with open(out_path, "w", encoding="utf-8") as handle:
            handle.write(html)
        result["out"] = out_path

    sys.stdout.write(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
