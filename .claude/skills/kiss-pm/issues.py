#!/usr/bin/env python3
"""kiss-pm: issues as Markdown files in <repo>/issues. Python 3 only, no installs.

  issues.py new <bug|feature|decision> "<title>"   next ID, new file
  issues.py done <ID> [-m "outcome"]               move issue and its pictures to issues/done/
  issues.py reopen <ID>                            move it back
  issues.py list [--all]                           short table
  issues.py renumber <file>                        new ID for an issue file, after two branches took the same one
  issues.py shot <ID> <url> [--letter a]           screenshot of a URL into issues/pics/ (needs Chrome)
  issues.py serve [--port N] [--name WHO]          board at /, one issue at /<ID>

The repo is found by walking up from the current folder to issues/NEXT-ID.
"""
import argparse
import datetime
import json
import mimetypes
import os
import re
import secrets
import shutil
import subprocess
import string
import sys
import tempfile
import threading
import unicodedata
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

TYPES = ["bug", "feature", "decision"]
STATUSES = ["needs-human", "todo", "doing"]  # "done" = the file sits in issues/done/
PRIORITIES = ["high", "mid", "low"]
ID = r"[A-Za-z]{2,4}\d{3,}"
SKILL_DIR = Path(__file__).resolve().parent
FRONT = re.compile(r"\A---[ \t]*\n(.*?)\n?---[ \t]*\n?", re.S)
LOCK = threading.Lock()
BOX = re.compile(r"^(\s*(?:>\s*)*(?:[-*+]|\d+[.)]) +\[)([ xX])(\]\s)(.*)", re.S)  # a "- [ ] task" line
PICTURES = ((b"\x89PNG\r\n\x1a\n", "png"), (b"\xff\xd8\xff", "jpg"), (b"GIF87a", "gif"), (b"GIF89a", "gif"))
MAX_PICTURE = 10_000_000

ROOT = Path.cwd()
ISSUES = ROOT / "issues"
DONE = ISSUES / "done"


# ---------- files ----------

def set_root(arg):
    global ROOT, ISSUES, DONE
    if arg:
        root = Path(arg).resolve()
    else:
        here = Path.cwd().resolve()
        root = next((p for p in [here, *here.parents] if (p / "issues" / "NEXT-ID").is_file()), here)
    ROOT, ISSUES, DONE = root, root / "issues", root / "issues" / "done"


def today():
    return datetime.date.today().isoformat()


def split(text):
    """Return (meta, body). The top block is flat `key: value` lines."""
    meta = {}
    m = FRONT.match(text)
    if not m:
        return meta, text
    for line in m.group(1).splitlines():
        if ":" in line and not line.lstrip().startswith("#"):
            k, v = line.split(":", 1)
            meta[k.strip()] = v.split(" #")[0].strip().strip("\"'")
    return meta, text[m.end():]


def set_meta(text, key, value):
    """Set (or with value None, remove) one line of the top block."""
    m = FRONT.match(text)
    lines = m.group(1).splitlines() if m else []
    rest = text[m.end():] if m else text
    keep = [l for l in lines if not re.match(rf"\s*{re.escape(key)}\s*:", l)]
    if value is not None:
        at = next((i for i, l in enumerate(lines) if re.match(rf"\s*{re.escape(key)}\s*:", l)), None)
        if at is None:
            keep.append(f"{key}: {value}")
        else:
            keep = lines[:]
            keep[at] = f"{key}: {value}"
    return "---\n" + "\n".join(keep) + "\n---\n" + rest


def add_thread(text, line):
    """Put a line at the top of `## Thread` (newest first)."""
    m = re.search(r"^##[ \t]+Thread[ \t]*$", text, re.M)
    if not m:
        return text.rstrip("\n") + "\n\n## Thread\n" + line + "\n"
    after = text[m.end():]
    lead = re.match(r"\n(?:[ \t]*\n)*", after).group(0) or "\n"
    return text[:m.end()] + lead + line + "\n" + after[len(lead):]


