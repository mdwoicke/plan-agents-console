#!/usr/bin/env python3
"""Render a content JSON file as a styled, professional document.

Usage:
    python scripts/render_document.py content.json output.docx
    python scripts/render_document.py content.json output.xlsx
    python scripts/render_document.py content.json output.html
    python scripts/render_document.py content.json output.csv --table "Stories"

The output format follows the file extension. Word and Excel output need the
python-docx and openpyxl packages, which the Copilot sandbox has preinstalled.
If one is missing, the script writes a styled HTML file beside the requested
path and says so, because a readable file is better than no file.

A "flow" block is drawn as a diagram inside the Word file (needs the pillow
package, also preinstalled) and saved beside it as an editable .svg file.

No network access, no package installs and no other tools are used.
"""
import csv
import datetime
import html
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
STYLE_PATH = os.path.join(HERE, "..", "assets", "style.json")

DEFAULT_STYLE = {
    "accent": "0B5CAB",
    "accent_dark": "083F75",
    "text": "1F2933",
    "muted": "5B6770",
    "band": "F3F6FA",
    "rule": "C9D3DE",
    "question_fill": "FFF4C2",
    "callout_fill": "EEF4FB",
    "font_body": "Calibri",
    "font_heading": "Calibri",
    "organisation": "",
    "footer_note": "Draft produced with AI assistance. A person must review it before use.",
}


def load_style():
    style = dict(DEFAULT_STYLE)
    try:
        with open(STYLE_PATH, encoding="utf-8") as fh:
            style.update(json.load(fh))
    except (OSError, ValueError):
        pass
    for key in ("accent", "accent_dark", "text", "muted", "band", "rule",
                "question_fill", "callout_fill"):
        style[key] = str(style[key]).lstrip("#").upper()
    return style


def load_content(path):
    with open(path, encoding="utf-8-sig") as fh:
        data = json.load(fh)
    if not isinstance(data, dict) or not str(data.get("title", "")).strip():
        raise SystemExit("content.json needs a non-empty \"title\".")
    sections = data.get("sections")
    if not isinstance(sections, list) or not sections:
        raise SystemExit("content.json needs a \"sections\" list with at least one section.")
    for sec in sections:
        sec.setdefault("heading", "")
        sec.setdefault("blocks", [])
    data.setdefault("subtitle", "")
    data.setdefault("meta", {})
    data.setdefault("sources", [])
    if not data["meta"].get("Date"):
        data["meta"]["Date"] = datetime.date.today().strftime("%d %B %Y")
    return data


def open_questions(data):
    found = []
    for sec in data["sections"]:
        for block in sec["blocks"]:
            if block.get("type") == "open_question":
                found.append((sec["heading"], block.get("text", ""), block.get("owner", "")))
    return found


def all_tables(data):
    tables = []
    for sec in data["sections"]:
        for block in sec["blocks"]:
            if block.get("type") == "table":
                tables.append((block.get("title") or sec["heading"] or "Table", block))
    return tables


def cell_text(value):
    if value is None:
        return ""
    if isinstance(value, (list, tuple)):
        return "; ".join(cell_text(v) for v in value)
    return str(value)


# ------------------------------------------------------------------ flow diagrams

FLOW_FILES = []
FLOW_BW, FLOW_BH, FLOW_HGAP, FLOW_VGAP, FLOW_MARGIN = 210, 64, 46, 58, 16


def flow_wrap(text, width=26, lines=3):
    words, out, line = str(text).split(), [], ""
    for word in words:
        if line and len(line) + 1 + len(word) > width:
            out.append(line)
            line = word
        else:
            line = (line + " " + word).strip()
    if line:
        out.append(line)
    if len(out) > lines:
        out = out[:lines]
        out[-1] = out[-1][:width - 1].rstrip() + "…"
    return out or [""]


