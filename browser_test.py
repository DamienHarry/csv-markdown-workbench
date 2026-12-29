"""Optional Playwright checks with in-memory files and no external pages."""

import json
import os
from pathlib import Path
import subprocess

from playwright.sync_api import expect, sync_playwright


BASE = Path(__file__).resolve().parent
URL = "https://csv-table.test/"
APP = (BASE / "index.html").read_bytes()


def example(name):
    return (BASE / "examples" / name).read_bytes().replace(b"\r\n", b"\n")


def cli(source, document, code):
    child = subprocess.run(
        [
            "node", "table.cjs", "examples/" + source, "--rules", "examples/public.json",
            "--document", "examples/" + document, "--check",
        ],
        cwd=BASE, capture_output=True, timeout=10,
    )
    assert child.returncode == code and not child.stderr
    result = json.loads(child.stdout)
    assert result.pop("written") is False
    return result


def check(browser, engine, lang, reports):
    ctx = browser.new_context(
        accept_downloads=True, offline=engine == "chromium", locale=lang,
        viewport={"width": 1280, "height": 980},
    )
    errors = []
    pages = {URL: APP}

    def serve(route):
        if route.request.url in pages:
            return route.fulfill(body=pages[route.request.url], content_type="text/html;charset=utf-8")
        errors.append(route.request.url)
        return route.abort()

    ctx.route("**/*", serve)
    p = ctx.new_page()
    p.on("pageerror", lambda err: errors.append(str(err)))
    p.on("console", lambda m: errors.append(m.text[:160]) if m.type == "error" else None)
    p.set_default_timeout(6000)
    get = p.locator

    def click(selector):
        get(selector).click()

    def state(value):
        expect(get("#verdict")).to_have_attribute("data-state", value)

    def save(selector, name):
        with p.expect_download() as done:
            click(selector)
        d = done.value
        assert d.suggested_filename == name
        return d.path().read_bytes()

    def upload(selector, raw, name="local.csv"):
        if isinstance(raw, str):
            raw = raw.encode()
        mime = {"csv": "text/csv", "md": "text/markdown", "tsv": "text/tab-separated-values",
                "json": "application/json"}[name.rsplit(".", 1)[1]]
        get(selector).set_input_files({"name": name, "mimeType": mime, "buffer": raw})

    def disabled():
        for button in ("#save", "#copy", "#saveRules", "#saveDoc", "#saveBlock", "#saveCounts"):
            expect(get(button)).to_be_disabled()
        assert not get("#preview").text_content() and not get("#output").text_content()

    def blank():
        click("#clear")
        disabled()
        assert not get("#source").input_value() and not get("#fields input").count()

    p.goto(URL)
    state("stale")
    assert get("html").get_attribute("lang") == ("zh-CN" if lang == "zh" else "en")
    if os.getenv("CAPTURE_DOCS") == "1" and engine == "chromium":
        (BASE / "docs").mkdir(exist_ok=True)
        p.screenshot(path=BASE / "docs" / ("review-" + lang + ".png"), full_page=True)
    assert get("#preview tbody tr").count() == 3 and get("#preview th").count() == 3
    expect(get("td.hot")).to_have_text("5")
    expect(get("#which")).to_contain_text("12 → 5")
    expect(get("#which")).to_contain_text("6")
    assert save("#saveDoc", "README.updated.md") == example("published.md")
    assert save("#save", "table.md") == example("public-table.md")
    assert json.loads(save("#saveRules", "rules.json")) == json.loads(example("public.json"))
    block = save("#saveBlock", "table-block.md")
    assert block.startswith(b"<!-- csv-table:workshops start sha256=") and block in example("published.md")
    assert json.loads(save("#saveCounts", "counts.json")) == reports["stale"]
    click("#showCode")
    assert get("#output").is_visible() and get("#output").text_content().encode() == example("public-table.md")
    click("#showPreview")
    click("#lang")
    state("stale")
    click("#lang")

    click("#samplePrivate")
    state("current")
    expect(get("#saveDoc")).to_be_disabled()
    expect(get("td.hot")).to_have_count(0)
    assert json.loads(save("#saveCounts", "counts.json")) == reports["current"]
    click("#sampleManual")
    state("conflict")
    expect(get("#saveDoc")).to_be_disabled()
    expect(get("#saveBlock")).to_be_disabled()
    assert json.loads(save("#saveCounts", "counts.json")) == reports["conflict"]
    click("#sampleMissing")
    state("invalid")
    disabled()
    click("#sampleChange")
    state("stale")

    # The very first file discards the entire sample and applies no sample rules.
    source = "Name\tContacts\tMinutes\nJane\tPRIVATE_1\t30\nWan\tPRIVATE_2\t40"
    upload("#file", source, "PRIVATE_PATH.tsv")
    expect(get("#fields input")).to_have_count(3)
    expect(get("#dropDoc")).to_be_hidden()
    assert get("#tableId").input_value() == "public"
    assert get("#preview th").all_text_contents() == ["Name", "Contacts", "Minutes"]
    # Newly added columns are not auto-selected, even when the old selection was all.
    upload("#file", "Hidden\tContacts\tMinutes\tName\nPRIVATE_NEW\tPRIVATE_3\t50\tA", "v2.tsv")
    expect(get("#fields input")).to_have_count(4)
    assert get("#preview th").all_text_contents() == ["Name", "Contacts", "Minutes"]
    assert "PRIVATE_NEW" not in get("#output").text_content()
    upload("#file", source, "v3.tsv")
    expect(get("#fields input")).to_have_count(3)
    get("#fields input").nth(1).uncheck()
    get("#align").select_option("center")
    click("#convert")
    assert get("#preview th").all_text_contents() == ["Name", "Minutes"]
    assert get("#preview .centerAlign").count() == 6
    click('#fields .isOn:last-child [data-step="-1"]')
    assert get("#preview th").all_text_contents() == ["Minutes", "Name"]
    p.evaluate("""Object.defineProperty(navigator, "clipboard", {
      configurable:true, value:{writeText(t){window.copiedText=t;return Promise.resolve()}}})""")
    click("#copy")
    raw = save("#save", "table.md")
    assert b"PRIVATE" not in raw and b"Contacts" not in raw and b"Wan" in raw
    assert p.evaluate("window.copiedText").encode() == raw
    p.evaluate("""Object.defineProperty(navigator, "clipboard", {configurable:true, value:undefined})""")
    click("#copy")
    expect(get("#output")).to_be_visible()
    assert get("#output").text_content().encode() == raw
    click("#showPreview")
    get("#where").select_option("1")
    disabled()
    get("#equals").fill("PRIVATE_2")
    assert get("#preview tbody tr").count() == 1
    assert get("#preview td").all_text_contents() == ["40", "Wan"]
    get("#sort").select_option("2")
    rule = save("#saveRules", "rules.json")
    assert json.loads(rule)["filter"] == {"column": "Contacts", "equals": "PRIVATE_2"}
    assert json.loads(rule)["key"] == "Minutes"
    assert b"PRIVATE_" not in save("#saveCounts", "counts.json")
    get("#equals").fill("private_2")
    disabled()
    get("#equals").fill("PRIVATE_2")
    get("#tableId").fill("no--")
    disabled()
    get("#tableId").fill("public")
    expect(get("#save")).to_be_enabled()
    click("#raw summary")
    get("#source").fill("Name\tMinutes\tOTHER\nWan\t40\tPRIVATE_TEXT")
    disabled()
    click("#convert")
    state("invalid")
    disabled()
    upload("#file", "Minutes\tContacts\tHidden\tName\n40\tPRIVATE_2\tPRIVATE_4\tWan", "v4.tsv")
    expect(get("#save")).to_be_enabled()
    assert get("#preview td").all_text_contents() == ["40", "Wan"]
    assert "PRIVATE_" not in get("#results").text_content()
    upload("#file", b"\x80", "bad.csv")
    state("invalid")
    disabled()
    upload("#ruleFile", b"{}", "bad.json")
    state("invalid")
    upload("#file", source, "v5.tsv")
    expect(get("#source")).to_have_value(source)
    disabled()
    upload("#ruleFile", rule, "rules.json")
    expect(get("#save")).to_be_enabled()
    assert get("#preview td").all_text_contents() == ["40", "Wan"]
    blank()

    # Reusing saved rules with a new export and a README must agree with Node.
    upload("#ruleFile", example("public.json"), "rules.json")
    expect(get("#tableId")).to_have_value("workshops")
    upload("#file", example("after.csv"))
    expect(get("#save")).to_be_enabled()
    upload("#docFile", example("schedule.md"), "readme.md")
    state("stale")
    assert save("#saveDoc", "README.updated.md") == example("published.md")
    assert "12" not in get("#which").text_content()
    assert json.loads(save("#saveCounts", "counts.json")) == reports["stale"]
    upload("#docFile", example("manual.md"), "manual.md")
    state("conflict")
    expect(get("#saveDoc")).to_be_disabled()
    upload("#docFile", b"# Missing\n", "missing.md")
    state("missing")
    expect(get("#saveDoc")).to_be_disabled()
    upload("#docFile", block + b"\n" + block, "duplicate.md")
    state("invalid")
    expect(get("#saveDoc")).to_be_disabled()
    click("#dropDoc")
    state("none")
    click("#guide summary")
    initial = get("#markers").text_content().replace("\n", "\r\n").encode()
    assert initial == b"<!-- csv-table:workshops start -->\r\n<!-- csv-table:workshops end -->"
    start = b"\xef\xbb\xbf# PRIVATE_HEADER\r\n\r\n"
    end = b"\r\n\r\nPRIVATE_FOOTER"
    upload("#docFile", start + initial + end, "PRIVATE_PATH.md")
    state("empty")
    full = save("#saveDoc", "README.updated.md")
    assert full == start + block.rstrip(b"\n").replace(b"\n", b"\r\n") + end
    assert b"PRIVATE_" not in save("#saveCounts", "counts.json")
    assert "PRIVATE_" not in get("body").inner_text()
    upload("#docFile", full, "checked.md")
    state("current")
    upload("#file", example("after.csv").replace(b",Seats,", b",Capacity,"))
    state("invalid")
    disabled()

    # A long table deliberately includes literal markup and a private field.
    blank()
    rows = [f'{i},PRIVATE_SENSITIVE,"<img src=/pixel> | **user** {i}"' for i in range(1002)]
    expect(get("#source")).to_be_visible()
    get("#source").fill("N,Private,Message\n" + "\n".join(rows), timeout=25_000)
    click("#convert")
    get("#fields input").nth(1).uncheck()
    assert get("#preview tbody tr").count() == 100
    assert get("#preview img,#preview a,#preview strong").count() == 0
    assert get("#trim").is_visible()
    click("#showCode")
    expect(get("#trim")).to_be_visible()
    public = save("#save", "table.md")
    assert b"1001" in public and b"PRIVATE_" not in public and b"<img" not in public
    assert b"&lt;img" in public and len(public) > 20_000
    assert len(get("#output").text_content()) <= 20_001
    assert b"PRIVATE_" not in save("#saveCounts", "counts.json")
    clean = save("#offline", "csv-markdown-workbench.html")
    assert b"PRIVATE_" not in clean
    assert not p.evaluate("localStorage.length || sessionStorage.length")
    # Reopen the exact bytes downloaded during a private session. The original
    # example and CSP must both survive this serialization.
    reopened = URL + "reopened"
    pages[reopened] = clean
    p.goto(reopened)
    state("stale")
    assert "PRIVATE_" not in get("body").text_content()
    assert save("#save", "table.md") == example("public-table.md")
    click("#sampleMissing")
    for width in (320, 356, 390, 540, 681, 768, 850, 851, 960, 1110, 1340):
        p.set_viewport_size({"width": width, "height": 890})
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), width
        p.wait_for_function("""() => document.querySelector('#work').firstElementChild
            .classList.contains('right') === (innerWidth<=850)""")
    p.set_viewport_size({"width": 375, "height": 880})
    click("#sampleChange")
    state("stale")
    click("#jumpInputs")
    expect(get("#inputs")).to_be_focused()
    click("#jumpPreview")
    expect(get("#previewPane")).to_be_focused()

    # A later action wins even if a prior read or checksum is still pending.
    p.evaluate("""() => {
      const read = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = function () {
        if(this.name === 'slow.csv') return new Promise(resolve => {
          window.finishOldRead = () => read.call(this).then(resolve);
        });
        return read.call(this);
      };
    }""")
    upload("#file", "Name,Hidden\nPrivate,PRIVATE_OLD", "slow.csv")
    p.wait_for_function("!!window.finishOldRead")
    disabled()
    upload("#file", "Name,Age\nFinal,30", "quick.csv")
    expect(get("#preview")).to_contain_text("Final")
    p.evaluate("() => window.finishOldRead()")
    assert "PRIVATE_OLD" not in get("#source").input_value()
    assert get("#preview td").all_text_contents() == ["Final", "30"]
    p.evaluate("""() => {
      const original = crypto.subtle.digest.bind(crypto.subtle);
      Object.defineProperty(crypto.subtle, 'digest', {
        configurable: true, value(...args) {
          delete crypto.subtle.digest;
          return new Promise(resolve => {window.resumeDigest = () => original(...args).then(resolve)});
        }
      });
    }""")
    click("#demo")
    p.wait_for_function("!!window.resumeDigest")
    expect(get("#saveDoc")).to_be_disabled()
    click("#sampleManual")
    state("conflict")
    p.evaluate("() => window.resumeDigest()")
    p.evaluate("() => crypto.subtle.digest('SHA-256',new Uint8Array([1]))")
    state("conflict")
    expect(get("#saveDoc")).to_be_disabled()
    blank()
    ctx.close()
    assert not errors, errors
    print(engine, lang, "table, rules, document, privacy, races and offline export OK", flush=True)


def main():
    engine = os.getenv("TEST_ENGINE", "chromium")
    if engine not in ("chromium", "webkit", "firefox"):
        raise ValueError("Unknown engine")
    reports = {
        "stale": cli("after.csv", "schedule.md", 1),
        "current": cli("private-change.csv", "schedule.md", 0),
        "conflict": cli("after.csv", "manual.md", 1),
    }
    with sync_playwright() as pw:
        browser = getattr(pw, engine).launch(executable_path=os.getenv(engine.upper() + "_PATH") or None)
        try:
            for lang in ("en", "zh"):
                check(browser, engine, lang, reports)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
