"""Read-only navigation regression check after `lovable auth-session --json --self`."""
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright, expect
from lovable_playwright_defaults import signed_in_context

BASE = "http://localhost:8080"
SCREENSHOTS = Path("/tmp/browser/app-navigation")


async def main():
    SCREENSHOTS.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await signed_in_context(browser, viewport={"width": 360, "height": 574})
        page = await context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        await page.goto(f"{BASE}/app", wait_until="networkidle")
        await expect(page.get_by_role("link", name="نقطة البيع", exact=True)).to_be_visible()

        for path, label in [("/app/products", "المنتجات"), ("/app/pos", "نقطة البيع")]:
            await page.get_by_role("link", name=label, exact=True).click()
            await expect(page).to_have_url(f"{BASE}{path}")
            await page.goto(f"{BASE}{path}", wait_until="networkidle")
            await expect(page).to_have_url(f"{BASE}{path}")
            await page.reload(wait_until="networkidle")
            await expect(page).to_have_url(f"{BASE}{path}")

            if path == "/app/products":
                await expect(page.get_by_placeholder("بحث بالتسمية أو الباركود")).to_be_visible()
                # Open a product draft without saving or changing existing records.
                await page.locator("header button").filter(has=page.locator("svg.lucide-plus")).click()
                await expect(page.get_by_role("heading", name="إضافة منتج")).to_be_visible()
                await page.get_by_role("button", name="رجوع", exact=True).click()
            else:
                search = page.get_by_placeholder("إبحث عن منتج")
                await expect(search).to_be_visible()
                await search.fill("نابولي")
                await expect(page.get_by_text("نابولي", exact=True)).to_be_visible()
            await page.screenshot(path=str(SCREENSHOTS / f"{path.split('/')[-1]}.png"))
            print(f"PASS: {path} click, direct open, reload, and page interaction")
            await page.goto(f"{BASE}/app", wait_until="networkidle")

        # Other layouts inherit the same device-session fix.
        for path in ["/app/account", "/app/driver", "/app/inventory", "/app/sales", "/app/purchases"]:
            await page.goto(f"{BASE}{path}", wait_until="networkidle")
            await expect(page).to_have_url(f"{BASE}{path}")
            print(f"PASS: {path} direct open")

        await page.goto(f"{BASE}/app")
        await page.evaluate("localStorage.setItem('sahlapos.biometric.locked', '1')")
        await page.goto(f"{BASE}/app/products", wait_until="networkidle")
        await expect(page).to_have_url(f"{BASE}/login")
        await page.evaluate("localStorage.removeItem('sahlapos.biometric.locked')")
        print("PASS: biometric lock still protects page opening")

        signed_out = await browser.new_context()
        visitor = await signed_out.new_page()
        for path in ["/app/products", "/app/pos", "/admin"]:
            await visitor.goto(f"{BASE}{path}", wait_until="networkidle")
            await expect(visitor).to_have_url(f"{BASE}/login")
            print(f"PASS: {path} requires sign-in")
        assert not errors, f"Page errors: {errors}"
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())