def flow_layout(block):
    """Place the boxes of a flow block. Returns None when there is nothing to draw."""
    nodes, edges = [], []
    if block.get("nodes"):
        for i, raw in enumerate(block["nodes"]):
            if isinstance(raw, dict):
                nodes.append({"id": str(raw.get("id", i + 1)), "label": cell_text(raw.get("label")),
                              "shape": raw.get("shape", "box")})
            else:
                nodes.append({"id": str(i + 1), "label": cell_text(raw), "shape": "box"})
        for raw in block.get("edges", []):
            if isinstance(raw, dict):
                edges.append((str(raw.get("from")), str(raw.get("to")), cell_text(raw.get("label"))))
            elif len(raw) >= 2:
                edges.append((str(raw[0]), str(raw[1]), cell_text(raw[2]) if len(raw) > 2 else ""))
    else:
        for i, step in enumerate(block.get("steps", [])):
            nodes.append({"id": str(i + 1), "label": cell_text(step), "shape": "box"})
        edges = [(str(i), str(i + 1), "") for i in range(1, len(nodes))]
    if not nodes:
        return None
    index = {n["id"]: i for i, n in enumerate(nodes)}
    edges = [e for e in edges if e[0] in index and e[1] in index and e[0] != e[1]]
    # Rank each box by the longest path of forward steps that reaches it.
    rank = [0] * len(nodes)
    for _ in range(len(nodes)):
        for a, b, _label in edges:
            if index[b] > index[a]:
                rank[index[b]] = max(rank[index[b]], rank[index[a]] + 1)
    rows = {}
    for i, r in enumerate(rank):
        rows.setdefault(r, []).append(i)
    widest = max(len(v) for v in rows.values())
    width = FLOW_MARGIN * 2 + widest * FLOW_BW + (widest - 1) * FLOW_HGAP
    height = FLOW_MARGIN * 2 + len(rows) * FLOW_BH + (len(rows) - 1) * FLOW_VGAP
    for r, members in rows.items():
        row_w = len(members) * FLOW_BW + (len(members) - 1) * FLOW_HGAP
        x0 = (width - row_w) / 2.0
        for k, i in enumerate(members):
            nodes[i]["cx"] = x0 + k * (FLOW_BW + FLOW_HGAP) + FLOW_BW / 2.0
            nodes[i]["cy"] = FLOW_MARGIN + r * (FLOW_BH + FLOW_VGAP) + FLOW_BH / 2.0
            nodes[i]["lines"] = flow_wrap(nodes[i]["label"])

    def edge_point(node, tx, ty):
        dx, dy = tx - node["cx"], ty - node["cy"]
        if dx == 0 and dy == 0:
            return node["cx"], node["cy"]
        hw, hh = FLOW_BW / 2.0, FLOW_BH / 2.0
        if node["shape"] == "decision":
            t = 1.0 / (abs(dx) / hw + abs(dy) / hh)
        else:
            t = min(hw / abs(dx) if dx else 1e9, hh / abs(dy) if dy else 1e9)
        return node["cx"] + dx * t, node["cy"] + dy * t

    lines = []
    for a, b, label in edges:
        na, nb = nodes[index[a]], nodes[index[b]]
        x1, y1 = edge_point(na, nb["cx"], nb["cy"])
        x2, y2 = edge_point(nb, na["cx"], na["cy"])
        lines.append({"x1": x1, "y1": y1, "x2": x2, "y2": y2, "label": label})
    return {"nodes": nodes, "lines": lines, "width": int(width), "height": int(height)}


def flow_arrow(line, size=9.0):
    dx, dy = line["x2"] - line["x1"], line["y2"] - line["y1"]
    length = (dx * dx + dy * dy) ** 0.5 or 1.0
    ux, uy = dx / length, dy / length
    bx, by = line["x2"] - ux * size, line["y2"] - uy * size
    return [(line["x2"], line["y2"]), (bx - uy * size * 0.45, by + ux * size * 0.45),
            (bx + uy * size * 0.45, by - ux * size * 0.45)]


def flow_colours(node, style):
    if node["shape"] == "start":
        return style["accent"], style["accent"], "FFFFFF"
    if node["shape"] == "decision":
        return "FFF8E6", "B7791F", style["text"]
    return style["band"], style["accent"], style["text"]


def flow_svg(layout, style):
    esc = html.escape
    font = esc(style["font_body"])
    out = ['<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d" '
           'font-family="%s, Arial, sans-serif">' % (layout["width"], layout["height"],
                                                    layout["width"], layout["height"], font),
           '<rect width="100%" height="100%" fill="#FFFFFF"/>']
    for line in layout["lines"]:
        out.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#%s" stroke-width="1.6"/>'
                   % (line["x1"], line["y1"], line["x2"], line["y2"], style["muted"]))
        out.append('<polygon points="%s" fill="#%s"/>' % (
            " ".join("%.1f,%.1f" % p for p in flow_arrow(line)), style["muted"]))
    for node in layout["nodes"]:
        fill, edge, ink = flow_colours(node, style)
        x, y = node["cx"] - FLOW_BW / 2.0, node["cy"] - FLOW_BH / 2.0
        if node["shape"] == "decision":
            pts = [(node["cx"], y), (x + FLOW_BW, node["cy"]), (node["cx"], y + FLOW_BH), (x, node["cy"])]
            out.append('<polygon points="%s" fill="#%s" stroke="#%s" stroke-width="1.6"/>' % (
                " ".join("%.1f,%.1f" % p for p in pts), fill, edge))
        else:
            radius = FLOW_BH / 2.0 if node["shape"] == "start" else 8
            out.append('<rect x="%.1f" y="%.1f" width="%d" height="%d" rx="%d" fill="#%s" stroke="#%s" '
                       'stroke-width="1.6"/>' % (x, y, FLOW_BW, FLOW_BH, radius, fill, edge))
        first = node["cy"] - (len(node["lines"]) - 1) * 8 + 4.5
        for k, text in enumerate(node["lines"]):
            out.append('<text x="%.1f" y="%.1f" font-size="13" text-anchor="middle" fill="#%s">%s</text>'
                       % (node["cx"], first + k * 16, ink, esc(text)))
    for line in layout["lines"]:
        if line["label"]:
            mx, my = (line["x1"] + line["x2"]) / 2.0, (line["y1"] + line["y2"]) / 2.0
            w = len(line["label"]) * 6.2 + 10
            out.append('<rect x="%.1f" y="%.1f" width="%.1f" height="16" fill="#FFFFFF"/>' % (mx - w / 2, my - 8, w))
            out.append('<text x="%.1f" y="%.1f" font-size="11" text-anchor="middle" fill="#%s">%s</text>'
                       % (mx, my + 4, style["muted"], esc(line["label"])))
    out.append("</svg>")
    return "\n".join(out)


