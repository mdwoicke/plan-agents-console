#!/usr/bin/env python3
"""Build, check and pack a Microsoft 365 Copilot "document in, styled document out" agent.

Commands (standard library only, runs on Windows, macOS and Linux):

    python copilot_agent.py new   --spec agent-spec.json --out <kit-folder>
    python copilot_agent.py check <kit-folder>
    python copilot_agent.py pack  <kit-folder> [--reviewed-warnings]

`new` writes an editable kit:

    <kit>/skill/<skill-name>/        the Copilot skill (SKILL.md, scripts/, assets/, references/)
    <kit>/agent-setup.md             what to paste into Agent Builder, and how to import
    <kit>/app-package/               declarative agent package (manifest 1.9) for the pro-code route
    <kit>/kit.json                   the settings `check` and `pack` read back

`check` reports errors (these block packing, because Copilot rejects the import) and
warnings (each must be read). `pack` re-checks, then writes:

    <kit>/<skill-name>-copilot-skill.zip     SKILL.md at the zip root, for the Skills upload
    <kit>/<skill-name>-app-package.zip       manifest.json at the zip root, for sideload or admin upload
"""
import argparse
import json
import os
import re
import shutil
import struct
import sys
import uuid
import zipfile
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
RUNTIME = os.path.join(HERE, "..", "assets", "runtime")

# ---- Copilot limits. Sources and dates are in references/copilot-format.md. ----
MAX_SKILL_MD_CHARS = 20000
MAX_INSTRUCTIONS = 8000
MAX_AGENT_NAME = 100
MAX_AGENT_DESCRIPTION = 1000
MAX_STARTERS = 12
MAX_SKILLS = 8
MAX_FILES = 350
MAX_DEPTH = 3
MAX_SKILL_ZIP = 50 * 1024 * 1024
MAX_FILE = 25 * 1024 * 1024
MAX_APP_PACKAGE = 10 * 1024 * 1024
MAX_SKILL_NAME = 64
MAX_SKILL_DESCRIPTION = 1024
SCRIPT_EXT = {".py", ".js", ".mjs", ".cjs", ".ts", ".mts", ".sh", ".bash"}
RESOURCE_EXT = {
    ".json", ".xml", ".yaml", ".yml", ".ini", ".config", ".utf8", ".docx", ".doc", ".docm",
    ".pdf", ".txt", ".rtf", ".md", ".ppt", ".pptx", ".ppsm", ".xlsx", ".xls", ".xlsm", ".csv",
    ".tsv", ".html", ".htm", ".png", ".jpg", ".jpeg", ".gif", ".bmp", ".log",
}
SANDBOX_PY = {
    "docx", "pptx", "openpyxl", "xlsxwriter", "pypdf", "fitz", "pymupdf", "pdfplumber",
    "reportlab", "numpy", "pandas", "scipy", "sklearn", "matplotlib", "plotly", "seaborn",
    "PIL", "pytesseract", "ocrmypdf",
}
STDLIB_HINT = set(getattr(sys, "stdlib_module_names", ())) or {
    "os", "sys", "re", "json", "csv", "html", "datetime", "math", "io", "zipfile", "pathlib",
    "collections", "itertools", "functools", "textwrap", "string", "decimal", "statistics",
    "argparse", "typing", "dataclasses", "copy", "shutil", "tempfile", "time", "uuid", "base64",
    "hashlib", "struct", "zlib", "xml", "unicodedata", "enum", "random", "glob", "fnmatch",
}
NETWORK_PATTERNS = [
    (r"\bimport\s+(requests|httpx|urllib3|aiohttp|socket|ftplib|smtplib)\b", "network library"),
    (r"\bfrom\s+(requests|httpx|urllib3|aiohttp)\b", "network library"),
    (r"\burllib\.request\b", "network call"),
    (r"\bfetch\s*\(|\baxios\b|require\(['\"]https?['\"]\)", "network call"),
    (r"\b(curl|wget|Invoke-WebRequest)\b", "network call"),
    (r"\bpip3?\s+install\b|\bnpm\s+(install|i)\b|\bapt(-get)?\s+install\b", "package install"),
]
CLAUDE_PATTERNS = [
    (r"\bClaude\b|\bAnthropic\b", "names Claude or Anthropic"),
    (r"\b(Sonnet|Opus|Haiku|Fable|GPT-?\d|Gemini|Grok)\b", "names a model"),
    (r"\$\{?CLAUDE_[A-Z_]+\}?|\$ARGUMENTS\b", "Claude-only placeholder"),
    (r"\b(WebFetch|WebSearch|TodoWrite|AskUserQuestion|NotebookEdit)\b|\bTask tool\b|\bsubagents?\b",
     "Claude tool or sub-agent"),
    (r"\bmcp__\w+", "Claude MCP tool name"),
    (r"~/\.claude|\.claude/skills", "Claude folder path"),
    (r"<(instructions|example|thinking|context)>", "XML-tagged prompt"),
]
LOCAL_PATH = r"[A-Za-z]:\\\\?[\w .-]+\\|/Users/\w+|/home/\w+|%USERPROFILE%|\$HOME\b"
SECRET = r"(api[_-]?key|secret|password|token)\s*[:=]\s*['\"][^'\"]{8,}"


