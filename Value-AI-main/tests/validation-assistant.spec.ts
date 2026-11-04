import { test, expect } from "@playwright/test";

test.use({ channel: "msedge", headless: true });
test.setTimeout(180000);

test("catalog inline chat validates, publishes and preserves evidence", async ({ page }) => {
  await page.goto("http://127.0.0.1:5173/catalog");
  await page.getByRole("tab", { name: "Capabilities", exact: true }).click();
  const trigger = page.getByRole("button", { name: "Validate with AI", exact: true });
  await expect(trigger).toBeVisible();
  await expect(page.getByRole("link", { name: "Agentic validation", exact: true })).toHaveCount(0);
  await trigger.click();
  const chat = page.getByRole("region", { name: "Capability validation assistant" });
  await expect(chat).toBeVisible();
  await chat
    .getByRole("textbox", { name: "Capability validation request" })
    .fill("validate release status");
  await chat.getByRole("button", { name: "Send", exact: true }).click();
  await expect(
    chat.getByRole("button", { name: "Confirm validation and publication" }).first(),
  ).toBeVisible({ timeout: 120000 });
  await chat.getByRole("button", { name: "Confirm validation and publication" }).first().click();
  await expect(
    chat.getByText(/Successfully published\.|This exact revision is already available/),
  ).toBeVisible({ timeout: 30000 });
  if ((await chat.getByText("View test evidence", { exact: true }).count()) === 0) {
    const response = await page.request.get(
      "http://127.0.0.1:8010/api/v1/validation-assistant/sessions",
    );
    const state = await response.json();
    const previous = state.items.find((item: { status: string }) => item.status === "published");
    expect(previous).toBeTruthy();
    await chat.getByRole("combobox", { name: "Validation conversation" }).selectOption(previous.id);
  }
  await chat.getByText("View test evidence", { exact: true }).click();
  await expect(chat.locator("details")).toHaveAttribute("open", "");
  await expect(chat.getByText("Input JSON Schema", { exact: false })).toBeVisible();
  await expect(chat.getByText("Output JSON Schema", { exact: false })).toBeVisible();
  await expect(chat.getByText("What each simulated test did")).toBeVisible();
  await expect(chat.getByText(/How it ran:/)).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(chat.locator("details")).toHaveAttribute("open", "");
  await page.screenshot({ path: "test-results/validation-chat.png", fullPage: true });
  await chat.getByRole("button", { name: "Close validation chat" }).click();
  await expect(chat).toBeHidden();
  await trigger.click();
  await expect(chat).toBeVisible();
  await expect(
    chat.getByText(/Successfully published\.|This exact revision is already available/),
  ).toBeVisible();
});