def flow_png(layout, style, path, scale=3):
    """Draw the same diagram as a picture for Word. Raises ImportError without Pillow."""
    from PIL import Image, ImageDraw, ImageFont

    def font(size):
        for name in ("DejaVuSans.ttf", "calibri.ttf", "arial.ttf", "LiberationSans-Regular.ttf"):
            try:
                return ImageFont.truetype(name, size * scale)
            except (OSError, IOError):
                continue
        try:
            return ImageFont.load_default(size * scale)
        except TypeError:
            return ImageFont.load_default()

    def colour(hex6):
        return tuple(int(hex6[i:i + 2], 16) for i in (0, 2, 4))

    def s(value):
        return int(round(value * scale))

    image = Image.new("RGB", (s(layout["width"]), s(layout["height"])), (255, 255, 255))
    draw = ImageDraw.Draw(image)
    body, small = font(13), font(11)

    def centred(text, cx, cy, fnt, ink):
        try:
            left, top, right, bottom = draw.textbbox((0, 0), text, font=fnt)
            w, h, off = right - left, bottom - top, top
        except AttributeError:
            w, h = draw.textsize(text, font=fnt)
            off = 0
        draw.text((s(cx) - w / 2.0, s(cy) - h / 2.0 - off), text, font=fnt, fill=ink)
        return w, h

    for line in layout["lines"]:
        draw.line([(s(line["x1"]), s(line["y1"])), (s(line["x2"]), s(line["y2"]))],
                  fill=colour(style["muted"]), width=max(1, int(1.6 * scale)))
        draw.polygon([(s(x), s(y)) for x, y in flow_arrow(line)], fill=colour(style["muted"]))
    for node in layout["nodes"]:
        fill, edge, ink = flow_colours(node, style)
        x, y = node["cx"] - FLOW_BW / 2.0, node["cy"] - FLOW_BH / 2.0
        line_w = max(1, int(1.6 * scale))
        if node["shape"] == "decision":
            pts = [(node["cx"], y), (x + FLOW_BW, node["cy"]), (node["cx"], y + FLOW_BH), (x, node["cy"])]
            pts = [(s(px), s(py)) for px, py in pts]
            draw.polygon(pts, fill=colour(fill))
            draw.line(pts + [pts[0]], fill=colour(edge), width=line_w)
        else:
            box = [s(x), s(y), s(x + FLOW_BW), s(y + FLOW_BH)]
            radius = s(FLOW_BH / 2.0 if node["shape"] == "start" else 8)
            try:
                draw.rounded_rectangle(box, radius=radius, fill=colour(fill), outline=colour(edge), width=line_w)
            except AttributeError:
                draw.rectangle(box, fill=colour(fill), outline=colour(edge))
        first = node["cy"] - (len(node["lines"]) - 1) * 8
        for k, text in enumerate(node["lines"]):
            centred(text, node["cx"], first + k * 16, body, colour(ink))
    for line in layout["lines"]:
        if line["label"]:
            mx, my = (line["x1"] + line["x2"]) / 2.0, (line["y1"] + line["y2"]) / 2.0
            w = len(line["label"]) * 6.2 + 10
            draw.rectangle([s(mx - w / 2), s(my - 8), s(mx + w / 2), s(my + 8)], fill=(255, 255, 255))
            centred(line["label"], mx, my, small, colour(style["muted"]))
    image.save(path, "PNG")


def flow_text_lines(block):
    """The flow as plain numbered lines, for when a picture cannot be made."""
    if block.get("nodes"):
        labels = {}
        for i, raw in enumerate(block["nodes"]):
            if isinstance(raw, dict):
                labels[str(raw.get("id", i + 1))] = cell_text(raw.get("label"))
            else:
                labels[str(i + 1)] = cell_text(raw)
        out = []
        for raw in block.get("edges", []):
            a, b = (raw.get("from"), raw.get("to")) if isinstance(raw, dict) else (raw[0], raw[1])
            label = raw.get("label") if isinstance(raw, dict) else (raw[2] if len(raw) > 2 else "")
            out.append("%s -> %s%s" % (labels.get(str(a), a), labels.get(str(b), b),
                                        " (%s)" % label if label else ""))
        return out or list(labels.values())
    return [cell_text(s) for s in block.get("steps", [])]


def save_flow_svg(layout, style, out_path):
    """Write the editable copy of a diagram beside the output file."""
    path = "%s-flow-%d.svg" % (os.path.splitext(out_path)[0], len(FLOW_FILES) + 1)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(flow_svg(layout, style))
    FLOW_FILES.append(path)
    return path


# --------------------------------------------------------------------------- Word

