"""Converts doc-src/faq.md, doc-src/changelog.md and doc-src/roadmap.md into pages in the docs style (public/doc/*.html).

Usage, from the repo root:
    python3 doc-src/md2doc.py doc-src/faq.md public/doc/faq.html faq
    python3 doc-src/md2doc.py doc-src/changelog.md public/doc/changelog.html changelog
    python3 doc-src/md2doc.py doc-src/roadmap.md public/doc/roadmap.html roadmap

Supports what these files use: ## / ### headings, paragraphs, "-" lists (2 spaces per level),
"> " notes, **bold**, `code` and [links](url). The nav must match the other /doc pages.
"""
import html, re, sys

NAV = [("/doc/", "Overview"), ("/doc/web-tools.html", "Web tools"), ("/doc/messages.html", "Building messages"),
       ("/doc/mcp.html", "AI assistants (MCP)"), ("/doc/api.html", "API reference"),
       ("/doc/faq.html", "FAQ"), ("/doc/changelog.html", "What's new"), ("/doc/roadmap.html", "Roadmap")]

def slug(t):
    t = re.sub(r"[`*?]", "", t.lower())
    return re.sub(r"^-|-$", "", re.sub(r"[^a-z0-9]+", "-", t))

def fix_href(h):
    h = re.sub(r"^https://(v2x\.tools|tools\.asn1click\.com)/doc/", "/doc/", h)  # same-site links stay relative
    h = re.sub(r"^\./changelog", "/doc/changelog.html", h)
    h = re.sub(r"^\./faq", "/doc/faq.html", h)
    h = re.sub(r"^\./roadmap", "/doc/roadmap.html", h)
    return h

def inline(t):
    out, last = [], 0
    for m in re.finditer(r"(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\([^)\s]+\))", t):
        out.append(html.escape(t[last:m.start()], quote=False))
        tok = m.group(0)
        if tok.startswith("`"):
            out.append("<code>" + html.escape(tok[1:-1], quote=False) + "</code>")
        elif tok.startswith("**"):
            out.append("<strong>" + inline(tok[2:-2]) + "</strong>")
        else:
            label, href = re.match(r"^\[([^\]]+)\]\(([^)\s]+)\)$", tok).groups()
            out.append(f'<a href="{html.escape(fix_href(href))}">{inline(label)}</a>')
        last = m.end()
    out.append(html.escape(t[last:], quote=False))
    return "".join(out)

def ul(lines, ind="    "):
    # nested "-" lists, 2 spaces per level
    items = []
    stack = [(-1, items)]
    for l in lines:
        m = re.match(r"^(\s*)- (.*)$", l)
        if not m:
            stack[-1][1][-1][0] += " " + l.strip(); continue
        d = len(m.group(1))
        while len(stack) > 1 and d <= stack[-1][0]: stack.pop()
        it = [m.group(2), []]
        stack[-1][1].append(it); stack.append((d, it[1]))
    def render(its, pad):
        s = pad + "<ul>\n"
        for text, kids in its:
            s += pad + "    <li>" + inline(text)
            s += ("\n" + render(kids, pad + "        ") + pad + "    </li>\n") if kids else "</li>\n"
        return s + pad + "</ul>\n"
    return render(items, ind)

# roadmap: an "I'm interested" box after each feature (### heading + its paragraph). The click is an Umami event;
# the email goes to the hub (POST /api/roadmap/interest). No counter is shown.
def interest(feature):
    return f"""    <div class="interest" data-feature="{feature}">
        <button type="button" class="interest-btn">I'm interested</button>
        <form class="interest-form" hidden><input type="email" required maxlength="254" placeholder="you@company.com" aria-label="Email"><button type="submit">Tell me when it ships</button></form>
        <span class="interest-msg" role="status"></span>
    </div>"""

ROADMAP_CSS = """
    <style>
        .interest { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: -4px 0 20px; font-size: 0.85rem; }
        .interest button { font: inherit; cursor: pointer; border-radius: 6px; padding: 5px 12px; border: 1px solid #2563eb; background: #1e2a4a; color: #93c5fd; }
        .interest button:hover { background: #24345c; }
        .interest-btn.done { border-color: #16a34a; background: #14302a; color: #4ade80; cursor: default; }
        .interest-form { display: flex; flex-wrap: wrap; gap: 8px; }
        .interest-form[hidden] { display: none; }
        .interest input { font: inherit; padding: 5px 10px; border-radius: 6px; border: 1px solid #2d3748; background: #161b27; color: #e2e8f0; min-width: 220px; }
        .interest-msg { color: #94a3b8; }
    </style>"""

ROADMAP_JS = """
<script>
(function () {
    function track(name, data) { try { if (window.umami) window.umami.track(name, data); } catch (e) {} }
    function seen(f) { try { return localStorage.getItem("roadmap-interest:" + f) === "1"; } catch (e) { return false; } }
    function remember(f) { try { localStorage.setItem("roadmap-interest:" + f, "1"); } catch (e) {} }
    document.querySelectorAll(".interest").forEach(function (box) {
        var f = box.dataset.feature, btn = box.querySelector(".interest-btn"),
            form = box.querySelector(".interest-form"), msg = box.querySelector(".interest-msg");
        function mark() { btn.textContent = "Interested \u2713"; btn.classList.add("done"); }
        if (seen(f)) mark();
        btn.addEventListener("click", function () {
            if (!btn.classList.contains("done")) { track("roadmap_interest", { feature: f }); remember(f); mark(); }
            form.hidden = false;
            form.querySelector("input").focus();
        });
        form.addEventListener("submit", function (ev) {
            ev.preventDefault();
            var email = form.querySelector("input").value.trim();
            msg.textContent = "Sending\u2026";
            fetch("/api/roadmap/interest", { method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ feature: f, email: email }) })
                .then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { return { ok: r.ok, b: b }; }); })
                .then(function (res) {
                    if (res.ok) { form.hidden = true; msg.textContent = "Thanks! We'll email you when it ships."; track("roadmap_notify", { feature: f }); }
                    else msg.textContent = res.b.error || "Something went wrong. Please try again.";
                })
                .catch(function () { msg.textContent = "Something went wrong. Please try again."; });
        });
    });
})();
</script>"""

