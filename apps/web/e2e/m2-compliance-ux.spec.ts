import { expect, test } from "@playwright/test";

test.describe("M2 Compliance UX & Canvas Focus E2E", () => {
  test("renders code reference links, ARIA status, and focuses/highlights entity on finding click", async ({
    page,
  }) => {
    await page.goto("/");

    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();

    // Trigger an R305.1 ceiling height finding (which includes sourceUrl) via the Inspector
    await page.getByRole("tab", { name: "Inspector" }).click();
    await page.getByRole("button", { name: /Main Living/i }).click();
    const ceilingInput = page.locator("#room-ceiling");
    await ceilingInput.fill("80");
    await ceilingInput.press("Enter");

    // Switch to Compliance tab and verify role="status" and accessible findings
    const complianceTab = page.getByRole("tab", { name: /Compliance/i });
    await complianceTab.click();
    await expect(complianceTab).toHaveAttribute("aria-selected", "true");
    await expect(page.locator('[role="status"]').first()).toBeVisible();

    const findingsList = page.getByRole("list", { name: "Compliance findings" });
    await expect(findingsList).toBeVisible();

    const r305FindingBtn = findingsList
      .locator("button.finding-btn", { hasText: "R305.1" })
      .first();
    await expect(r305FindingBtn).toBeVisible();
    const ariaLabel = await r305FindingBtn.getAttribute("aria-label");
    expect(ariaLabel).toMatch(/^\[(ERROR|WARN|INFO)\]/);

    const codeRefLink = findingsList.locator("a.finding-source-link").first();
    await expect(codeRefLink).toBeVisible();
    await expect(codeRefLink).toHaveAttribute("target", "_blank");
    await expect(codeRefLink).toHaveAttribute("rel", "noopener noreferrer");

    // Hovering a finding highlights its entities/clearanceZone without switching tabs
    await r305FindingBtn.hover();
    await expect(complianceTab).toHaveAttribute("aria-selected", "true");

    // Clicking a finding selects the entity (switches to Inspector) and pans/zooms the canvas
    const initialZoom = await page.locator(".readout span").nth(1).textContent();
    expect(initialZoom).toBe("100%");

    await r305FindingBtn.click();

    const inspectorTab = page.getByRole("tab", { name: "Inspector" });
    await expect(inspectorTab).toHaveAttribute("aria-selected", "true");

    // Canvas zoom readout updates when focusRequest frames the entity
    await expect(page.locator(".readout span").nth(1)).not.toHaveText("100%");
  });
});