def render_docx(data, out_path, style):
    from docx import Document
    from docx.enum.table import WD_TABLE_ALIGNMENT
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.shared import Pt, RGBColor, Cm

    def rgb(hex6):
        return RGBColor.from_string(hex6)

    def shade(cell, hex6):
        tc_pr = cell._tc.get_or_add_tcPr()
        shd = OxmlElement("w:shd")
        shd.set(qn("w:val"), "clear")
        shd.set(qn("w:color"), "auto")
        shd.set(qn("w:fill"), hex6)
        tc_pr.append(shd)

    def borders(table, hex6, inside=True):
        tbl_pr = table._tbl.tblPr
        el = OxmlElement("w:tblBorders")
        edges = ["top", "left", "bottom", "right"] + (["insideH", "insideV"] if inside else [])
        for edge in edges:
            b = OxmlElement("w:" + edge)
            b.set(qn("w:val"), "single")
            b.set(qn("w:sz"), "4")
            b.set(qn("w:space"), "0")
            b.set(qn("w:color"), hex6)
            el.append(b)
        tbl_pr.append(el)

    def para_border(paragraph, edge, hex6, size="12"):
        p_pr = paragraph._p.get_or_add_pPr()
        bdr = OxmlElement("w:pBdr")
        b = OxmlElement("w:" + edge)
        b.set(qn("w:val"), "single")
        b.set(qn("w:sz"), size)
        b.set(qn("w:space"), "4")
        b.set(qn("w:color"), hex6)
        bdr.append(b)
        p_pr.append(bdr)

    def add_field(paragraph, code):
        run = paragraph.add_run()
        for kind, text in (("begin", None), (None, code), ("end", None)):
            if kind:
                el = OxmlElement("w:fldChar")
                el.set(qn("w:fldCharType"), kind)
            else:
                el = OxmlElement("w:instrText")
                el.set(qn("xml:space"), "preserve")
                el.text = text
            run._r.append(el)
        return run

    def write(paragraph, text, bold=False, size=None, color=None, italic=False):
        run = paragraph.add_run(text)
        run.bold = bold
        run.italic = italic
        if size:
            run.font.size = Pt(size)
        if color:
            run.font.color.rgb = rgb(color)
        return run

    doc = Document()
    section = doc.sections[0]
    section.left_margin = section.right_margin = Cm(2.2)
    section.top_margin = Cm(2.2)
    section.bottom_margin = Cm(2.0)

    normal = doc.styles["Normal"]
    normal.font.name = style["font_body"]
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = rgb(style["text"])
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.15
    for level, size in ((1, 16), (2, 13), (3, 11.5)):
        st = doc.styles["Heading %d" % level]
        st.font.name = style["font_heading"]
        st.font.size = Pt(size)
        st.font.bold = True
        st.font.color.rgb = rgb(style["accent_dark"] if level == 1 else style["accent"])
        st.paragraph_format.space_before = Pt(16 if level == 1 else 10)
        st.paragraph_format.space_after = Pt(6)
        st.paragraph_format.keep_with_next = True

    # Title block
    if style.get("organisation"):
        p = doc.add_paragraph()
        write(p, style["organisation"].upper(), bold=True, size=9, color=style["muted"])
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(2)
    write(p, data["title"], bold=True, size=24, color=style["accent_dark"])
    if data["subtitle"]:
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(4)
        write(p, data["subtitle"], size=13, color=style["muted"])
    rule = doc.add_paragraph()
    rule.paragraph_format.space_after = Pt(8)
    para_border(rule, "bottom", style["accent"], "18")

    meta = [(k, cell_text(v)) for k, v in data["meta"].items() if cell_text(v)]
    if meta:
        table = doc.add_table(rows=0, cols=2)
        table.alignment = WD_TABLE_ALIGNMENT.LEFT
        for key, value in meta:
            cells = table.add_row().cells
            cells[0].width = Cm(4)
            cells[1].width = Cm(12.6)
            write(cells[0].paragraphs[0], key, bold=True, size=9.5, color=style["muted"])
            write(cells[1].paragraphs[0], value, size=9.5)
            for c in cells:
                c.paragraphs[0].paragraph_format.space_after = Pt(2)
        doc.add_paragraph()

    def add_table(block):
        columns = [cell_text(c) for c in block.get("columns", [])]
        rows = block.get("rows", [])
        if not columns:
            return
        if block.get("title"):
            p = doc.add_paragraph()
            p.paragraph_format.keep_with_next = True
            write(p, block["title"], bold=True, size=10, color=style["accent_dark"])
        table = doc.add_table(rows=1, cols=len(columns))
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        borders(table, style["rule"])
        header = table.rows[0]
        tr_pr = header._tr.get_or_add_trPr()
        rep = OxmlElement("w:tblHeader")
        rep.set(qn("w:val"), "true")
        tr_pr.append(rep)
        for i, name in enumerate(columns):
            cell = header.cells[i]
            shade(cell, style["accent"])
            write(cell.paragraphs[0], name, bold=True, size=9.5, color="FFFFFF")
        for n, row in enumerate(rows):
            cells = table.add_row().cells
            for i in range(len(columns)):
                value = cell_text(row[i]) if i < len(row) else ""
                write(cells[i].paragraphs[0], value, size=9.5)
                cells[i].paragraphs[0].paragraph_format.space_after = Pt(2)
                if n % 2 == 1:
                    shade(cells[i], style["band"])
        # Size columns by their longest value so a short "#" column stays narrow.
        weights = []
        floors = []
        for i, name in enumerate(columns):
            values = [cell_text(r[i]) for r in rows if i < len(r)]
            longest = max([len(name)] + [len(v) for v in values])
            # Never narrower than the longest word, so headings and codes do not break mid-word.
            words = [w for v in [name] + values for w in v.split()]
            longest_word = min(max([len(w) for w in words] or [2]), 18)
            floors.append(0.45 + 0.19 * longest_word)
            weight = max(4, longest_word + 2, min(longest, 42))
            # A column left empty in every row is there to be filled in by hand: give it room.
            if rows and not any(v.strip() for v in values):
                weight = max(weight, 24)
                floors[-1] = max(floors[-1], 3.2)
            weights.append(weight)
        total = float(sum(weights))
        table.autofit = False
        widths = [16.6 * w / total for w in weights]
        # Hold each column at least as wide as its longest word, and take the space
        # from the columns that have room to spare.
        if sum(floors) > 15.8:
            squeeze = 15.8 / sum(floors)
            floors = [f * squeeze for f in floors]
        if widths:
            for _ in range(len(widths)):
                short = [i for i, w in enumerate(widths) if w < floors[i] - 0.001]
                if not short:
                    break
                need = sum(floors[i] - widths[i] for i in short)
                spare = sum(w - floors[i] for i, w in enumerate(widths) if w > floors[i])
                if spare <= 0:
                    break
                for i, w in enumerate(widths):
                    if i in short:
                        widths[i] = floors[i]
                    elif w > floors[i]:
                        widths[i] = w - (w - floors[i]) * min(1.0, need / spare)
        for i, width_cm in enumerate(widths):
            width = Cm(width_cm)
            for row_ in table.rows:
                row_.cells[i].width = width
        for row_ in table.rows:
            no_split = OxmlElement("w:cantSplit")
            no_split.set(qn("w:val"), "true")
            row_._tr.get_or_add_trPr().append(no_split)
        doc.add_paragraph()

    def add_box(label, text, fill, edge):
        table = doc.add_table(rows=1, cols=1)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        cell = table.rows[0].cells[0]
        shade(cell, fill)
        tc_pr = cell._tc.get_or_add_tcPr()
        bdr = OxmlElement("w:tcBorders")
        left = OxmlElement("w:left")
        left.set(qn("w:val"), "single")
        left.set(qn("w:sz"), "24")
        left.set(qn("w:space"), "0")
        left.set(qn("w:color"), edge)
        bdr.append(left)
        tc_pr.append(bdr)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(2)
        write(p, label.upper() + "  ", bold=True, size=8.5, color=edge)
        write(p, text, size=10)
        doc.add_paragraph()

    def add_flow(block):
        layout = flow_layout(block)
        if not layout:
            return
        if block.get("title"):
            p = doc.add_paragraph()
            p.paragraph_format.keep_with_next = True
            write(p, block["title"], bold=True, size=10, color=style["accent_dark"])
        save_flow_svg(layout, style, out_path)
        picture = os.path.splitext(out_path)[0] + "-flow-tmp.png"
        try:
            flow_png(layout, style, picture)
            # Natural size, but never wider than the text area or taller than a page.
            width_cm = min(16.6, layout["width"] * 0.0235,
                           20.0 * layout["width"] / layout["height"])
            doc.add_picture(picture, width=Cm(width_cm))
            doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
        except Exception as err:  # no picture library, or it failed: keep the content as text
            print("DIAGRAM AS TEXT: %s" % err)
            for item in flow_text_lines(block):
                doc.add_paragraph(item, style="List Number")
        finally:
            if os.path.exists(picture):
                os.remove(picture)
        doc.add_paragraph()

    def add_blocks(blocks):
        for block in blocks:
            kind = block.get("type", "paragraph")
            if kind == "paragraph":
                doc.add_paragraph(cell_text(block.get("text")))
            elif kind in ("bullets", "numbered"):
                list_style = "List Bullet" if kind == "bullets" else "List Number"
                for item in block.get("items", []):
                    doc.add_paragraph(cell_text(item), style=list_style)
            elif kind == "table":
                add_table(block)
            elif kind == "key_value":
                rows = [[k, v] for k, v in block.get("items", [])]
                add_table({"columns": block.get("columns", ["Item", "Detail"]), "rows": rows,
                           "title": block.get("title")})
            elif kind == "callout":
                tone = block.get("tone", "info")
                edge = "B7791F" if tone == "warn" else style["accent"]
                fill = "FFF8E6" if tone == "warn" else style["callout_fill"]
                add_box(block.get("label", "Note"), cell_text(block.get("text")), fill, edge)
            elif kind == "open_question":
                text = cell_text(block.get("text"))
                if block.get("owner"):
                    text += "  (Owner: %s)" % block["owner"]
                add_box("Open question", text, style["question_fill"], "B7791F")
            elif kind == "subheading":
                doc.add_heading(cell_text(block.get("text")), level=3)
            elif kind == "flow":
                add_flow(block)

    for number, sec in enumerate(data["sections"], 1):
        level = 2 if sec.get("level") == 2 else 1
        heading = sec["heading"]
        if heading:
            if sec.get("numbered", True) and level == 1:
                heading = "%d. %s" % (number, heading)
            doc.add_heading(heading, level=level)
        add_blocks(sec["blocks"])

    questions = open_questions(data)
    if questions:
        doc.add_heading("Open questions", level=1)
        add_table({"columns": ["#", "Section", "Question", "Owner"],
                   "rows": [[i, s, q, o] for i, (s, q, o) in enumerate(questions, 1)]})
    if data["sources"]:
        doc.add_heading("Sources", level=1)
        for src in data["sources"]:
            doc.add_paragraph(cell_text(src), style="List Bullet")

    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.LEFT
    para_border(footer, "top", style["rule"], "6")
    write(footer, data["title"] + "   |   ", size=8, color=style["muted"])
    r = write(footer, "Page ", size=8, color=style["muted"])
    f = add_field(footer, "PAGE")
    f.font.size = Pt(8)
    f.font.color.rgb = rgb(style["muted"])
    if style.get("footer_note"):
        note = section.footer.add_paragraph()
        write(note, style["footer_note"], size=7.5, color=style["muted"], italic=True)
    doc.core_properties.title = data["title"]
    doc.save(out_path)