def slugify(text):
    slug = re.sub(r"[^a-z0-9]+", "-", str(text).lower()).strip("-")
    return slug[:MAX_SKILL_NAME].strip("-") or "document-agent"


def one_line(text):
    return re.sub(r"\s+", " ", str(text or "")).strip()


def write_text(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    # UTF-8 with no byte-order mark and LF line endings: Copilot's parser rejects a BOM
    # in SKILL.md front matter.
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)


# ------------------------------------------------------------------------ icons

def write_png(path, width, height, pixel):
    rows = bytearray()
    for y in range(height):
        rows.append(0)
        for x in range(width):
            rows.extend(pixel(x, y))

    def chunk(kind, data):
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(rows), 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as fh:
        fh.write(png)


def make_icons(folder, accent_hex):
    accent_hex = accent_hex.lstrip("#")
    r, g, b = (int(accent_hex[i:i + 2], 16) for i in (0, 2, 4))

    def glyph(x, y, size):
        # A sheet of paper with three text lines, inside the central 62% of the icon.
        u = size / 32.0
        left, right, top, bottom = 10 * u, 22 * u, 7 * u, 25 * u
        if not (left <= x < right and top <= y < bottom):
            return False
        for line_y in (12, 16, 20):
            if line_y * u <= y < (line_y + 1.4) * u and (left + 2 * u) <= x < (right - 2 * u):
                return None  # a text line: cut out of the sheet
        return True

    def color_px(x, y):
        hit = glyph(x, y, 192)
        if hit is True:
            return (255, 255, 255, 255)
        return (r, g, b, 255)

    def outline_px(x, y):
        hit = glyph(x, y, 32)
        if hit is True:
            return (255, 255, 255, 255)
        return (0, 0, 0, 0)

    write_png(os.path.join(folder, "color.png"), 192, 192, color_px)
    write_png(os.path.join(folder, "outline.png"), 32, 32, outline_px)


# ------------------------------------------------------------------ generators

def skill_md(spec, skill_name):
    out = spec["output"]
    ext = out["format"]
    inputs = spec.get("inputs", [])
    lines = [
        "---",
        "name: %s" % skill_name,
        'description: "%s"' % skill_description(spec).replace('"', "'"),
        "---",
        "",
        "# %s" % spec["agent_name"],
        "",
        one_line(spec.get("when_to_use") or spec["summary"]),
        "",
        "## What the user must supply",
        "",
    ]
    for item in inputs:
        need = "required" if item.get("required", True) else "optional"
        kinds = ", ".join(item.get("formats", []))
        lines.append("- **%s** (%s%s): %s" % (
            item["name"], need, ", " + kinds if kinds else "", one_line(item.get("what", ""))))
    lines += [
        "",
        "If a required document is missing, ask for it and stop. Do not fill the gap from "
        "general knowledge.",
        "",
        "## Steps",
        "",
        "1. Confirm which uploaded file is which input. If it is unclear, ask.",
        "2. Read every supplied document in full before writing anything.",
        "3. Read `references/output-template.md` and work through its sections in order.",
        "4. Apply every rule in `references/rules.md`.",
        "5. Build `content.json` in the working folder, following `references/content-schema.md`.",
        "6. Run `python scripts/render_document.py content.json %s.%s`." % (out["file_name"], ext),
        "7. Give the user the file the script wrote, then a short summary: what was produced, "
        "which source documents were used, and how many open questions were recorded.",
        "",
        "## If something goes wrong",
        "",
        "- The script prints `FALLBACK:` when the Word or Excel library is unavailable and writes "
        "a styled HTML file instead. Give the user that file and say why.",
        "- If scripts cannot run at all, present the same content in the chat with the same "
        "headings and tables, and say the styled file could not be produced.",
        "- If the script reports an error in `content.json`, fix the file and run it again.",
        "",
        "## Boundaries",
        "",
        "- Use only what the supplied documents say. Never invent names, numbers, dates, "
        "identifiers or requirements.",
        "- Where the documents are silent or disagree, record an open question instead of guessing.",
        "- Name the source document, and the section or row where possible, for each item taken "
        "from the inputs.",
        "- The output is a draft. %s reviews and approves it before it is used."
        % one_line(spec.get("reviewer", "A person")).rstrip("."),
        "- Do not include personal or health information that is not needed for the document.",
        "",
    ]
    return "\n".join(lines)


def skill_description(spec):
    text = one_line(spec.get("skill_description") or (
        "%s Use when the user supplies %s and asks for %s." % (
            one_line(spec["summary"]).rstrip(".") + ".",
            " and ".join(i["name"].lower() for i in spec.get("inputs", [])[:3]) or "source documents",
            one_line(spec["output"].get("called", "the output document")))))
    return text[:MAX_SKILL_DESCRIPTION]


