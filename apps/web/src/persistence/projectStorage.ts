import {
  createDocument,
  migrateDocument,
  safeParseDocument,
  type BasementProject,
  type SubgradeDocument,
} from "@subgrade/geometry";

export interface SavedProjectSummary {
  id: string;
  name: string;
  updatedAtIso: string;
}

export interface ProjectStorageAdapter {
  saveDocument(doc: SubgradeDocument): Promise<void>;
  loadActiveDocument(): Promise<SubgradeDocument | null>;
  listSavedProjects(): Promise<SavedProjectSummary[]>;
  deleteSavedDocument(projectId: string): Promise<void>;
}

const DB_VERSION = 1;
const DOCUMENTS_STORE = "documents";
const META_STORE = "meta";
const ACTIVE_PROJECT_KEY = "activeProjectId";

function openSubgradeDb(dbName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DOCUMENTS_STORE)) {
        db.createObjectStore(DOCUMENTS_STORE, { keyPath: "project.id" });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "key" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open IndexedDB"));
    request.onblocked = () =>
      reject(new Error("IndexedDB open request was blocked by another connection"));
  });
}

function selectMostRecentValidDocument(
  rawDocs: readonly unknown[],
): SubgradeDocument | null {
  const validDocs: SubgradeDocument[] = [];
  for (const raw of rawDocs) {
    try {
      validDocs.push(migrateDocument(raw));
    } catch {
      // Skip corrupt entries during fallback scan
    }
  }
  if (validDocs.length === 0) {
    return null;
  }
  validDocs.sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
  return validDocs[0] ?? null;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error("IndexedDB transaction failed"));
    tx.onabort = () =>
      reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export function createIndexedDbStorageAdapter(
  dbName = "subgrade_db",
): ProjectStorageAdapter {
  return {
    async saveDocument(doc: SubgradeDocument): Promise<void> {
      const db = await openSubgradeDb(dbName);
      try {
        const tx = db.transaction([DOCUMENTS_STORE, META_STORE], "readwrite");
        tx.objectStore(DOCUMENTS_STORE).put(doc);
        tx.objectStore(META_STORE).put({
          key: ACTIVE_PROJECT_KEY,
          value: doc.project.id,
        });
        await transactionDone(tx);
      } finally {
        db.close();
      }
    },

    async loadActiveDocument(): Promise<SubgradeDocument | null> {
      const db = await openSubgradeDb(dbName);
      try {
        const tx = db.transaction([DOCUMENTS_STORE, META_STORE], "readonly");
        const metaRecord = (await requestToPromise(
          tx.objectStore(META_STORE).get(ACTIVE_PROJECT_KEY),
        )) as { key: string; value?: string } | undefined;

        const docsStore = tx.objectStore(DOCUMENTS_STORE);
        let activeRaw: unknown = undefined;

        if (metaRecord?.value) {
          activeRaw = await requestToPromise(docsStore.get(metaRecord.value));
        }
        if (activeRaw !== undefined) {
          try {
            const migratedActive = migrateDocument(activeRaw);
            await transactionDone(tx);
            return migratedActive;
          } catch {
            // Active doc was corrupt; fall back to scanning all stored documents
          }
        }

        const allDocs = (await requestToPromise(docsStore.getAll())) as unknown[];
        await transactionDone(tx);
        return selectMostRecentValidDocument(allDocs);
      } finally {
        db.close();
      }
    },

    async listSavedProjects(): Promise<SavedProjectSummary[]> {
      const db = await openSubgradeDb(dbName);
      try {
        const tx = db.transaction(DOCUMENTS_STORE, "readonly");
        const allRaw = (await requestToPromise(
          tx.objectStore(DOCUMENTS_STORE).getAll(),
        )) as unknown[];
        await transactionDone(tx);

        const summaries: SavedProjectSummary[] = [];
        for (const raw of allRaw) {
          const parsed = safeParseDocument(raw);
          if (parsed.ok) {
            summaries.push({
              id: parsed.document.project.id,
              name: parsed.document.project.metadata.name,
              updatedAtIso: parsed.document.updatedAtIso,
            });
          }
        }
        return summaries.sort((a, b) =>
          b.updatedAtIso.localeCompare(a.updatedAtIso),
        );
      } finally {
        db.close();
      }
    },

    async deleteSavedDocument(projectId: string): Promise<void> {
      const db = await openSubgradeDb(dbName);
      try {
        const tx = db.transaction([DOCUMENTS_STORE, META_STORE], "readwrite");
        tx.objectStore(DOCUMENTS_STORE).delete(projectId);
        const metaStore = tx.objectStore(META_STORE);
        const active = (await requestToPromise(
          metaStore.get(ACTIVE_PROJECT_KEY),
        )) as { key: string; value?: string } | undefined;
        if (active?.value === projectId) {
          metaStore.delete(ACTIVE_PROJECT_KEY);
        }
        await transactionDone(tx);
      } finally {
        db.close();
      }
    },
  };
}