# -------------------------------------------------------------------------- Excel

def render_xlsx(data, out_path, style):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    wb = Workbook()
    head_fill = PatternFill("solid", fgColor=style["accent"])
    band_fill = PatternFill("solid", fgColor=style["band"])
    question_fill = PatternFill("solid", fgColor=style["question_fill"])
    thin = Side(style="thin", color=style["rule"])
    box = Border(left=thin, right=thin, top=thin, bottom=thin)
    wrap = Alignment(wrap_text=True, vertical="top")
    used = set()

    def sheet_name(raw):
        name = re.sub(r"[\[\]\*\?/\\:]", " ", str(raw)).strip()[:31] or "Sheet"
        base, n = name, 2
        while name.lower() in used:
            suffix = " %d" % n
            name = base[:31 - len(suffix)] + suffix
            n += 1
        used.add(name.lower())
        return name

    def write_table(ws, columns, rows, start_row=1, fill_rows=None):
        for c, name in enumerate(columns, 1):
            cell = ws.cell(row=start_row, column=c, value=cell_text(name))
            cell.font = Font(name=style["font_body"], bold=True, color="FFFFFF", size=10.5)
            cell.fill = head_fill
            cell.border = box
            cell.alignment = Alignment(wrap_text=True, vertical="center")
        widths = [len(cell_text(c)) for c in columns]
        for r, row in enumerate(rows, start_row + 1):
            for c in range(1, len(columns) + 1):
                value = row[c - 1] if c - 1 < len(row) else ""
                if not isinstance(value, (int, float)) or isinstance(value, bool):
                    value = cell_text(value)
                cell = ws.cell(row=r, column=c, value=value)
                cell.font = Font(name=style["font_body"], size=10.5, color=style["text"])
                cell.border = box
                cell.alignment = wrap
                if fill_rows is not None:
                    cell.fill = fill_rows
                elif (r - start_row) % 2 == 0:
                    cell.fill = band_fill
                widths[c - 1] = max(widths[c - 1], min(len(str(value)), 60))
        for c, width in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(c)].width = max(10, min(width + 3, 62))
        ws.row_dimensions[start_row].height = 22
        ws.freeze_panes = ws.cell(row=start_row + 1, column=1)
        if rows:
            last = get_column_letter(len(columns))
            ws.auto_filter.ref = "A%d:%s%d" % (start_row, last, start_row + len(rows))

    summary = wb.active
    summary.title = sheet_name("Summary")
    summary.sheet_view.showGridLines = False
    summary.column_dimensions["A"].width = 24
    summary.column_dimensions["B"].width = 96
    summary["A1"] = data["title"]
    summary["A1"].font = Font(name=style["font_heading"], bold=True, size=18, color=style["accent_dark"])
    row = 2
    if data["subtitle"]:
        summary.cell(row=row, column=1, value=data["subtitle"]).font = Font(
            name=style["font_body"], size=11, color=style["muted"])
        row += 1
    row += 1
    for key, value in data["meta"].items():
        if not cell_text(value):
            continue
        summary.cell(row=row, column=1, value=key).font = Font(
            name=style["font_body"], bold=True, size=10.5, color=style["muted"])
        summary.cell(row=row, column=2, value=cell_text(value)).alignment = wrap
        row += 1
    row += 1
    tables = []
    for sec in data["sections"]:
        if sec["heading"]:
            cell = summary.cell(row=row, column=1, value=sec["heading"])
            cell.font = Font(name=style["font_heading"], bold=True, size=12, color=style["accent"])
            row += 1
        for block in sec["blocks"]:
            kind = block.get("type", "paragraph")
            if kind == "table":
                title = block.get("title") or sec["heading"] or "Table"
                name = sheet_name(title)
                tables.append((name, block))
                summary.cell(row=row, column=2, value="See sheet: %s (%d rows)" % (
                    name, len(block.get("rows", [])))).font = Font(
                        name=style["font_body"], italic=True, size=10.5, color=style["muted"])
                row += 1
            elif kind in ("bullets", "numbered"):
                for i, item in enumerate(block.get("items", []), 1):
                    mark = "%d. " % i if kind == "numbered" else "• "
                    summary.cell(row=row, column=2, value=mark + cell_text(item)).alignment = wrap
                    row += 1
            elif kind == "key_value":
                for k, v in block.get("items", []):
                    summary.cell(row=row, column=1, value=cell_text(k)).font = Font(
                        name=style["font_body"], bold=True, size=10.5)
                    summary.cell(row=row, column=2, value=cell_text(v)).alignment = wrap
                    row += 1
            elif kind == "open_question":
                cell = summary.cell(row=row, column=2, value="OPEN QUESTION: " + cell_text(block.get("text")))
                cell.fill = question_fill
                cell.alignment = wrap
                row += 1
            elif kind == "flow":
                for item in flow_text_lines(block):
                    summary.cell(row=row, column=2, value=item).alignment = wrap
                    row += 1
            else:
                label = (block.get("label", "Note") + ": ") if kind == "callout" else ""
                summary.cell(row=row, column=2, value=label + cell_text(block.get("text"))).alignment = wrap
                row += 1
        row += 1
    if style.get("footer_note"):
        summary.cell(row=row, column=1, value=style["footer_note"]).font = Font(
            name=style["font_body"], italic=True, size=9, color=style["muted"])

    for name, block in tables:
        ws = wb.create_sheet(name)
        write_table(ws, block.get("columns", []), block.get("rows", []))
    questions = open_questions(data)
    if questions:
        ws = wb.create_sheet(sheet_name("Open questions"))
        write_table(ws, ["#", "Section", "Question", "Owner"],
                    [[i, s, q, o] for i, (s, q, o) in enumerate(questions, 1)],
                    fill_rows=question_fill)
    if data["sources"]:
        ws = wb.create_sheet(sheet_name("Sources"))
        write_table(ws, ["Source"], [[cell_text(s)] for s in data["sources"]])
    wb.save(out_path)