def output_template_md(spec):
    out = spec["output"]
    lines = [
        "# Output template",
        "",
        "Produce these sections, in this order, as the `sections` list of `content.json`.",
        "",
        "- Document title: %s" % out.get("title", spec["agent_name"]),
    ]
    if out.get("subtitle"):
        lines.append("- Subtitle: %s" % out["subtitle"])
    if out.get("meta_fields"):
        lines.append("- `meta` fields to fill: %s" % ", ".join(out["meta_fields"]))
    lines.append("")
    for n, sec in enumerate(out.get("sections", []), 1):
        lines.append("## %d. %s" % (n, sec["heading"]))
        lines.append("")
        lines.append(one_line(sec.get("guidance", "")))
        block = sec.get("block", "paragraph")
        if block == "table" and sec.get("columns"):
            lines.append("")
            lines.append("Use one `table` block with exactly these columns: %s."
                         % ", ".join("`%s`" % c for c in sec["columns"]))
        elif block != "paragraph":
            lines.append("")
            lines.append("Use a `%s` block." % block)
        lines.append("")
    return "\n".join(lines)


def rules_md(spec):
    lines = ["# Rules", "", "Apply every rule below. They come from the people who own this work.", ""]
    for n, rule in enumerate(spec.get("rules", []), 1):
        lines.append("%d. %s" % (n, one_line(rule)))
    lines += [
        "",
        "## Open questions",
        "",
        one_line(spec.get("open_question_rule") or
                 "Whenever a source is missing, unclear or contradicts another source, add an "
                 "`open_question` block in the section it affects. State the question in one "
                 "sentence and name the person or role who can answer it if the documents say."),
        "",
    ]
    return "\n".join(lines)


CONTENT_SCHEMA_MD = """# content.json format

`scripts/render_document.py` turns this file into the styled document. Write valid JSON,
UTF-8, with straight double quotes.

```json
{
  "title": "Document title",
  "subtitle": "Optional second line",
  "meta": {"Prepared for": "Team name", "Source documents": "File A; File B", "Version": "Draft 1"},
  "sections": [
    {
      "heading": "Section heading",
      "blocks": [
        {"type": "paragraph", "text": "Plain sentences."},
        {"type": "bullets", "items": ["First point", "Second point"]},
        {"type": "numbered", "items": ["Step one", "Step two"]},
        {"type": "table", "title": "Optional table title",
         "columns": ["ID", "Requirement", "Source"],
         "rows": [["R-1", "Text", "File A, section 2"]]},
        {"type": "key_value", "items": [["Owner", "Name"], ["Status", "Draft"]]},
        {"type": "callout", "label": "Note", "text": "Something the reader must not miss.", "tone": "info"},
        {"type": "open_question", "text": "The question, in one sentence.", "owner": "Role who can answer"}
      ]
    }
  ],
  "sources": ["File A.docx", "File B.xlsx, sheet Requirements"]
}
```

Rules:

- `title` and `sections` are required. Everything else is optional.
- Every row in a table has the same number of cells as `columns`.
- `tone` is `info` or `warn`.
- The script numbers the sections, adds an Open questions table at the end, and adds the
  date if `meta` has no `Date`. Do not add those yourself.
- For Excel output, every `table` becomes its own sheet named by its `title`.
- For CSV output, add `--table "Table title"` to pick the table; the first table is the default.
"""


def agent_instructions(spec, skill_name):
    out = spec["output"]
    inputs = spec.get("inputs", [])
    lines = [
        "# Role",
        "",
        "You are %s. %s" % (spec["agent_name"], one_line(spec["summary"])),
        "",
        "# When a request arrives",
        "",
        "1. Check that the user has supplied: %s. If a required document is missing, ask for it "
        "and stop." % "; ".join(
            "%s (%s)" % (i["name"], "required" if i.get("required", True) else "optional")
            for i in inputs),
        "2. Use the `%s` skill and follow every step in it. Do not write the document from memory."
        % skill_name,
        "3. Return the %s file the skill produces, then a short summary with the number of open "
        "questions." % out["format"].upper().replace("DOCX", "Word").replace("XLSX", "Excel"),
        "",
        "# Rules",
        "",
        "- Use only the supplied documents. Never invent names, numbers, dates, identifiers or "
        "requirements.",
        "- Where the documents are silent or disagree, record an open question. Do not guess.",
        "- Say which source document each item came from.",
        "- The output is a draft for %s to review. Say so in your reply."
        % one_line(spec.get("reviewer", "a person")).rstrip("."),
        "- If a request is outside this job, say what you do and stop.",
    ]
    for extra in spec.get("agent_rules", []):
        lines.append("- %s" % one_line(extra))
    return "\n".join(lines) + "\n"


