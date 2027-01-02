import { test, expect } from "@playwright/test"
test("public pages and protected routes work on small and large screens", async ({ page }) => {
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    for (const route of ["/", "/register", "/forgot", "/home"]) {
      await page.goto(route)
      await expect(page.locator("h1")).toBeVisible()
      if (route === "/home") await expect(page).toHaveURL(/\/signin$/)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    }
  }
})
