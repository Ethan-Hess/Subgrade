import { describe, expect, it } from "vitest";
import { createDocument } from "@subgrade/geometry";
import { SAMPLE_UTAH_PROJECT } from "../sampleProject.js";
import {
  createBlankProject,
  createMemoryStorageAdapter,
  exportProjectToJson,
  importProjectFromJson,
  slugifyProjectName,
} from "./projectStorage.js";

describe("@subgrade/web projectStorage & JSON I/O", () => {
  it("exports schemaVersion 1 JSON and re-imports deterministically", () => {
    const json = exportProjectToJson(SAMPLE_UTAH_PROJECT);
    const parsedRaw = JSON.parse(json) as { schemaVersion: number };
    expect(parsedRaw.schemaVersion).toBe(1);

    const imported = importProjectFromJson(json);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.document.schemaVersion).toBe(1);
      expect(imported.document.project).toEqual(SAMPLE_UTAH_PROJECT);
    }
  });

  it("up-migrates legacy M0 BasementProject JSON without schemaVersion or openings", () => {
    const legacyM0 = {
      ...SAMPLE_UTAH_PROJECT,
      proposedLayers: {
        framedWalls: SAMPLE_UTAH_PROJECT.proposedLayers.framedWalls,
        rooms: SAMPLE_UTAH_PROJECT.proposedLayers.rooms,
        bathFixtures: SAMPLE_UTAH_PROJECT.proposedLayers.bathFixtures,
      },
    };

    const imported = importProjectFromJson(JSON.stringify(legacyM0));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.document.schemaVersion).toBe(1);
      expect(imported.document.project.proposedLayers.openings).toEqual([]);
    }
  });

  it("rejects malformed JSON and invalid schema fields with actionable path details", () => {
    const badJson = importProjectFromJson("{not-valid-json");
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) {
      expect(badJson.error).toContain("Invalid JSON");
    }

    const doc = createDocument(SAMPLE_UTAH_PROJECT);
    const invalidCoord = {
      ...doc,
      project: {
        ...doc.project,
        proposedLayers: {
          ...doc.project.proposedLayers,
          framedWalls: [
            {
              ...doc.project.proposedLayers.framedWalls[0],
              startPoint: { x: 12.5, y: 0 },
            },
          ],
        },
      },
    };

    const badSchema = importProjectFromJson(JSON.stringify(invalidCoord));
    expect(badSchema.ok).toBe(false);
    if (!badSchema.ok) {
      expect(badSchema.error).toContain(
        "project.proposedLayers.framedWalls[0].startPoint.x:",
      );
    }
  });

  it("round-trips documents through storage adapter and creates blank projects", async () => {
    const adapter = createMemoryStorageAdapter();
    expect(await adapter.loadActiveDocument()).toBeNull();

    const doc1 = createDocument(SAMPLE_UTAH_PROJECT);
    await adapter.saveDocument(doc1);
    const loaded = await adapter.loadActiveDocument();
    expect(loaded?.project.id).toBe(SAMPLE_UTAH_PROJECT.id);

    const blank = createBlankProject();
    expect(blank.proposedLayers.framedWalls).toEqual([]);
    expect(slugifyProjectName("Single Family Basement Finish")).toBe(
      "single-family-basement-finish",
    );

    const doc2 = createDocument(blank);
    await adapter.saveDocument(doc2);
    const list = await adapter.listSavedProjects();
    expect(list).toHaveLength(2);

    await adapter.deleteSavedDocument(blank.id);
    expect(await adapter.listSavedProjects()).toHaveLength(1);
  });
});