def declarative_agent(spec, skill_name, instructions):
    manifest = {
        "$schema": "https://developer.microsoft.com/json-schemas/copilot/declarative-agent/v1.9/schema.json",
        "version": "v1.9",
        "name": spec["agent_name"][:MAX_AGENT_NAME],
        "description": one_line(spec["summary"])[:MAX_AGENT_DESCRIPTION],
        "instructions": instructions,
        "agent_skills": [{"folder": "./skills/%s" % skill_name}],
    }
    starters = [{"title": s["title"], "text": s["text"]} for s in spec.get("starters", [])][:MAX_STARTERS]
    if starters:
        manifest["conversation_starters"] = starters
    capabilities = []
    urls = spec.get("knowledge_urls", [])
    if urls:
        capabilities.append({"name": "OneDriveAndSharePoint",
                             "items_by_url": [{"url": u} for u in urls]})
    for name in spec.get("capabilities", []):
        if name != "OneDriveAndSharePoint":
            capabilities.append({"name": name})
    if capabilities:
        manifest["capabilities"] = capabilities
    if spec.get("disclaimer"):
        manifest["disclaimer"] = {"text": one_line(spec["disclaimer"])[:500]}
    return manifest


def app_manifest(spec, app_id):
    dev = spec.get("developer", {})
    version = str(spec.get("app_manifest_version", "1.22"))
    short = one_line(spec.get("short_description") or spec["summary"])
    if len(short) > 80:
        short = short[:77].rstrip() + "..."
    return {
        "$schema": "https://developer.microsoft.com/json-schemas/teams/v%s/MicrosoftTeams.schema.json" % version,
        "manifestVersion": version,
        "version": str(spec.get("version", "1.0.0")),
        "id": app_id,
        "developer": {
            "name": dev.get("name", "Your organisation")[:32],
            "websiteUrl": dev.get("websiteUrl", "https://www.example.com"),
            "privacyUrl": dev.get("privacyUrl", "https://www.example.com/privacy"),
            "termsOfUseUrl": dev.get("termsOfUseUrl", "https://www.example.com/terms"),
        },
        "icons": {"color": "color.png", "outline": "outline.png"},
        "name": {"short": spec["agent_name"][:30], "full": spec["agent_name"][:100]},
        "description": {"short": short, "full": one_line(spec["summary"])[:4000]},
        "accentColor": "#" + spec.get("style", {}).get("accent", "0B5CAB").lstrip("#"),
        "copilotAgents": {"declarativeAgents": [{"id": "declarativeAgent", "file": "declarativeAgent.json"}]},
    }


def agent_setup_md(spec, skill_name, instructions):
    out = spec["output"]
    lines = [
        "# %s: Copilot setup sheet" % spec["agent_name"],
        "",
        "Two files are produced by `pack`. Use the first unless you build with Agents Toolkit.",
        "",
        "| File | Where it goes |",
        "| --- | --- |",
        "| `%s-copilot-skill.zip` | The agent's Skills upload (Agent Builder or Copilot Studio) |" % skill_name,
        "| `%s-app-package.zip` | Sideload or admin upload of the whole agent (pro-code route) |" % skill_name,
        "",
        "Neither file is a Power Platform solution. Do not use Import solution for them: that "
        "screen expects solution.xml, customizations.xml and [Content_Types].xml and will say "
        "the file is invalid.",
        "",
        "## Route 1: Agent Builder in Copilot Chat",
        "",
        "1. Open Copilot Chat, select **Agents & Skills**, then **New agent**.",
        "2. On **Configure**, paste the name, description and instructions below.",
        "3. Expand **Skills**, select **Add**, and upload `%s-copilot-skill.zip` (the whole zip)." % skill_name,
        "4. Review the name, description and file list it shows.",
        "5. Add the conversation starters%s." % (
            " and the knowledge locations" if spec.get("knowledge_urls") else ""),
        "6. On **Try it**, run the test prompts at the end of this sheet with real sample files.",
        "7. Create the agent and share it.",
        "",
        "In Copilot Studio the same zip goes in at **Build > Skills > Upload a skill**.",
        "",
        "## Fields to paste",
        "",
        "**Name** (%d of %d characters)" % (len(spec["agent_name"]), MAX_AGENT_NAME),
        "",
        "```",
        spec["agent_name"],
        "```",
        "",
        "**Description** (%d of %d characters)" % (len(one_line(spec["summary"])), MAX_AGENT_DESCRIPTION),
        "",
        "```",
        one_line(spec["summary"]),
        "```",
        "",
        "**Instructions** (%d of %d characters)" % (len(instructions), MAX_INSTRUCTIONS),
        "",
        "```",
        instructions.rstrip(),
        "```",
        "",
    ]
    if spec.get("starters"):
        lines += ["**Conversation starters**", ""]
        for s in spec["starters"]:
            lines.append("- %s: %s" % (s["title"], s["text"]))
        lines.append("")
    if spec.get("knowledge_urls"):
        lines += ["**Knowledge (SharePoint or OneDrive locations)**", ""]
        lines += ["- %s" % u for u in spec["knowledge_urls"]]
        lines.append("")
    lines += [
        "## What the agent produces",
        "",
        "A %s file named `%s.%s`, built by the skill's renderer from the supplied documents. "
        "If the agent says it cannot create files, turn on the code interpreter capability for "
        "the agent and try again." % (out["format"], out["file_name"], out["format"]),
        "",
        "## Route 2: declarative agent package",
        "",
        "`%s-app-package.zip` holds manifest.json, declarativeAgent.json (schema v1.9), the two "
        "icons and the skill folder. Sideloading needs custom app upload turned on for your "
        "account; otherwise an admin uploads it in the Microsoft 365 admin center. Validate it "
        "first with Agents Toolkit (`atk validate`) or the Teams Developer Portal, because the "
        "app manifest version your tenant accepts can differ." % skill_name,
        "",
        "## Test prompts",
        "",
    ]
    tests = spec.get("tests") or [{"prompt": s["text"], "expect": "A styled file and a summary."}
                                  for s in spec.get("starters", [])]
    for n, t in enumerate(tests, 1):
        lines.append("%d. Prompt: %s" % (n, one_line(t["prompt"])))
        lines.append("   Expect: %s" % one_line(t.get("expect", "")))
    lines += [
        "%d. Prompt: (send a request with a required document missing)" % (len(tests) + 1),
        "   Expect: the agent asks for the document and does not produce a file.",
        "%d. Prompt: (ask for something outside this job)" % (len(tests) + 2),
        "   Expect: the agent says what it does and stops.",
        "",
    ]
    return "\n".join(lines)