def load(path, done):
    text = path.read_text(encoding="utf-8")
    meta, body = split(text)
    iid = re.match(ID, path.name).group(0).upper()
    h1 = re.search(r"^#[ \t]+(.*)$", body, re.M)
    title = h1.group(1).strip() if h1 else path.stem
    title = re.sub(rf"^{iid}\b[\s:.\-–—]*", "", title, flags=re.I) or title
    tail = body[h1.end():] if h1 else body
    tail = re.sub(r"<!--.*?-->", "", tail, flags=re.S)
    para = next((p.strip() for p in re.split(r"\n\s*\n", tail)
                 if p.strip() and not p.strip().startswith(("#", "!", "|", "-", "<"))), "")
    para = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", para).replace("`", "").replace("**", "")
    section = re.search(r"^##[ \t]+Options\b[^\n]*\n(.*?)(?=^##[ \t]|\Z)", body, re.M | re.S)
    status = "done" if done else meta.get("status", "todo")
    return {
        "id": iid, "title": title, "done": done,
        "type": meta.get("type") if meta.get("type") in TYPES else "feature",
        "status": status if status in STATUSES + ["done"] else "todo",
        "priority": meta.get("priority") if meta.get("priority") in PRIORITIES else "mid",
        "picked": meta.get("picked", ""), "created": meta.get("created", ""),
        "closed": meta.get("closed", ""), "summary": " ".join(para.split())[:240],
        "options": len(re.findall(r"^###[ \t]+\S", section.group(1), re.M)) if section else 0,
        "file": path.relative_to(ROOT).as_posix(), "body": body,
    }


def all_issues():
    out = []
    for folder, done in ((ISSUES, False), (DONE, True)):
        if folder.is_dir():
            out += [load(p, done) for p in sorted(folder.glob("*.md")) if re.match(ID, p.name)]
    return out


def find(iid):
    return next((i for i in all_issues() if i["id"] == iid.upper()), None)


def warnings(issues):
    seen, out = {}, []
    for i in issues:
        seen.setdefault(i["id"], []).append(i["file"])
    for iid, files in seen.items():
        if len(files) > 1:
            out.append(f"{iid} is used by {len(files)} files ({', '.join(files)}). "
                       "Give the newer one a new ID: issues.py renumber <file>")
    return out


def public(issue, body=False):
    return {k: v for k, v in issue.items() if body or k != "body"}


# ---------- actions ----------

def take_id():
    """The next free ID. Bumps issues/NEXT-ID past it."""
    counter = ISSUES / "NEXT-ID"
    if not counter.is_file():
        raise ValueError(f"No {counter.relative_to(ROOT)} here. First use in a repo: write a prefix and number "
                         "into it, for example ABC001 (2 to 4 letters, then 3 digits).")
    m = re.fullmatch(r"([A-Za-z]{2,4})(\d{3,})", counter.read_text().strip())
    if not m:
        raise ValueError(f"{counter} must hold one ID like ABC001.")
    prefix, num, width = m.group(1).upper(), int(m.group(2)), len(m.group(2))
    taken = {i["id"] for i in all_issues()}
    while f"{prefix}{num:0{width}d}" in taken:
        num += 1
    counter.write_text(f"{prefix}{num + 1:0{width}d}\n")
    return f"{prefix}{num:0{width}d}"


def new(kind, title, priority="mid", status=None, summary="", who=None):
    title = clean(title, 120)
    if kind not in TYPES or priority not in PRIORITIES or not title:
        raise ValueError("An issue needs a type and a title.")
    iid = take_id()
    plain = unicodedata.normalize("NFKD", title).encode("ascii", "ignore").decode()
    slug = ""
    for word in re.findall(r"[a-z0-9]+", plain.lower()):
        if slug and len(slug) + len(word) > 36:
            break
        slug += ("-" if slug else "") + word
    slug = slug[:40] or "issue"
    status = status or ("needs-human" if kind == "decision" else "todo")
    lead = summary or "<!-- One short paragraph a human gets in 10 seconds. Then whatever helps. -->"
    text = (f"---\ntype: {kind}\nstatus: {status}\npriority: {priority}\ncreated: {today()}\n---\n"
            f"# {iid} {title}\n\n{lead}\n")
    if kind == "decision":
        text += ('\n## Options\n<!-- One "### A: name" per option. Under each: a picture '
                 f"(pics/{iid}-a.png) or a link, and one line of what it costs. -->\n")
    text += "\n## Thread\n" + (f"- {today()} {who}: created on the board.\n" if who else
                               f"<!-- Newest first, one line each: - {today()} Claude: what happened. -->\n")
    path = ISSUES / f"{iid}-{slug}.md"
    path.write_text(text, encoding="utf-8")
    return path


def free_letter(folder, iid):
    """The first of a, b, c ... that no picture of this issue uses yet."""
    used = {p.stem.lower() for p in folder.glob(f"{iid}-*")} if folder.is_dir() else set()
    letters = list(string.ascii_lowercase) + [a + b for a in string.ascii_lowercase for b in string.ascii_lowercase]
    return next(l for l in letters if f"{iid.lower()}-{l}" not in used)


def add_picture(issue, data, who, said=""):
    """A picture pasted or dropped on the issue page: a file in pics/ and one line in the thread."""
    kind = next((ext for magic, ext in PICTURES if data.startswith(magic)), None)
    if not kind and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        kind = "webp"
    if not kind:
        raise ValueError("Not a picture: only PNG, JPEG, GIF and WebP are saved.")
    said = clean(said, 100_000)
    if len(said) > 3000:
        raise ValueError(f"Too long: {len(said)} characters, the limit is 3000. A comment is one short line.")
    path = ROOT / issue["file"]
    pics = path.parent / "pics"
    pics.mkdir(exist_ok=True)
    name = f"{issue['id']}-{free_letter(pics, issue['id'])}.{kind}"   # the server names the file, never the page
    (pics / name).write_bytes(data)
    line = f"- {today()} {who}: {said + ' ' if said else ''}![](pics/{name})"
    path.write_text(add_thread(path.read_text(encoding="utf-8"), line), encoding="utf-8")
    return name


def renumber(arg):
    """Give one issue file a fresh ID: its name, its heading, its own pictures and NEXT-ID."""
    src = next((p for p in (Path(arg), ROOT / arg, ISSUES / arg, DONE / arg) if p.is_file()), None)
    if not src or not re.match(ID, src.name) or src.resolve().parent not in (ISSUES, DONE):
        raise ValueError(f"{arg} is not an issue file in {ISSUES.relative_to(ROOT)}/.")
    src = src.resolve()
    old = re.match(ID, src.name).group(0)
    iid = take_id()
    text = src.read_text(encoding="utf-8")
    text = re.sub(rf"^(#[ \t]+){old}\b", rf"\g<1>{iid}", text, count=1, flags=re.M | re.I)
    others = "".join(p.read_text(encoding="utf-8") for p in src.parent.glob("*.md")
                     if p != src and p.name.upper().startswith(old.upper()))
    pics = src.parent / "pics"
    shown = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    for pic in sorted(pics.glob("*")) if pics.is_dir() else []:
        if not re.match(rf"{old}(?!\d)", pic.name, re.I) or f"pics/{pic.name}" not in shown:
            continue                                   # not a picture this file shows
        to = iid + pic.name[len(old):]
        if f"pics/{pic.name}" in others:
            shutil.copy2(pic, pics / to)                 # the other issue with the old ID shows it too
        else:
            pic.rename(pics / to)
        text = text.replace(f"pics/{pic.name}", f"pics/{to}")
    why = ", renumbered because another issue has that ID." if others else "."
    text = add_thread(text, f"- {today()} Claude: was {old.upper()}{why}")
    dst = src.with_name(iid + src.name[len(old):])
    dst.write_text(text, encoding="utf-8")
    src.unlink()
    return dst


def find_chrome():
    names = ["Google Chrome", "Chromium", "Microsoft Edge", "Brave Browser"]
    found = [os.environ.get("CHROME")]
    found += [f"/Applications/{n}.app/Contents/MacOS/{n}" for n in names]
    found += [shutil.which(n) for n in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser",
                                        "chrome", "msedge", "microsoft-edge", "brave-browser")]
    return next((f for f in found if f and Path(f).is_file()), None)


def shot(iid, url, letter=None, size="1280x800", wait=2000):
    """Screenshot of a URL into the issue's pics folder, taken by headless Chrome with a throwaway profile."""
    issue = find(iid)
    if not issue:
        raise ValueError(f"No issue {iid}.")
    if not re.match(r"https?://", url):
        raise ValueError("Give a full URL, for example http://localhost:5173/settings")
    if not re.fullmatch(r"\d{2,5}x\d{2,5}", size) or not re.fullmatch(r"[a-z]{1,2}", letter or "a"):
        raise ValueError("--size looks like 1280x800, --letter like a.")
    chrome = find_chrome()
    if not chrome:
        raise ValueError("No Chrome, Chromium, Edge or Brave found. Set CHROME to the browser's program, "
                         "or take the picture in the Browser pane (see SKILL.md).")
    pics = (ROOT / issue["file"]).parent / "pics"
    pics.mkdir(exist_ok=True)
    out = pics / f"{issue['id']}-{letter or free_letter(pics, issue['id'])}.png"
    before = out.stat().st_mtime_ns if out.exists() else None
    with tempfile.TemporaryDirectory() as profile:
        cmd = [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
               "--no-default-browser-check", f"--user-data-dir={profile}", f"--window-size={size.replace('x', ',')}",
               f"--virtual-time-budget={wait}", f"--screenshot={out}", url]
        try:
            run = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
        except subprocess.TimeoutExpired:
            raise ValueError("The browser took more than 90 seconds. Is the URL reachable?")
    if not out.exists() or out.stat().st_mtime_ns == before:
        raise ValueError("The browser wrote no picture. " + (run.stderr.strip().splitlines() or [""])[-1])
    return out


def move(issue, to_done, status="todo", who=None, note=""):
    src = ROOT / issue["file"]
    if issue["done"] == to_done:
        return src
    text = src.read_text(encoding="utf-8")
    text = set_meta(text, "status", "done" if to_done else status)
    text = set_meta(text, "closed", today() if to_done else None)
    if who:
        text = add_thread(text, f"- {today()} {who}: {'resolved' if to_done else 'reopened'}.{' ' + note if note else ''}")
    here, there = (ISSUES, DONE) if to_done else (DONE, ISSUES)
    (there / "pics").mkdir(parents=True, exist_ok=True)
    dst = there / src.name
    dst.write_text(text, encoding="utf-8")
    src.unlink()
    if (here / "pics").is_dir():
        for pic in (here / "pics").iterdir():
            if re.match(rf"{issue['id']}(?!\d)", pic.name, re.I):
                shutil.move(str(pic), str(there / "pics" / pic.name))
    return dst


def clean(value, limit):
    return " ".join(re.sub(r"[\x00-\x1f\x7f]", " ", str(value or "")).split())[:limit]


def letters(text):
    """Only the letters and digits of a line: the same for the Markdown source and for what the page shows."""
    return re.sub(r"[\W_]", "", re.sub(r"\]\([^)]*\)", "", text)).lower()


def act(issue, d, who):
    """One click from the page. Raises ValueError on a bad request."""
    action = d.get("action")
    path = ROOT / issue["file"]
    text = path.read_text(encoding="utf-8")
    if action == "done":
        move(issue, True, who=who)
    elif action == "reopen":
        move(issue, False, who=who)
    elif action == "set":
        field, value = d.get("field"), d.get("value")
        if field == "status" and value == "done":
            move(issue, True, who=who)
        elif field == "status" and value in STATUSES:
            if issue["done"]:
                move(issue, False, status=value, who=who)
            else:
                path.write_text(set_meta(text, "status", value), encoding="utf-8")
        elif (field == "type" and value in TYPES) or (field == "priority" and value in PRIORITIES):
            path.write_text(set_meta(text, field, value), encoding="utf-8")
        else:
            raise ValueError(f"cannot set {field} to {value}")
    elif action == "pick":
        option, label = clean(d.get("option"), 60), clean(d.get("label"), 120)
        if not option:
            raise ValueError("no option given")
        if option == issue["picked"]:
            return
        text = set_meta(text, "picked", option)
        if issue["status"] == "needs-human":
            text = set_meta(text, "status", "todo")
        extra = f" ({label})" if label and label != option else ""
        path.write_text(add_thread(text, f"- {today()} {who}: picked {option}{extra}."), encoding="utf-8")
    elif action == "comment":
        said = clean(d.get("text"), 100_000)
        if not said:
            raise ValueError("empty comment")
        if len(said) > 3000:
            raise ValueError(f"Too long: {len(said)} characters, the limit is 3000. A comment is one short line.")
        line = f"- {today()} {who}: {said}"
        if f"\n{line}\n" not in text + "\n":  # a double click must not save it twice
            path.write_text(add_thread(text, line), encoding="utf-8")
    elif action == "check":
        path.write_text(tick(text, d.get("index"), bool(d.get("checked")), str(d.get("text") or "")), encoding="utf-8")
    else:
        raise ValueError(f"unknown action {action}")


def tick(text, index, checked, shown=""):
    """Tick the box the human clicked: the index-th "- [ ]" line, which must also read like what the page showed.
    The page counts boxes the way its Markdown drawer does. If the two counts differ, the words decide."""
    m = FRONT.match(text)
    at = m.end() if m else 0
    head, lines = text[:at], text[at:].splitlines(keepends=True)
    hidden = [c.span() for c in re.finditer(r"<!--.*?-->", text, re.S)]   # the page does not draw comments
    fence, boxes = None, []
    for n, line in enumerate(lines):
        mark = re.match(r" {0,3}(`{3,}|~{3,})(.*)", line, re.S)
        if fence:
            if mark and mark.group(1).startswith(fence) and not mark.group(2).strip():
                fence = None
        elif mark:
            fence = mark.group(1)
        elif BOX.match(line) and not any(a <= at < b for a, b in hidden):
            boxes.append(n)
        at += len(line)
    want = letters(shown)
    same = [n for n in boxes if letters(BOX.match(lines[n]).group(4)) == want]
    ok = isinstance(index, int) and not isinstance(index, bool) and 0 <= index < len(boxes)
    if ok and boxes[index] in same:
        n = boxes[index]
    elif len(same) == 1:
        n = same[0]
    else:
        raise ValueError("Cannot tell which line of the file that box is. Change it in the file.")
    lines[n] = BOX.sub(lambda b: b.group(1) + ("x" if checked else " ") + b.group(3) + b.group(4), lines[n])
    return head + "".join(lines)