# --------------------------------------------------------------------------- HTML

def render_html(data, out_path, style):
    esc = html.escape
    css = """
    :root{--accent:#%(accent)s;--dark:#%(accent_dark)s;--text:#%(text)s;--muted:#%(muted)s;
    --band:#%(band)s;--rule:#%(rule)s;--q:#%(question_fill)s;--call:#%(callout_fill)s}
    *{box-sizing:border-box}body{margin:0;background:#EEF1F5;color:var(--text);
    font:15px/1.55 "Segoe UI",Calibri,Arial,sans-serif}
    main{max-width:900px;margin:32px auto;background:#fff;padding:56px 64px;
    box-shadow:0 1px 3px rgba(0,0,0,.12)}
    .org{font-size:12px;letter-spacing:.12em;color:var(--muted);font-weight:700;text-transform:uppercase}
    h1{font-size:32px;line-height:1.2;margin:6px 0 4px;color:var(--dark)}
    .sub{font-size:17px;color:var(--muted);margin:0 0 14px}
    .rule{border:0;border-top:3px solid var(--accent);margin:0 0 16px}
    dl.meta{display:grid;grid-template-columns:150px 1fr;gap:4px 16px;margin:0 0 28px;font-size:13.5px}
    dl.meta dt{color:var(--muted);font-weight:700}dl.meta dd{margin:0}
    h2{font-size:20px;color:var(--dark);margin:34px 0 10px;padding-bottom:6px;border-bottom:1px solid var(--rule)}
    h3{font-size:16px;color:var(--accent);margin:22px 0 8px}
    table{border-collapse:collapse;width:100%%;margin:10px 0 20px;font-size:13.5px}
    caption{text-align:left;font-weight:700;color:var(--dark);padding:0 0 6px}
    th{background:var(--accent);color:#fff;text-align:left;padding:8px 10px;border:1px solid var(--accent)}
    td{padding:7px 10px;border:1px solid var(--rule);vertical-align:top}
    tr:nth-child(even) td{background:var(--band)}
    .box{border-left:5px solid var(--accent);background:var(--call);padding:10px 14px;margin:12px 0 18px}
    .box.warn,.box.q{border-left-color:#B7791F;background:#FFF8E6}.box.q{background:var(--q)}
    .box b{font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;margin-right:8px;color:var(--dark)}
    footer{margin-top:40px;padding-top:12px;border-top:1px solid var(--rule);font-size:12px;color:var(--muted)}
    @media print{body{background:#fff}main{box-shadow:none;margin:0;padding:0;max-width:none}
    h2,h3{break-after:avoid}table{break-inside:auto}tr{break-inside:avoid}}
    """ % style

    def table_html(block):
        columns = block.get("columns", [])
        if not columns:
            return ""
        out = ["<table>"]
        if block.get("title"):
            out.append("<caption>%s</caption>" % esc(block["title"]))
        out.append("<thead><tr>%s</tr></thead><tbody>" % "".join(
            "<th>%s</th>" % esc(cell_text(c)) for c in columns))
        for row in block.get("rows", []):
            out.append("<tr>%s</tr>" % "".join(
                "<td>%s</td>" % esc(cell_text(row[i]) if i < len(row) else "")
                for i in range(len(columns))))
        out.append("</tbody></table>")
        return "".join(out)

    def blocks_html(blocks):
        out = []
        for block in blocks:
            kind = block.get("type", "paragraph")
            if kind == "paragraph":
                out.append("<p>%s</p>" % esc(cell_text(block.get("text"))))
            elif kind in ("bullets", "numbered"):
                tag = "ul" if kind == "bullets" else "ol"
                out.append("<%s>%s</%s>" % (tag, "".join(
                    "<li>%s</li>" % esc(cell_text(i)) for i in block.get("items", [])), tag))
            elif kind == "table":
                out.append(table_html(block))
            elif kind == "key_value":
                out.append(table_html({"columns": block.get("columns", ["Item", "Detail"]),
                                       "rows": [[k, v] for k, v in block.get("items", [])],
                                       "title": block.get("title")}))
            elif kind == "callout":
                cls = "box warn" if block.get("tone") == "warn" else "box"
                out.append('<div class="%s"><b>%s</b>%s</div>' % (
                    cls, esc(block.get("label", "Note")), esc(cell_text(block.get("text")))))
            elif kind == "open_question":
                text = esc(cell_text(block.get("text")))
                if block.get("owner"):
                    text += " (Owner: %s)" % esc(str(block["owner"]))
                out.append('<div class="box q"><b>Open question</b>%s</div>' % text)
            elif kind == "subheading":
                out.append("<h3>%s</h3>" % esc(cell_text(block.get("text"))))
            elif kind == "flow":
                layout = flow_layout(block)
                if layout:
                    if block.get("title"):
                        out.append("<p><b>%s</b></p>" % esc(cell_text(block["title"])))
                    out.append('<div style="text-align:center;overflow-x:auto">%s</div>'
                               % flow_svg(layout, style))
        return "".join(out)

    parts = ["<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\">",
             "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">",
             "<title>%s</title><style>%s</style></head><body><main>" % (esc(data["title"]), css)]
    if style.get("organisation"):
        parts.append('<div class="org">%s</div>' % esc(style["organisation"]))
    parts.append("<h1>%s</h1>" % esc(data["title"]))
    if data["subtitle"]:
        parts.append('<p class="sub">%s</p>' % esc(data["subtitle"]))
    parts.append('<hr class="rule">')
    meta = [(k, cell_text(v)) for k, v in data["meta"].items() if cell_text(v)]
    if meta:
        parts.append('<dl class="meta">%s</dl>' % "".join(
            "<dt>%s</dt><dd>%s</dd>" % (esc(k), esc(v)) for k, v in meta))
    for number, sec in enumerate(data["sections"], 1):
        if sec["heading"]:
            if sec.get("level") == 2:
                parts.append("<h3>%s</h3>" % esc(sec["heading"]))
            else:
                label = "%d. %s" % (number, sec["heading"]) if sec.get("numbered", True) else sec["heading"]
                parts.append("<h2>%s</h2>" % esc(label))
        parts.append(blocks_html(sec["blocks"]))
    questions = open_questions(data)
    if questions:
        parts.append("<h2>Open questions</h2>")
        parts.append(table_html({"columns": ["#", "Section", "Question", "Owner"],
                                 "rows": [[i, s, q, o] for i, (s, q, o) in enumerate(questions, 1)]}))
    if data["sources"]:
        parts.append("<h2>Sources</h2><ul>%s</ul>" % "".join(
            "<li>%s</li>" % esc(cell_text(s)) for s in data["sources"]))
    if style.get("footer_note"):
        parts.append("<footer>%s</footer>" % esc(style["footer_note"]))
    parts.append("</main></body></html>")
    with open(out_path, "w", encoding="utf-8") as fh:
        fh.write("".join(parts))