# ------------------------------------------------------------------------- new

REQUIRED_SPEC = ["agent_name", "summary", "inputs", "output"]


def cmd_new(args):
    with open(args.spec, encoding="utf-8-sig") as fh:
        spec = json.load(fh)
    missing = [k for k in REQUIRED_SPEC if not spec.get(k)]
    if missing:
        raise SystemExit("The spec is missing: %s. See references/agent-spec.md." % ", ".join(missing))
    out = spec["output"]
    out["format"] = str(out.get("format", "docx")).lower().lstrip(".")
    if out["format"] not in ("docx", "xlsx", "html", "csv"):
        raise SystemExit("output.format must be docx, xlsx, html or csv.")
    skill_name = slugify(spec.get("skill_name") or spec["agent_name"])
    out.setdefault("file_name", skill_name + "-output")
    out["file_name"] = slugify(out["file_name"])
    kit = os.path.abspath(args.out)
    if os.path.exists(kit) and os.listdir(kit) and not args.force:
        raise SystemExit("%s is not empty. Choose another folder or pass --force." % kit)
    skill_dir = os.path.join(kit, "skill", skill_name)
    for sub in ("scripts", "assets", "references"):
        os.makedirs(os.path.join(skill_dir, sub), exist_ok=True)

    write_text(os.path.join(skill_dir, "SKILL.md"), skill_md(spec, skill_name))
    shutil.copyfile(os.path.join(RUNTIME, "render_document.py"),
                    os.path.join(skill_dir, "scripts", "render_document.py"))
    with open(os.path.join(RUNTIME, "style.json"), encoding="utf-8") as fh:
        style = json.load(fh)
    style.update(spec.get("style", {}))
    write_text(os.path.join(skill_dir, "assets", "style.json"), json.dumps(style, indent=2) + "\n")
    write_text(os.path.join(skill_dir, "references", "output-template.md"), output_template_md(spec))
    write_text(os.path.join(skill_dir, "references", "rules.md"), rules_md(spec))
    write_text(os.path.join(skill_dir, "references", "content-schema.md"), CONTENT_SCHEMA_MD)

    instructions = agent_instructions(spec, skill_name)
    write_text(os.path.join(kit, "agent-setup.md"), agent_setup_md(spec, skill_name, instructions))

    app_dir = os.path.join(kit, "app-package")
    os.makedirs(app_dir, exist_ok=True)
    app_id = spec.get("app_id") or str(uuid.uuid4())
    write_text(os.path.join(app_dir, "declarativeAgent.json"),
               json.dumps(declarative_agent(spec, skill_name, instructions), indent=2) + "\n")
    write_text(os.path.join(app_dir, "manifest.json"),
               json.dumps(app_manifest(spec, app_id), indent=2) + "\n")
    make_icons(app_dir, style.get("accent", "0B5CAB"))
    write_text(os.path.join(kit, "kit.json"),
               json.dumps({"skill_name": skill_name, "agent_name": spec["agent_name"],
                           "output_format": out["format"], "app_id": app_id}, indent=2) + "\n")
    print("Kit written to %s" % kit)
    print("Next: read and refine skill/%s/SKILL.md and references/, then run check and pack." % skill_name)
    return 0


# ----------------------------------------------------------------------- check

def read_kit(kit):
    path = os.path.join(kit, "kit.json")
    if not os.path.exists(path):
        raise SystemExit("%s has no kit.json. Run `new` first, or point at the kit folder." % kit)
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def parse_front_matter(text):
    if not text.startswith("---"):
        return None, text
    end = text.find("\n---", 3)
    if end < 0:
        return None, text
    block = text[3:end].strip("\n")
    body = text[end + 4:]
    fields = {}
    for line in block.splitlines():
        if not line.strip():
            continue
        m = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
        if not m:
            fields.setdefault("__bad__", []).append(line)
            continue
        fields[m.group(1)] = m.group(2).strip()
    return fields, body


