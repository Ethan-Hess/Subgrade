import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test.describe("M1 CAD Workflow & Persistence E2E", () => {
  test("draws a 4-wall room, adds door & bath fixture, toggles room use, undoes/redoes, exports/imports JSON, and persists across reload", async ({
    page,
  }) => {
    await page.goto("/");

    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();

    // 1. Start from New Blank layout via Project menu
    await page.getByRole("button", { name: "Project" }).click();
    await page.getByRole("button", { name: "New Blank" }).click();
    await page.getByRole("tab", { name: "Inspector" }).click();
    await expect(page.getByText("Resolved Rooms (0)")).toBeVisible();

    // 2. Draw a closed 12' x 10' (144" x 120" => 216px x 180px) 4-wall room
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    const x0 = Math.round(box!.x + 160);
    const y0 = Math.round(box!.y + 160);
    const x1 = x0 + 216;
    const y1 = y0 + 180;

    await page.locator('[data-tool="framed_wall"]').click();

    const drawSegment = async (ax: number, ay: number, bx: number, by: number) => {
      await page.mouse.move(ax, ay);
      await page.mouse.click(ax, ay);
      await page.mouse.move(bx, by);
      await page.mouse.click(bx, by);
    };

    await drawSegment(x0, y0, x1, y0);
    await drawSegment(x1, y0, x1, y1);
    await drawSegment(x1, y1, x0, y1);
    await drawSegment(x0, y1, x0, y0);

    await expect(page.getByText("Resolved Rooms (1)")).toBeVisible();
    await expect(page.getByRole("button", { name: /Room 1/i })).toContainText("120 sq ft");

    // 3. Insert an interior door on the north wall
    await page.locator('[data-tool="opening"]').click();
    await page.mouse.move(x0 + 108, y0);
    await page.mouse.click(x0 + 108, y0);

    // 4. Place a toilet fixture inside the room
    await page.locator('[data-tool="bath_fixture"]').click();
    await page.mouse.move(x0 + 90, y0 + 75);
    await page.mouse.click(x0 + 90, y0 + 75);

    // 5. Open Property Inspector, change Room 1 targetUse to bathroom & verify live compliance
    await page.getByRole("tab", { name: "Inspector" }).click();
    await page.getByRole("button", { name: /Room 1/i }).click();
    await page.locator("#room-use").selectOption("bathroom");

    await page.getByRole("tab", { name: /Compliance/i }).click();
    await expect(page.getByText(/M1505\.4/i)).toBeVisible();

    // 6. Undo / Redo reverts and restores the room targetUse change
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByText(/M1505\.4/i)).toHaveCount(0);

    await page.getByRole("button", { name: "Redo" }).click();
    await expect(page.getByText(/M1505\.4/i)).toBeVisible();

    // 7. Export .subgrade.json, reset to blank, and re-import
    await page.getByRole("button", { name: "Project" }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Export .subgrade.json" }).click(),
    ]);

    const downloadPath = await download.path();
    expect(downloadPath).not.toBeNull();
    const exportedJson = JSON.parse(await readFile(downloadPath!, "utf8")) as {
      schemaVersion: number;
      project: {
        proposedLayers: {
          openings: unknown[];
          bathFixtures: unknown[];
          rooms: Array<{ targetUse: string }>;
        };
      };
    };

    expect(exportedJson.schemaVersion).toBe(1);
    expect(exportedJson.project.proposedLayers.openings.length).toBeGreaterThanOrEqual(1);
    expect(exportedJson.project.proposedLayers.bathFixtures.length).toBeGreaterThanOrEqual(1);
    expect(exportedJson.project.proposedLayers.rooms[0]?.targetUse).toBe("bathroom");

    await page.getByRole("button", { name: "Project" }).click();
    await page.getByRole("button", { name: "New Blank" }).click();
    await page.getByRole("tab", { name: "Inspector" }).click();
    await expect(page.getByText("Resolved Rooms (0)")).toBeVisible();

    await page.locator('input[type="file"]').setInputFiles(downloadPath!);
    await expect(page.getByText("Resolved Rooms (1)")).toBeVisible();
    await expect(page.getByRole("button", { name: /Room 1/i })).toContainText("bathroom");

    // 8. Wait for IndexedDB autosave and verify project persists across full page reload
    await expect(page.locator(".autosave-pill")).toHaveText("Saved", { timeout: 5000 });
    await page.reload();

    await expect(page.locator("canvas").first()).toBeVisible();
    await page.getByRole("tab", { name: "Inspector" }).click();
    await expect(page.getByText("Resolved Rooms (1)")).toBeVisible();
    await expect(page.getByRole("button", { name: /Room 1/i })).toContainText("bathroom");
  });
});