# ---------------------------------------------------------------------------- CSV

def render_csv(data, out_path, table_name):
    tables = all_tables(data)
    if not tables:
        raise SystemExit("content.json has no table to write as CSV.")
    chosen = tables[0][1]
    if table_name:
        matches = [b for name, b in tables if name.strip().lower() == table_name.strip().lower()]
        if not matches:
            raise SystemExit("No table titled \"%s\". Tables: %s" % (
                table_name, ", ".join(name for name, _ in tables)))
        chosen = matches[0]
    with open(out_path, "w", encoding="utf-8-sig", newline="") as fh:
        writer = csv.writer(fh)
        writer.writerow([cell_text(c) for c in chosen.get("columns", [])])
        width = len(chosen.get("columns", []))
        for row in chosen.get("rows", []):
            writer.writerow([cell_text(row[i]) if i < len(row) else "" for i in range(width)])


def main(argv):
    args = [a for a in argv[1:] if not a.startswith("--")]
    table_name = None
    if "--table" in argv:
        idx = argv.index("--table")
        if idx + 1 < len(argv):
            table_name = argv[idx + 1]
            if table_name in args:
                args.remove(table_name)
    if len(args) != 2:
        raise SystemExit(__doc__)
    content_path, out_path = args
    data = load_content(content_path)
    style = load_style()
    ext = os.path.splitext(out_path)[1].lower()
    try:
        if ext == ".docx":
            render_docx(data, out_path, style)
        elif ext == ".xlsx":
            render_xlsx(data, out_path, style)
        elif ext in (".html", ".htm"):
            render_html(data, out_path, style)
        elif ext == ".csv":
            render_csv(data, out_path, table_name)
        else:
            raise SystemExit("Unsupported output type %s. Use .docx, .xlsx, .html or .csv." % ext)
    except ImportError as err:
        fallback = os.path.splitext(out_path)[0] + ".html"
        render_html(data, fallback, style)
        print("FALLBACK: %s is not available here, so a styled HTML file was written instead: %s"
              % (err.name, fallback))
        return 0
    print("WROTE: %s" % out_path)
    for path in FLOW_FILES:
        print("DIAGRAM: %s" % path)
    questions = open_questions(data)
    if questions:
        print("OPEN QUESTIONS: %d" % len(questions))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