export function createMemoryStorageAdapter(
  initialRawDocs: readonly unknown[] = [],
): ProjectStorageAdapter {
  const docs = new Map<string, unknown>();
  let activeProjectId: string | null = null;

  for (const raw of initialRawDocs) {
    const parsed = safeParseDocument(raw);
    if (parsed.ok) {
      docs.set(parsed.document.project.id, raw);
      activeProjectId = parsed.document.project.id;
    }
  }

  return {
    async saveDocument(doc: SubgradeDocument): Promise<void> {
      docs.set(doc.project.id, structuredClone(doc));
      activeProjectId = doc.project.id;
    },

    async loadActiveDocument(): Promise<SubgradeDocument | null> {
      const activeRaw = activeProjectId ? docs.get(activeProjectId) : undefined;
      if (activeRaw !== undefined) {
        try {
          return migrateDocument(activeRaw);
        } catch {
          // Fall back to scanning all stored documents
        }
      }
      return selectMostRecentValidDocument(Array.from(docs.values()));
    },

    async listSavedProjects(): Promise<SavedProjectSummary[]> {
      const summaries: SavedProjectSummary[] = [];
      for (const raw of docs.values()) {
        const parsed = safeParseDocument(raw);
        if (parsed.ok) {
          summaries.push({
            id: parsed.document.project.id,
            name: parsed.document.project.metadata.name,
            updatedAtIso: parsed.document.updatedAtIso,
          });
        }
      }
      return summaries.sort((a, b) =>
        b.updatedAtIso.localeCompare(a.updatedAtIso),
      );
    },

    async deleteSavedDocument(projectId: string): Promise<void> {
      docs.delete(projectId);
      if (activeProjectId === projectId) {
        activeProjectId = docs.keys().next().value ?? null;
      }
    },
  };
}

export function getDefaultStorageAdapter(): ProjectStorageAdapter {
  if (typeof indexedDB !== "undefined") {
    return createIndexedDbStorageAdapter();
  }
  return createMemoryStorageAdapter();
}

const defaultAdapter = getDefaultStorageAdapter();

export async function saveDocument(doc: SubgradeDocument): Promise<void> {
  return defaultAdapter.saveDocument(doc);
}

export async function loadActiveDocument(): Promise<SubgradeDocument | null> {
  return defaultAdapter.loadActiveDocument();
}

export async function listSavedProjects(): Promise<SavedProjectSummary[]> {
  return defaultAdapter.listSavedProjects();
}

export async function deleteSavedDocument(projectId: string): Promise<void> {
  return defaultAdapter.deleteSavedDocument(projectId);
}

export function exportProjectToJson(project: BasementProject): string {
  const doc = createDocument(project);
  return JSON.stringify(doc, null, 2);
}

export function importProjectFromJson(
  jsonText: string,
): { ok: true; document: SubgradeDocument } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  const parsed = safeParseDocument(raw);
  if (!parsed.ok) {
    return {
      ok: false,
      error: parsed.errors.join("; "),
    };
  }

  return {
    ok: true,
    document: parsed.document,
  };
}

export function createBlankProject(): BasementProject {
  const suffix =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Date.now().toString(36);

  return {
    id: `proj_${suffix}`,
    metadata: {
      name: "Untitled Basement",
      address: "",
      jurisdiction: "US-UT",
      defaultCeilingHeightIn: 96,
    },
    existingConditions: {
      foundationWalls: [],
      structuralPosts: [],
      structuralBeams: [],
      hvacSoffits: [],
      utilities: { plumbingStubOuts: [] },
      windowBucks: [],
    },
    proposedLayers: {
      framedWalls: [],
      openings: [],
      rooms: [],
      bathFixtures: [],
    },
  };
}

export function slugifyProjectName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "subgrade-project";
}
