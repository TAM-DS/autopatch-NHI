"""Exercise the shipped files from disk using real Chromium controls and downloads."""
import json
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def exercise(page, tmp):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith("http") else None)
    page.set_default_timeout(5000)
    page.goto((ROOT / "demo/index.html").as_uri())
    get = page.locator
    click = page.click
    select = page.select_option
    tabs = get("#scenarios button")

    def check(verdict, output=None):
        assert get("#decision").inner_text() == verdict
        if output is not None:
            assert get("#output").inner_text() == output

    def save(n):
        click("#save")
        page.wait_for_function("n => document.querySelector('#count').textContent === String(n)", arg=n)

    check("BLOCK", "Report B withheld")
    click("#trail")
    assert get("#json").is_disabled()
    page.keyboard.press("Escape")
    save(1)
    click("#toggle")
    check("RELEASE", "77 of 119 households reached")
    save(2)
    click("#alternative")
    check("BLOCK")
    click("#alternative")
    check("RELEASE")
    assert get("#omit").input_value() == "10"
    click("#plus")
    check("RELEASE")
    select("#history", "prior")
    check("BLOCK")
    click("#minus")
    check("RELEASE")
    select("#history", "missing")
    check("REVIEW")
    click("#reset")
    get("#omit").press("End")
    assert get("#plus").is_disabled()
    get("#omit").press("Home")
    assert get("#minus").is_disabled()
    click("#help")
    click("#try-history")
    assert get("#omit").input_value() == "11"
    check("BLOCK")
    tabs.nth(1).click()
    check("RESTRICT", "78 of 120 households reached")
    select("#request", "identity")
    check("BLOCK", "No tool output")
    select("#grant", "missing")
    check("REVIEW")
    save(3)
    tabs.nth(2).click()
    check("BLOCK", "Report withheld")
    select("#account", "south")
    check("RELEASE")
    select("#target", "both")
    check("BLOCK")
    tabs.nth(3).click()
    check("RESTRICT", "117 eligible records")
    select("#rebuild", "no")
    check("BLOCK")
    select("#copy", "fresh")
    check("RELEASE", "117 eligible records")
    save(4)
    tabs.nth(4).click()
    get("input[type=checkbox]").last.check()
    check("RESTRICT", "Campaign, Impressions")
    save(5)
    click("#toggle")
    check("RELEASE", "Campaign, Impressions, Household ID, Email, Device ID")
    click("#toggle")
    select("#destination", "external")
    check("BLOCK", "Export withheld")
    click("#trail")
    assert "5 verified" in get("#verify-state").inner_text()
    for button in ("json", "markdown"):
        with page.expect_download() as event:
            click("#" + button)
        event.value.save_as(tmp / event.value.suggested_filename)
    file = tmp / "glasshouse-audit.json"
    receipts = json.loads(file.read_text(encoding="utf8"))
    head = receipts[-1]["digest"]
    assert head in (tmp / "glasshouse-audit.md").read_text(encoding="utf8")
    assert [r["decision"] for r in receipts] == ["BLOCK", "RELEASE", "REVIEW", "RELEASE", "RESTRICT"]
    cmd = ["node", str(ROOT / "verify.js"), str(file), head]
    subprocess.run(cmd, check=True)
    file.write_text(json.dumps(receipts[:-1]), encoding="utf8")
    assert subprocess.run(cmd, capture_output=True).returncode != 0
    page.keyboard.press("Escape")
    for width in (320, 375, 390, 768, 820, 821, 1024, 1280, 1440):
        page.set_viewport_size(dict(width=width, height=820))
        for i in range(5):
            tabs.nth(i).click()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, i)
            assert page.evaluate("""() => {
                const ids = [...document.querySelectorAll('[id]')].map(e=>e.id);
                return new Set(ids).size === ids.length;
            }""")
    page.reload()
    assert get("#count").inner_text() == "0"
    check("BLOCK")
    assert not errors, errors
    print("Passed all five scenarios, 45 layout checks, downloads, replay and truncation detection.")


if __name__ == "__main__":
    with sync_playwright() as app, TemporaryDirectory() as directory:
        browser = app.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))
        try:
            exercise(browser.new_page(), Path(directory))
        finally:
            browser.close()
