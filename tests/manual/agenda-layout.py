from datetime import datetime
from pathlib import Path
from subprocess import Popen, PIPE
from playwright.sync_api import sync_playwright

# Starts only the fictitious preview. An ephemeral port avoids existing servers.
root = Path(__file__).resolve().parents[2]
server = Popen(["node", "tests/manual/agenda-preview.js", "--random-port"],
               cwd=root, stdout=PIPE, text=True)
try:
    base = server.stdout.readline().strip().split("http://localhost:")[-1]
    url = "http://127.0.0.1:" + base
    with sync_playwright() as playwright:
        for engine in (playwright.chromium, playwright.webkit):
            options = {"channel": "chrome"} if engine.name == "chromium" else {}
            with engine.launch(**options) as browser:
                for width in (320, 390, 430, 1280, 1366):
                    page = browser.new_page(viewport={"width": width, "height": 844},
                                            has_touch=width < 500, is_mobile=width < 500)
                    page.set_default_timeout(8000)
                    page.clock.set_fixed_time(datetime.fromisoformat("2026-12-20T14:30:00+00:00"))
                    for role, expected in (("owner", 3), ("staff", 1)):
                        page.goto(url + "&role=" + role)
                        page.locator(".appointment").first.wait_for()
                        assert page.locator(".appointment").count() == expected
                        assert page.locator(".is-next .booking-status").inner_text() == "Confirmada"
                        assert page.locator(".agenda-nav").is_visible() == (role == "owner")
                        date = page.locator("#agenda-date").bounding_box()
                        refresh = page.locator("#refresh-bookings").bounding_box()
                        assert date["x"] + date["width"] <= refresh["x"] or date["y"] + date["height"] <= refresh["y"]
                        assert refresh["height"] >= 44
                        assert page.locator(".is-next h3").inner_text() == "Lia Martins"
                        assert page.locator("#equipe").is_hidden() == (role == "staff")
                        page.locator(".is-next h3").evaluate("e => e.textContent = 'A'.repeat(120)")
                        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                        assert page.locator(".is-next button").bounding_box()["height"] >= 44
                        page.locator("#agenda-date").fill("2026-12-22")
                        page.locator("#agenda-date").blur()
                        page.locator(".empty-reservations").wait_for()
                    page.goto(url + "&mode=individual")
                    page.locator(".is-next").wait_for()
                    assert page.locator(".appointment").count() == 1
                    assert "Profissional:" not in page.locator(".appointment").inner_text()
                    page.once("dialog", lambda dialog: dialog.accept())
                    page.locator(".appointment button").click()
                    page.get_by_text("Cancelada", exact=True).wait_for()
                    assert page.locator(".is-next").count() == 0
                    page.close()
                    print(engine.name, width, "OK", flush=True)
finally:
    server.terminate()
    server.wait()