def check_skill(skill_dir, skill_name, errors, warnings):
    md_path = os.path.join(skill_dir, "SKILL.md")
    if not os.path.isfile(md_path):
        errors.append("SKILL.md is missing from %s." % skill_dir)
        return
    raw = open(md_path, "rb").read()
    if raw.startswith(b"\xef\xbb\xbf"):
        errors.append("SKILL.md starts with a byte-order mark. Save it as UTF-8 without BOM.")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        errors.append("SKILL.md is not UTF-8.")
        return
    fields, body = parse_front_matter(text)
    if fields is None:
        errors.append("SKILL.md has no front matter block (--- name / description ---).")
        fields, body = {}, text
    if fields.get("__bad__"):
        errors.append("SKILL.md front matter has lines that are not `key: value` on one line "
                      "(a multi-line description breaks Copilot's import): %r" % fields["__bad__"][:2])
    extra = [k for k in fields if k not in ("name", "description", "__bad__")]
    if extra:
        errors.append("SKILL.md front matter may hold only name and description. Remove: %s."
                      % ", ".join(extra))
    name = fields.get("name", "").strip("'\"")
    if not name:
        errors.append("SKILL.md front matter has no name.")
    else:
        if not re.match(r"^[a-z0-9]+(-[a-z0-9]+)*$", name) or len(name) > MAX_SKILL_NAME:
            errors.append("Skill name \"%s\" must be lowercase letters, numbers and hyphens, up "
                          "to %d characters." % (name, MAX_SKILL_NAME))
        if name != os.path.basename(os.path.normpath(skill_dir)):
            errors.append("Skill name \"%s\" must match its folder name \"%s\"."
                          % (name, os.path.basename(os.path.normpath(skill_dir))))
    desc = fields.get("description", "")
    if not desc:
        errors.append("SKILL.md front matter has no description.")
    else:
        if len(desc.strip("'\"")) > MAX_SKILL_DESCRIPTION:
            errors.append("Skill description is over %d characters." % MAX_SKILL_DESCRIPTION)
        if not (desc.startswith('"') and desc.endswith('"')):
            warnings.append("Skill description is not a double-quoted single line. Quote it so a "
                            "colon or hash inside cannot break the YAML.")
        if len(desc) > 400:
            warnings.append("Skill description is %d characters. Copilot Studio has rejected "
                            "long descriptions; aim for under 400." % len(desc))
    if len(text) >= MAX_SKILL_MD_CHARS:
        errors.append("SKILL.md is %d characters; the limit is under %d. Move detail into "
                      "references/." % (len(text), MAX_SKILL_MD_CHARS))

    count = 0
    for root, dirs, files in os.walk(skill_dir):
        dirs[:] = [d for d in dirs if d not in ("__pycache__", ".git")]
        rel_root = os.path.relpath(root, skill_dir).replace(os.sep, "/")
        depth = 0 if rel_root == "." else rel_root.count("/") + 1
        if depth > MAX_DEPTH:
            errors.append("Folder %s is %d levels deep; the limit is %d." % (rel_root, depth, MAX_DEPTH))
        for name_ in files:
            count += 1
            rel = name_ if rel_root == "." else rel_root + "/" + name_
            full = os.path.join(root, name_)
            ext = os.path.splitext(name_)[1].lower()
            top = rel.split("/")[0]
            if not ext:
                errors.append("%s has no file extension. Copilot's list has none; rename it "
                              "(for example LICENSE to LICENSE.txt) and keep it out of scripts/." % rel)
            elif ext not in SCRIPT_EXT and ext not in RESOURCE_EXT:
                errors.append("%s: file type %s is not accepted by Copilot." % (rel, ext))
            if top == "scripts" and ext not in SCRIPT_EXT:
                errors.append("%s: only script files may sit under scripts/. Copilot rejects the "
                              "import with \"file %s is not supported in script files\". Move it "
                              "to assets/ or references/." % (rel, ext or "(none)"))
            if top != "scripts" and ext in SCRIPT_EXT:
                warnings.append("%s: a script outside scripts/ may be rejected. Move it to scripts/." % rel)
            if os.path.getsize(full) > MAX_FILE:
                errors.append("%s is over 25 MB." % rel)
            if " " in rel:
                warnings.append("%s has a space in its path. Use hyphens." % rel)
            if ext in SCRIPT_EXT or ext in (".md", ".json", ".txt", ".yaml", ".yml"):
                scan_text(full, rel, ext, skill_dir, errors, warnings)
    if count > MAX_FILES:
        errors.append("The skill has %d files; the limit is %d across all of an agent's skills."
                      % (count, MAX_FILES))