# ---------- commands ----------

def cmd_list(show_all):
    issues = all_issues()
    for w in warnings(issues):
        print("WARNING:", w)
    if not issues:
        print("No issues yet.")
    for key, label in (("needs-human", "NEEDS YOU"), ("todo", "TODO"), ("doing", "DOING"), ("done", "DONE")):
        rows = [i for i in issues if i["status"] == key]
        if key == "done" and not show_all:
            if rows:
                print(f"DONE ({len(rows)})  add --all to list them")
            continue
        if not rows:
            continue
        rows.sort(key=lambda i: (PRIORITIES.index(i["priority"]), i["id"]))
        print(f"{label} ({len(rows)})")
        for i in rows:
            picked = f"  [picked {i['picked']}]" if i["picked"] else ""
            print(f"  {i['id']}  {i['type']:<8}  {i['priority']:<4}  {i['title']}{picked}")


class Handler(BaseHTTPRequestHandler):
    server_version = "kiss-pm"
    who = "Human"

    def log_message(self, fmt, *args):
        if self.command == "POST":
            sys.stderr.write("%s %s\n" % (self.command, self.path))

    def reply(self, code, body, ctype="text/plain; charset=utf-8", headers=None):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def as_json(self, obj, code=200):
        self.reply(code, json.dumps(obj), "application/json; charset=utf-8")

    def page(self, name, code=200):
        """A kiss-pm page. Only its own scripts may run, whatever HTML an issue's Markdown holds."""
        nonce = secrets.token_urlsafe(16)
        html = (SKILL_DIR / name).read_text(encoding="utf-8").replace("<script", f'<script nonce="{nonce}"')
        csp = (f"default-src 'self'; script-src 'nonce-{nonce}'; style-src 'self' 'unsafe-inline'; "
               "img-src * data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'")
        self.reply(code, html, "text/html; charset=utf-8", {"Content-Security-Policy": csp})

    def missing(self):
        self.reply(404, '<!doctype html><meta charset="utf-8"><title>Not found</title>'
                   '<link rel="stylesheet" href="/_kiss/kiss.css"><header><a href="/">← Board</a></header>'
                   '<div id="note">Nothing at this address.</div>', "text/html; charset=utf-8")

    def local(self):
        """Only this machine: stops other web pages from reaching the server by a made-up host name."""
        host = re.sub(r":\d+$", "", self.headers.get("Host") or "")
        return host in ("localhost", "127.0.0.1", "[::1]") or host.endswith(".localhost")

    def do_GET(self):
        if not self.local():
            return self.reply(403, "local only")
        url = urlparse(self.path)
        path = unquote(url.path).rstrip("/") or "/"
        if path == "/":
            return self.page("board.html")
        if path == "/api/issues":
            issues = all_issues()
            return self.as_json({"repo": ROOT.name, "issues": [public(i) for i in issues],
                                 "warnings": warnings(issues), "ready": (ISSUES / "NEXT-ID").is_file()})
        m = re.fullmatch(rf"/api/issue/({ID})", path)
        if m:
            issue = find(m.group(1))
            if not issue:
                return self.as_json({"error": f"No issue {m.group(1).upper()}"}, 404)
            return self.as_json({**public(issue, body=True), "repo": ROOT.name})
        if path.startswith("/_kiss/"):
            name = path[len("/_kiss/"):]
            if name in ("kiss.css", "kiss.js", "marked.min.js"):
                ctype = "text/css" if name.endswith(".css") else "text/javascript"
                return self.reply(200, (SKILL_DIR / name).read_bytes(), ctype + "; charset=utf-8")
            return self.reply(404, "not found")
        m = re.fullmatch(rf"/(?:issues/(?:done/)?)?({ID})(?:-[^/]*\.md)?", path)
        if m:
            issue = find(m.group(1))
            if not issue:
                return self.page("issue.html", 404)
            want = "/issues/" + ("done/" if issue["done"] else "") + issue["id"]
            if path != want:
                return self.reply(302, "", headers={"Location": want})
            return self.page("issue.html")
        # Any other file of the repo, read only. Hidden files and folders are never served.
        parts = path.strip("/").split("/")
        if any(p == "" or p.startswith(".") for p in parts):
            return self.missing()
        f = (ROOT / "/".join(parts)).resolve()
        if ROOT not in f.parents or not f.is_file():
            return self.missing()
        if f.suffix.lower() == ".md" and "raw" not in url.query:
            return self.page("issue.html")
        ctype = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
        if f.suffix.lower() == ".md":
            ctype = "text/plain"
        if ctype.startswith("text/"):
            ctype += "; charset=utf-8"
        self.reply(200, f.read_bytes(), ctype)

    do_HEAD = do_GET

    def do_POST(self):
        origin = self.headers.get("Origin")
        if not self.local() or (origin and urlparse(origin).netloc != self.headers.get("Host")):
            return self.reply(403, "local only")
        url = urlparse(self.path)
        m = re.fullmatch(rf"/api/issue/({ID})(/pic)?", url.path)
        picture = bool(m and m.group(2))
        try:
            size = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            return self.reply(400, "bad request")
        if picture and size > MAX_PICTURE:
            return self.as_json({"error": f"Too big: a picture can be {MAX_PICTURE // 1_000_000} MB at most."}, 400)
        if not (m or url.path == "/api/new") or size > (MAX_PICTURE if picture else 100_000):
            return self.reply(400, "bad request")
        try:
            raw = self.rfile.read(size)
            with LOCK:
                if not m:
                    d = json.loads(raw or b"{}")
                    path = new(d.get("type"), d.get("title"), d.get("priority") or "mid",
                               summary=clean(d.get("summary"), 2000), who=self.who)
                    return self.as_json(public(find(re.match(ID, path.name).group(0))))
                issue = find(m.group(1))
                if not issue:
                    return self.as_json({"error": "no such issue"}, 404)
                if picture:
                    add_picture(issue, raw, self.who, (parse_qs(url.query).get("text") or [""])[0])
                else:
                    act(issue, json.loads(raw or b"{}"), self.who)
                return self.as_json(public(find(m.group(1)), body=True))
        except (ValueError, AttributeError, TypeError) as e:
            return self.as_json({"error": str(e)}, 400)


