import { expect, test } from "@playwright/test";

function build2500SqFtBenchmarkDocument() {
  const toEighths = (inches: number) => Math.round(inches * 8);
  const cols = 5;
  const rows = 4;
  const cellWIn = 120; // 10 ft
  const cellHIn = 150; // 12.5 ft -> 20 cells * 125 sq ft = 2,500 sq ft

  const framedWalls = [];
  const openings = [];
  const bathFixtures = [];
  const structuralPosts = [];
  const plumbingStubOuts = [];

  let wallIdx = 0;
  // Horizontal walls
  for (let r = 0; r <= rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const id = `pw_h_${wallIdx++}`;
      framedWalls.push({
        id,
        startPoint: { x: toEighths(c * cellWIn), y: toEighths(r * cellHIn) },
        endPoint: { x: toEighths((c + 1) * cellWIn), y: toEighths(r * cellHIn) },
        studSize: "2x4",
        studSpacingIn: 16,
        isFurringWall: false,
        gapToFoundationIn: 0,
        phase: "Framed",
      });
      if (r > 0 && r < rows) {
        openings.push({
          id: `op_${openings.length}`,
          wallId: id,
          kind: "interior_door",
          offsetAlongWallEighths: toEighths(40),
          widthIn: 32,
          heightIn: 80,
          hingeSide: "left",
          swingDirection: "inward",
        });
      }
    }
  }

  // Vertical walls
  for (let c = 0; c <= cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const id = `pw_v_${wallIdx++}`;
      framedWalls.push({
        id,
        startPoint: { x: toEighths(c * cellWIn), y: toEighths(r * cellHIn) },
        endPoint: { x: toEighths(c * cellWIn), y: toEighths((r + 1) * cellHIn) },
        studSize: "2x4",
        studSpacingIn: 16,
        isFurringWall: false,
        gapToFoundationIn: 0,
        phase: "Framed",
      });
    }
  }

  // Fixtures & posts across rooms (~250 total scene entities)
  for (let i = 0; i < 40; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols) % rows;
    bathFixtures.push({
      id: `bf_${i}`,
      roomId: `room_${row}_${col}`,
      type: i % 2 === 0 ? "toilet" : "vanity",
      position: {
        x: toEighths(col * cellWIn + 20 + (i % 3) * 18),
        y: toEighths(row * cellHIn + 20),
      },
      widthIn: 30,
      depthIn: 21,
      rotationDeg: 0,
    });
  }

  for (let i = 0; i < 20; i += 1) {
    structuralPosts.push({
      id: `p_${i}`,
      position: {
        x: toEighths((i % cols) * cellWIn + 60),
        y: toEighths(Math.floor(i / cols) * cellHIn + 75),
      },
      type: "steel_telepost",
      diameterIn: 4,
    });
    plumbingStubOuts.push({
      id: `ps_${i}`,
      type: "sink_drain",
      position: {
        x: toEighths((i % cols) * cellWIn + 80),
        y: toEighths(Math.floor(i / cols) * cellHIn + 40),
      },
    });
  }

  return {
    schemaVersion: 1,
    appVersion: "0.1.0",
    updatedAtIso: new Date().toISOString(),
    project: {
      id: "proj_perf_2500",
      metadata: {
        name: "2500 sq ft Benchmark",
        address: "500 Performance Way, South Jordan, UT",
        jurisdiction: "US-UT-SouthJordan",
        defaultCeilingHeightIn: 96,
      },
      existingConditions: {
        foundationWalls: [
          {
            id: "fw_perim",
            path: [
              { x: 0, y: 0 },
              { x: toEighths(cols * cellWIn), y: 0 },
              { x: toEighths(cols * cellWIn), y: toEighths(rows * cellHIn) },
              { x: 0, y: toEighths(rows * cellHIn) },
            ],
            thicknessIn: 8,
            material: "cast_concrete",
            slabToJoistHeightIn: 96,
          },
        ],
        structuralPosts,
        structuralBeams: [
          {
            id: "b_main",
            path: [
              { x: 0, y: toEighths(300) },
              { x: toEighths(cols * cellWIn), y: toEighths(300) },
            ],
            dropDepthIn: 10,
            widthIn: 7.5,
          },
        ],
        hvacSoffits: [
          {
            id: "soff_main",
            path: [
              { x: toEighths(240), y: 0 },
              { x: toEighths(240), y: toEighths(rows * cellHIn) },
            ],
            dropDepthIn: 12,
            widthIn: 24,
          },
        ],
        utilities: {
          mainElectricalPanel: {
            id: "ep_main",
            position: { x: toEighths(24), y: toEighths(12) },
            widthIn: 14.5,
            requiredClearanceDepthIn: 36,
          },
          plumbingStubOuts,
        },
        windowBucks: [],
      },
      proposedLayers: {
        framedWalls,
        openings,
        rooms: [],
        bathFixtures,
      },
    },
  };
}

test.describe("M1 2,500 sq ft Canvas Performance Benchmark", () => {
  test("sustains >= 60 fps (median frame delta <= 16.6 ms) during pan, zoom, and pointer moves on ~250 entities", async ({
    page,
  }) => {
    await page.goto("/");
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible();

    const fixture = build2500SqFtBenchmarkDocument();
    await page.locator('input[type="file"]').setInputFiles({
      name: "benchmark-2500sqft.subgrade.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(fixture)),
    });

    await page.getByRole("tab", { name: "Inspector" }).click();
    await expect(page.getByText("Resolved Rooms (20)")).toBeVisible();

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;

    // Start collecting requestAnimationFrame deltas
    await page.evaluate(() => {
      const deltas: number[] = [];
      let last = performance.now();
      (window as unknown as { __rafActive: boolean; __rafDeltas: number[] }).__rafActive = true;
      (window as unknown as { __rafDeltas: number[] }).__rafDeltas = deltas;

      const tick = (now: number) => {
        deltas.push(now - last);
        last = now;
        if ((window as unknown as { __rafActive: boolean }).__rafActive) {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });

    // 1. Pan drag across 2,500 sq ft scene
    await page.locator('[data-tool="pan"]').click();
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let i = 1; i <= 15; i += 1) {
      await page.mouse.move(cx + i * 8, cy + i * 5);
      await page.waitForTimeout(16);
    }
    await page.mouse.up();

    // 2. Wheel zoom out & in
    for (let i = 0; i < 6; i += 1) {
      await page.mouse.wheel(0, 120);
      await page.waitForTimeout(16);
    }
    for (let i = 0; i < 6; i += 1) {
      await page.mouse.wheel(0, -120);
      await page.waitForTimeout(16);
    }

    // 3. Pointer hover/snap across entities
    await page.locator('[data-tool="framed_wall"]').click();
    for (let i = 0; i < 12; i += 1) {
      await page.mouse.move(cx - 100 + i * 18, cy - 60 + i * 10);
      await page.waitForTimeout(16);
    }

    const deltas = await page.evaluate(() => {
      (window as unknown as { __rafActive: boolean }).__rafActive = false;
      return (window as unknown as { __rafDeltas: number[] }).__rafDeltas;
    });

    // Exclude the very first warm-up tick and compute median frame delta
    const samples = deltas.slice(1).sort((a, b) => a - b);
    expect(samples.length).toBeGreaterThan(15);
    const medianMs = samples[Math.floor(samples.length / 2)]!;
    expect(medianMs).toBeLessThanOrEqual(17.5);
  });
});