def scan_text(full, rel, ext, skill_dir, errors, warnings):
    try:
        text = open(full, encoding="utf-8-sig").read()
    except (UnicodeDecodeError, OSError):
        warnings.append("%s could not be read as UTF-8 text." % rel)
        return
    is_script = ext in SCRIPT_EXT
    for n, line in enumerate(text.splitlines(), 1):
        where = "%s line %d" % (rel, n)
        if is_script:
            code = line.split("#", 1)[0] if ext == ".py" else line
            for pattern, label in NETWORK_PATTERNS:
                if re.search(pattern, code):
                    errors.append("%s: %s. Copilot scripts have no network and cannot install "
                                  "packages." % (where, label))
            if re.search(r"\bsubprocess\b|\bos\.system\b|child_process", code):
                warnings.append("%s: starts another program. Check it exists in the sandbox." % where)
        else:
            for pattern, label in NETWORK_PATTERNS[4:]:
                if re.search(pattern, line):
                    warnings.append("%s: %s in the instructions. The agent cannot do this." % (where, label))
        for pattern, label in CLAUDE_PATTERNS:
            if re.search(pattern, line):
                warnings.append("%s: %s. Copilot runs its own model and tools; remove or reword." % (where, label))
        if re.search(LOCAL_PATH, line):
            warnings.append("%s: a path from someone's computer. Use relative paths." % where)
        if re.search(SECRET, line, re.I):
            errors.append("%s: looks like a secret. Remove it." % where)
    if ext == ".py":
        for m in re.finditer(r"^\s*(?:import|from)\s+([A-Za-z_][\w]*)", text, re.M):
            mod = m.group(1)
            if mod in STDLIB_HINT or mod in SANDBOX_PY:
                continue
            local = os.path.join(os.path.dirname(full), mod + ".py")
            if os.path.exists(local) or os.path.isdir(os.path.join(os.path.dirname(full), mod)):
                continue
            warnings.append("%s imports \"%s\", which is not in the standard library or the "
                            "packages Microsoft lists for the sandbox." % (rel, mod))
    if ext == ".json":
        try:
            json.loads(text)
        except ValueError as err:
            errors.append("%s is not valid JSON: %s" % (rel, err))


def check_app_package(app_dir, skill_name, errors, warnings):
    for name in ("manifest.json", "declarativeAgent.json", "color.png", "outline.png"):
        if not os.path.isfile(os.path.join(app_dir, name)):
            errors.append("app-package/%s is missing." % name)
            return
    try:
        da = json.load(open(os.path.join(app_dir, "declarativeAgent.json"), encoding="utf-8"))
        app = json.load(open(os.path.join(app_dir, "manifest.json"), encoding="utf-8"))
    except ValueError as err:
        errors.append("app-package JSON does not parse: %s" % err)
        return
    allowed = {"$schema", "version", "id", "name", "description", "instructions", "capabilities",
               "conversation_starters", "actions", "agent_skills", "behavior_overrides",
               "disclaimer", "sensitivity_label", "editorial_answers", "worker_agents",
               "user_overrides"}
    unknown = [k for k in da if k not in allowed]
    if unknown:
        errors.append("declarativeAgent.json has properties the v1.9 schema does not define "
                      "(%s). Any extra property makes the whole manifest invalid." % ", ".join(unknown))
    if da.get("version") != "v1.9":
        errors.append("declarativeAgent.json version must be \"v1.9\" for agent_skills.")
    for key, limit in (("name", MAX_AGENT_NAME), ("description", MAX_AGENT_DESCRIPTION),
                       ("instructions", MAX_INSTRUCTIONS)):
        value = da.get(key, "")
        if not str(value).strip():
            errors.append("declarativeAgent.json %s is empty." % key)
        elif len(value) > limit:
            errors.append("declarativeAgent.json %s is %d characters; the limit is %d."
                          % (key, len(value), limit))
    starters = da.get("conversation_starters", [])
    if len(starters) > MAX_STARTERS:
        errors.append("More than %d conversation starters." % MAX_STARTERS)
    titles = [s.get("title") for s in starters if s.get("title")]
    if len(titles) != len(set(titles)):
        errors.append("Conversation starter titles must be unique.")
    for s in starters:
        if not str(s.get("text", "")).strip():
            errors.append("A conversation starter has no text.")
    skills = da.get("agent_skills", [])
    if len(skills) > MAX_SKILLS:
        errors.append("More than %d skills." % MAX_SKILLS)
    for s in skills:
        folder = s.get("folder", "")
        if set(s) != {"folder"}:
            errors.append("Each agent_skills entry may hold only \"folder\".")
        if "\\" in folder or ".." in folder:
            errors.append("agent_skills folder \"%s\" must use forward slashes and stay inside "
                          "the package." % folder)
    seen = set()
    for cap in da.get("capabilities", []):
        if cap.get("name") in seen:
            errors.append("Capability %s appears twice." % cap.get("name"))
        seen.add(cap.get("name"))
        if cap.get("name") == "EmbeddedKnowledge":
            warnings.append("EmbeddedKnowledge: Microsoft's pages disagree on whether packaged "
                            "files are supported. Prefer SharePoint links.")
    refs = app.get("copilotAgents", {}).get("declarativeAgents", [])
    if len(refs) != 1:
        errors.append("manifest.json must reference exactly one declarative agent.")
    if not re.match(r"^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$", str(app.get("id", ""))):
        errors.append("manifest.json id must be a GUID.")
    if not re.match(r"^\d+\.\d+\.\d+$", str(app.get("version", ""))):
        errors.append("manifest.json version must look like 1.0.0.")
    if len(app.get("name", {}).get("short", "")) > 30:
        errors.append("manifest.json name.short is over 30 characters.")
    if len(app.get("description", {}).get("short", "")) > 80:
        errors.append("manifest.json description.short is over 80 characters.")
    if "example.com" in json.dumps(app.get("developer", {})):
        warnings.append("manifest.json still has placeholder developer URLs (example.com). "
                        "Replace them before an admin upload.")
    for name, size in (("color.png", (192, 192)), ("outline.png", (32, 32))):
        with open(os.path.join(app_dir, name), "rb") as fh:
            head = fh.read(24)
        if head[:8] != b"\x89PNG\r\n\x1a\n":
            errors.append("%s is not a PNG." % name)
        elif struct.unpack(">II", head[16:24]) != size:
            errors.append("%s must be %dx%d pixels." % ((name,) + size))


