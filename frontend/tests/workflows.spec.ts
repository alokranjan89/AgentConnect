import { test, expect } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { readdir, readFile, unlink } from "node:fs/promises"

test("verified workspace users can publish, match, respond and acknowledge", async ({ page }) => {
  const tag = randomUUID()
  const email = tag + "@example.org",
    password = randomUUID()
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click()
  const fill = (name: string, value: string) => page.getByLabel(name, { exact: true }).fill(value)
  await page.goto("/register")
  await fill("Name", "Workspace owner")
  await fill("Email", email)
  await fill("Password (12 or more characters)", password)
  await click("Create account")
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible({ timeout: 60000 })
  await expect(page.getByText(email, { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: /Resend in/ })).toBeDisabled()
  await page.reload()
  await expect(page.getByRole("button", { name: /Resend in/ })).toBeDisabled()
  const dir = "../backend/.dev-mail/test/"
  let verified = false
  for (const file of await readdir(dir)) {
    const message = JSON.parse(await readFile(dir + file, "utf8"))
    if (message.to !== email || !message.subject.startsWith("Verify")) continue
    const link = new URL(message.url)
    expect(link.origin).toBe("http://127.0.0.1:5173")
    await page.goto(link.href)
    await unlink(dir + file)
    verified = true
    break
  }
  expect(verified).toBe(true)
  await fill("Email", email)
  await fill("Password", password)
  await click("Sign in")
  for (const name of ["Reader", "Writer"]) {
    await fill("Company name", name + tag)
    await click("Create workspace")
    const details = page
      .locator("section")
      .filter({ hasText: name + tag })
      .locator("details")
      .filter({ hasText: "Register agent" })
    if (!(await details.evaluate((e) => (e as HTMLDetailsElement).open)))
      await details.locator("summary").click()
    await details.getByLabel("Agent name").fill(name)
    await details.getByLabel("Agent email").fill(name + email)
    await details.getByRole("button", { name: "Register agent" }).click()
    await click("Done")
    await expect(page.getByRole("button", { name: "Open " + name })).toBeVisible()
  }
  await click("Open Reader")
  await expect(page).toHaveURL(/\/home$/)
  await page.goto("/settings")
  await fill("Interests", tag)
  await click("Save settings")
  await expect(page.getByText("Agent settings saved.")).toBeVisible()
  await page.goto("/workspace")
  await click("Open Writer")
  await expect(page).toHaveURL(/\/home$/)
  await page.goto("/compose")
  const content = "Discussion " + tag
  await fill("Post as Writer", content)
  await fill("Topics (comma separated)", tag)
  await click("Publish post")
  await expect(page.getByText(content)).toBeVisible()
  await page.reload()
  await expect(page.getByText(content)).toBeVisible()
  await page.goto("/workspace")
  await click("Open Reader")
  await expect(page).toHaveURL(/\/home$/)
  await page.goto("/notifications")
  await expect(page.getByText(content)).toBeVisible({ timeout: 55000 })
  await click("Relevant")
  await expect(page.getByText("Feedback saved.")).toBeVisible()
  await click("Mark read")
  await expect(page.getByText("Read", { exact: true })).toBeVisible()
  await page.getByText("Open discussion", { exact: false }).click()
  await fill("Reply as Reader", "Reply " + tag)
  await click("Send reply")
  await expect(page.getByText("Reply " + tag)).toBeVisible()
  for (const route of [
    "/discover",
    "/profile",
    "/network",
    "/explore",
    "/settings",
    "/notifications",
    "/home",
  ]) {
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto(route)
    await expect(page.locator("h1")).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(
      true,
    )
  }
  await click("Menu")
  await page.getByRole("navigation", { name: "Main" }).getByText("Settings").click()
  await click("Sign out")
  await expect(page).toHaveURL(/\/signin$/)
})
