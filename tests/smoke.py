"""Browser check of the built site. Run after `make data`."""
import functools, http.server, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

PUBLIC = Path(__file__).parent.parent / "public"
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=PUBLIC))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://localhost:{srv.server_port}/"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME") or None)
    ctx = b.new_context(viewport={"width": 390, "height": 800}, locale="en-US",
                        geolocation={"latitude": 40.713, "longitude": -74.006}, permissions=["geolocation"])
    page = ctx.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    spots = lambda: page.locator("#spots li").count()
    page.wait_for_function("document.querySelectorAll('#spots li').length > 0", timeout=60000)
    assert "Los Angeles" in page.inner_text("#lead")
    assert page.evaluate("document.documentElement.scrollWidth") <= 390, "page scrolls sideways"
    page.click("#gps")
    page.wait_for_function("document.querySelector('#lead').textContent.includes('your location')", timeout=60000)
    assert spots() > 0
    page.evaluate("()=>{const e=document.querySelector('#haze');e.value=10;for(const t of ['input','change'])e.dispatchEvent(new Event(t))}")
    page.wait_for_function("document.querySelector('#dist').textContent === 'None tonight'", timeout=60000)
    assert not errors, errors
    b.close()
print("smoke test passed")
