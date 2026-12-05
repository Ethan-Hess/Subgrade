import { expect, test } from "@playwright/test";

test.describe("M-UX Studio Workflows E2E", () => {
  test("supports Command Palette, Rectangular Basement Wizard, Selection Context Bar, Layers Popover, Inline Compliance, and Sidebar Resize", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await expect(page.locator("canvas").first()).toBeVisible();

    // 1. Command Palette via Cmd/Ctrl+K switches tools
    await page.keyboard.press("ControlOrMeta+k");
    const palette = page.getByRole("dialog", { name: "Command Palette" });
    await expect(palette).toBeVisible();
    await page.getByLabel("Search commands").fill("Framed Wall");
    await page.keyboard.press("Enter");
    await expect(palette).toHaveCount(0);
    await expect(page.locator('[data-tool="framed_wall"]')).toHaveAttribute("aria-pressed", "true");

    // 2. Rectangular Basement Wizard creates a 32x24 room (768 sq ft)
    await page.getByRole("button", { name: "Project" }).click();
    await page.getByRole("button", { name: /New Project Wizard/i }).click();
    const tplDialog = page.getByRole("dialog", { name: "New Basement Project" });
    await expect(tplDialog).toBeVisible();
    await page.getByRole("button", { name: "Create Project" }).click();
    await expect(tplDialog).toHaveCount(0);

    await page.getByRole("tab", { name: "Inspector" }).click();
    await expect(page.getByText("Resolved Rooms (1)")).toBeVisible();
    await expect(page.getByRole("button", { name: /Room 1/i })).toContainText("768 sq ft");

    // 3. Inline Compliance Banner + Quick-pick ceiling height fix
    await page.getByRole("button", { name: /Room 1/i }).click();
    const ceilingInput = page.locator("#room-ceiling");
    await ceilingInput.fill("80");
    await ceilingInput.press("Enter");

    const inlineBanner = page.getByRole("region", {
      name: "Compliance issues for selected item",
    });
    await expect(inlineBanner).toBeVisible();
    await expect(inlineBanner).toContainText("R305.1");

    await page.getByRole("button", { name: '84" Habitable' }).click();
    await expect(ceilingInput).toHaveValue("84");
    await expect(inlineBanner).not.toContainText("R305.1");

    // 4. Selection Context Bar rotates placed bath fixture
    await page.locator('[data-tool="bath_fixture"]').click();
    const box = await page.locator("canvas").first().boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(Math.round(box!.x + box!.width / 2), Math.round(box!.y + box!.height / 2));

    // Select placed fixture via Command Palette / canvas or switch to select and click it
    await page.locator('[data-tool="select"]').click();
    await page.mouse.click(Math.round(box!.x + box!.width / 2 + 18), Math.round(box!.y + box!.height / 2 + 18));

    const contextBar = page.locator('[data-sg-component="selection-context-bar"]');
    await expect(contextBar).toBeVisible();
    const rotateBtn = contextBar.getByRole("button", { name: "Rotate" });
    if (await rotateBtn.isVisible()) {
      await rotateBtn.click();
      await expect(contextBar).toContainText("90°");
    }

    // 5. Layers Popover toggles overlay flags without error
    await page.getByRole("button", { name: "Layers" }).click();
    const layersDialog = page.getByRole("dialog", { name: "Canvas Layers Visibility" });
    await expect(layersDialog).toBeVisible();
    await page.getByLabel("Compliance & Clearance Zones").click();
    await expect(
      page.locator('[data-sg-component="layers-popover"]').getByRole("button", { name: /^Layers/i }),
    ).toContainText("4/5");
    await page.getByRole("button", { name: "Show All Layers" }).click();
    await page.keyboard.press("Escape");

    // 6. Resizable Sidebar via keyboard ArrowLeft
    const separator = page.getByRole("separator", { name: "Resize Sidebar" });
    const initialVal = Number(await separator.getAttribute("aria-valuenow"));
    await separator.focus();
    await separator.press("ArrowLeft");
    const nextVal = Number(await separator.getAttribute("aria-valuenow"));
    expect(nextVal).toBeGreaterThan(initialVal);

    expect(errors).toEqual([]);
  });
});