def run_checks(kit):
    info = read_kit(kit)
    skill_name = info["skill_name"]
    errors, warnings = [], []
    check_skill(os.path.join(kit, "skill", skill_name), skill_name, errors, warnings)
    check_app_package(os.path.join(kit, "app-package"), skill_name, errors, warnings)
    setup = os.path.join(kit, "agent-setup.md")
    if os.path.exists(setup):
        m = re.search(r"\*\*Instructions\*\*.*?```\n(.*?)\n```", open(setup, encoding="utf-8").read(), re.S)
        if m and len(m.group(1)) > MAX_INSTRUCTIONS:
            errors.append("agent-setup.md instructions are over %d characters." % MAX_INSTRUCTIONS)
    return info, errors, warnings


def report(errors, warnings):
    for e in errors:
        print("ERROR   " + e)
    for w in warnings:
        print("WARNING " + w)
    print("%d errors, %d warnings" % (len(errors), len(warnings)))


def cmd_check(args):
    _, errors, warnings = run_checks(os.path.abspath(args.kit))
    report(errors, warnings)
    return 1 if errors else 0


# ------------------------------------------------------------------------ pack

def zip_folder(src, dest, prefix=""):
    """Zip `src` so its contents sit at the zip root (or under prefix), with forward slashes."""
    if os.path.exists(dest):
        os.remove(dest)
    with zipfile.ZipFile(dest, "w", zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(src):
            dirs[:] = sorted(d for d in dirs if d not in ("__pycache__", ".git"))
            for name in sorted(files):
                full = os.path.join(root, name)
                rel = os.path.relpath(full, src).replace(os.sep, "/")
                zf.write(full, (prefix + rel))
    return os.path.getsize(dest)


def cmd_pack(args):
    kit = os.path.abspath(args.kit)
    info, errors, warnings = run_checks(kit)
    report(errors, warnings)
    if errors:
        print("Not packed: fix the errors first.")
        return 1
    if warnings and not args.reviewed_warnings:
        print("Not packed: read each warning, fix or accept it, then pass --reviewed-warnings.")
        return 1
    skill_name = info["skill_name"]
    skill_dir = os.path.join(kit, "skill", skill_name)
    skill_zip = os.path.join(kit, "%s-copilot-skill.zip" % skill_name)
    size = zip_folder(skill_dir, skill_zip)
    if size > MAX_SKILL_ZIP:
        print("ERROR   %s is over 50 MB." % skill_zip)
        return 1
    with zipfile.ZipFile(skill_zip) as zf:
        names = zf.namelist()
    if "SKILL.md" not in names or any("\\" in n for n in names):
        print("ERROR   The skill zip is malformed (SKILL.md must be at the root, forward slashes).")
        return 1

    app_dir = os.path.join(kit, "app-package")
    staged = os.path.join(kit, ".app-stage")
    if os.path.exists(staged):
        shutil.rmtree(staged)
    shutil.copytree(app_dir, staged, ignore=shutil.ignore_patterns("skills"))
    shutil.copytree(skill_dir, os.path.join(staged, "skills", skill_name),
                    ignore=shutil.ignore_patterns("__pycache__", ".git"))
    app_zip = os.path.join(kit, "%s-app-package.zip" % skill_name)
    app_size = zip_folder(staged, app_zip)
    shutil.rmtree(staged)
    if app_size > MAX_APP_PACKAGE:
        print("ERROR   %s is over the 10 MB app package limit." % app_zip)
        return 1
    print("Packed:")
    print("  %s (%d KB)  skill upload, SKILL.md at the zip root" % (skill_zip, size // 1024 + 1))
    print("  %s (%d KB)  declarative agent package" % (app_zip, app_size // 1024 + 1))
    print("Setup sheet: %s" % os.path.join(kit, "agent-setup.md"))
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("new")
    p.add_argument("--spec", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--force", action="store_true")
    p.set_defaults(func=cmd_new)
    p = sub.add_parser("check")
    p.add_argument("kit")
    p.set_defaults(func=cmd_check)
    p = sub.add_parser("pack")
    p.add_argument("kit")
    p.add_argument("--reviewed-warnings", action="store_true")
    p.set_defaults(func=cmd_pack)
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