def convert(md, title, subtitle, active, description, toc, roadmap=False):
    md = re.sub(r"<!--[\s\S]*?-->", "", md)
    md = re.sub(r"^(#{1,4} .*)$", r"\n\1\n", md, flags=re.M)
    blocks = [b.strip("\n") for b in re.split(r"\n\s*\n", md) if b.strip()]
    body, heads = [], []
    pending = None   # roadmap: the feature whose box goes after its paragraph
    for b in blocks:
        lines = b.split("\n")
        h = re.match(r"^(#{1,4}) (.*)$", lines[0])
        if h and len(lines) == 1:
            lvl, t = len(h.group(1)), h.group(2)
            if lvl == 1: continue
            if pending: body.append(interest(pending))
            pending = slug(t) if roadmap and lvl == 3 else None
            heads.append((lvl, t, slug(t)))
            body.append(f'    <h{lvl} id="{slug(t)}">{inline(t)}</h{lvl}>')
        elif all(l.startswith(">") for l in lines):
            body.append('    <div class="note">' + inline(" ".join(re.sub(r"^>\s?", "", l) for l in lines)) + "</div>")
        elif re.match(r"^\s*- ", lines[0]):
            body.append(ul(lines).rstrip("\n"))
        else:
            body.append("    <p>" + inline(" ".join(lines)) + "</p>")
            if pending:
                body.append(interest(pending)); pending = None
    # the first paragraph (intro) goes above the index
    intro = ""
    if toc and body and body[0].startswith("    <p>"):
        intro = body.pop(0) + "\n\n"
    nav = " ".join(f'<a href="{h}"' + (' class="active"' if h == active else "") + f">{n}</a>" for h, n in NAV)
    toc_html = ""
    if toc:
        parts = []
        for lvl, t, i in heads:
            if lvl == 2: parts.append(f'        <h4><a href="#{i}">{inline(t)}</a></h4>')
            else: parts.append(f'        <a href="#{i}">{inline(t)}</a>')
        toc_html = '    <div class="toc faq-toc">\n' + "\n".join(parts) + "\n    </div>\n\n"
    extra_css = ("\n    <style>.faq-toc h4:first-child { margin-top: 0; } .faq-toc a { display: block; margin: 2px 0; } .faq-toc h4 a { color: #94a3b8; }</style>"
                 if toc else "") + (ROADMAP_CSS if roadmap else "")
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{html.escape(title)} — asn1click docs</title>
    <meta name="description" content="{html.escape(description)}">
    <link rel="icon" type="image/x-icon" href="/images/favicon.ico">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Montserrat:wght@600;700&family=Roboto+Mono:wght@400;500&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="/doc/doc.css">{extra_css}
    <script defer src="https://cloud.umami.is/script.js" data-exclude-hash="true" data-domains="asn1click.com,tools.asn1click.com,app.asn1click.com,asn1click.de" data-website-id="18b30b9d-90d2-4f01-9668-36985baa91c3"></script>
</head>
<body>
<div class="container">
    <div class="wordmark">asn1click <span>docs</span></div>
    <div class="subtitle">{html.escape(subtitle)}</div>
    <nav class="nav">{nav}</nav>

""" + intro + toc_html + "\n\n".join(body) + """

    <footer>
        asn1click — <a href="/">Web tools</a> · <a href="https://asn1click.com">asn1click.com</a> · a product of <a href="https://v2xnow.de">v2xnow.de</a> · <a href="/doc/privacy.html">Privacy</a> · Hosted in the EU.
    </footer>
</div>""" + (ROADMAP_JS if roadmap else "") + """
</body>
</html>
"""

if __name__ == "__main__":
    src, out, kind = sys.argv[1], sys.argv[2], sys.argv[3]
    md = open(src, encoding="utf-8").read()
    if kind == "faq":
        page = convert(md, "FAQ", "Questions and answers", "/doc/faq.html",
                       "asn1click FAQ: privacy, supported ETSI messages, SAE J2735 vs ETSI DSRC, encodings (UPER, JER, XER), asn1c/Vanetza compatibility and known limitations.", True)
    elif kind == "roadmap":
        page = convert(md, "Roadmap", "What we are building next", "/doc/roadmap.html",
                       "asn1click roadmap: private AI chat, saved chats, AI provider choice, scenarios and PCAP, full captured packets, SAE J2735 and 3GPP.", False, roadmap=True)
    else:
        page = convert(md, "What's new", "Changes to asn1click: web tools, API and MCP", "/doc/changelog.html",
                       "asn1click changelog: new ETSI message versions, encoding fixes, JER/XER changes and new API and MCP features.", False)
    open(out, "w", encoding="utf-8").write(page)