def git_name():
    try:
        out = subprocess.run(["git", "config", "user.name"], cwd=ROOT, capture_output=True, text=True).stdout
        return out.split()[0] if out.split() else "Human"
    except OSError:
        return "Human"


def cmd_serve(port, name):
    Handler.who = name or git_name()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    except OSError as e:
        sys.exit(f"Cannot use port {port}: {e}. Try --port with another number.")
    print(f"kiss-pm board for {ROOT.name}: http://localhost:{port}/   (Ctrl+C stops it)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--root", help="repo folder (default: found from the current folder)")
    sub = p.add_subparsers(dest="cmd", required=True)
    n = sub.add_parser("new", help="create an issue")
    n.add_argument("type", choices=TYPES)
    n.add_argument("title")
    n.add_argument("--priority", choices=PRIORITIES, default="mid")
    n.add_argument("--status", choices=STATUSES)
    for name in ("done", "reopen"):
        c = sub.add_parser(name, help=f"{name} an issue")
        c.add_argument("id")
        c.add_argument("-m", "--note", default="", help="one line for the thread, e.g. the outcome")
    sub.add_parser("list", help="short table").add_argument("--all", action="store_true")
    r = sub.add_parser("renumber", help="give an issue file a new ID (two branches took the same one)")
    r.add_argument("file", help="the newer of the two files, e.g. issues/ABC012-short-name.md")
    h = sub.add_parser("shot", help="screenshot of a URL into issues/pics/ (headless Chrome, throwaway profile)")
    h.add_argument("id")
    h.add_argument("url", help="full URL; it shows what a plain visit shows, no clicks")
    h.add_argument("--letter", help="a, b, c ... (default: the next free one; a used one is replaced)")
    h.add_argument("--size", default="1280x800", help="window size (default 1280x800)")
    h.add_argument("--wait", type=int, default=2000, help="milliseconds the page gets to settle (default 2000)")
    s = sub.add_parser("serve", help="board and issue pages")
    s.add_argument("--port", type=int, default=int(os.environ.get("PORT") or 4747))
    s.add_argument("--name", help="who signs clicks made on the page (default: first word of git user.name)")
    a = p.parse_args()
    set_root(a.root)

    try:
        run(a)
    except ValueError as e:
        sys.exit(str(e))


def run(a):
    if a.cmd == "new":
        print(new(a.type, a.title, a.priority, a.status).relative_to(ROOT))
    elif a.cmd == "renumber":
        print(renumber(a.file).relative_to(ROOT))
    elif a.cmd == "shot":
        out = shot(a.id, a.url, a.letter, a.size, a.wait)
        print(f"{out.relative_to(ROOT)}\nIn the issue: ![](pics/{out.name})")
    elif a.cmd in ("done", "reopen"):
        issue = find(a.id)
        if not issue:
            sys.exit(f"No issue {a.id}.")
        if issue["done"] == (a.cmd == "done"):
            sys.exit(f"{issue['id']} is already {'done' if issue['done'] else 'open'}: {issue['file']}")
        print(move(issue, a.cmd == "done", who="Claude" if a.note else None, note=a.note).relative_to(ROOT))
    elif a.cmd == "list":
        cmd_list(a.all)
    elif a.cmd == "serve":
        cmd_serve(a.port, a.name)


if __name__ == "__main__":
    main()
