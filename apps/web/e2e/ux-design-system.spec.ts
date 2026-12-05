import { expect, test } from "@playwright/test";

test.describe("M-UX Design System Workbench", () => {
  test("renders interactive primitives, tabs, dialog, toast, and Light/Dark toggle without console errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/?view=design-system");
    await expect(page.getByRole("heading", { name: "Subgrade Design System Workbench" })).toBeVisible();

    // Verify Light -> Dark theme toggle
    await page.getByRole("button", { name: /Switch to Dark/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: /Switch to Light/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    // Verify Toast notification
    await page.getByRole("button", { name: "Trigger Toast" }).click();
    await expect(page.getByText("Saved to IndexedDB")).toBeVisible();

    // Verify Keyboard Tab switching + Dialog Escape dismissal
    const overlaysTab = page.getByRole("tab", { name: "Overlays & Empty States" });
    await overlaysTab.click();
    await expect(overlaysTab).toHaveAttribute("aria-selected", "true");

    await page.getByRole("button", { name: "Open Sample Dialog" }).click();
    const dialog = page.getByRole("dialog", { name: "Sample Workbench Dialog" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    // Zero horizontal overflow
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(errors).toEqual([]);
  });
});
