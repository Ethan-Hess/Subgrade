import type { BinPack2DResult, PackedSheet, SheetDemand } from "./types.js";

interface Shelf {
  yIn: number;
  heightIn: number;
  usedWidthIn: number;
}

/**
 * Shelf-based orthogonal 2D guillotine sheet nesting for drywall panels (e.g. 48"x96" or 48"x144").
 */
export function pack2DDrywallSheets(
  demands: readonly SheetDemand[],
  sheetWidthIn = 96,
  sheetHeightIn = 48,
): BinPack2DResult {
  const sorted = [...demands].sort((a, b) => b.widthIn * b.heightIn - a.widthIn * a.heightIn);
  const sheets: Array<{ sheet: PackedSheet; shelves: Shelf[] }> = [];

  for (const demand of sorted) {
    if (demand.widthIn > sheetWidthIn || demand.heightIn > sheetHeightIn) {
      throw new Error(
        `Panel "${demand.label}" (${demand.widthIn}"x${demand.heightIn}") exceeds sheet bounds (${sheetWidthIn}"x${sheetHeightIn}").`,
      );
    }

    let placed = false;
    for (const entry of sheets) {
      if (entry.sheet.moistureResistant !== demand.moistureResistant) continue;

      for (const shelf of entry.shelves) {
        if (
          demand.heightIn <= shelf.heightIn &&
          shelf.usedWidthIn + demand.widthIn <= sheetWidthIn
        ) {
          entry.sheet.cuts.push({
            demandId: demand.id,
            label: demand.label,
            xIn: shelf.usedWidthIn,
            yIn: shelf.yIn,
            widthIn: demand.widthIn,
            heightIn: demand.heightIn,
          });
          shelf.usedWidthIn += demand.widthIn;
          placed = true;
          break;
        }
      }

      if (!placed) {
        const nextY = entry.shelves.reduce((sum, s) => sum + s.heightIn, 0);
        if (nextY + demand.heightIn <= sheetHeightIn) {
          const newShelf: Shelf = {
            yIn: nextY,
            heightIn: demand.heightIn,
            usedWidthIn: demand.widthIn,
          };
          entry.shelves.push(newShelf);
          entry.sheet.cuts.push({
            demandId: demand.id,
            label: demand.label,
            xIn: 0,
            yIn: nextY,
            widthIn: demand.widthIn,
            heightIn: demand.heightIn,
          });
          placed = true;
        }
      }

      if (placed) break;
    }

    if (!placed) {
      const sheet: PackedSheet = {
        sheetIndex: sheets.length + 1,
        sheetWidthIn,
        sheetHeightIn,
        moistureResistant: demand.moistureResistant,
        cuts: [
          {
            demandId: demand.id,
            label: demand.label,
            xIn: 0,
            yIn: 0,
            widthIn: demand.widthIn,
            heightIn: demand.heightIn,
          },
        ],
        utilizationPercent: 0,
      };
      sheets.push({
        sheet,
        shelves: [{ yIn: 0, heightIn: demand.heightIn, usedWidthIn: demand.widthIn }],
      });
    }
  }

  const sheetArea = sheetWidthIn * sheetHeightIn;
  let totalUsedArea = 0;

  const finalized = sheets.map(({ sheet }) => {
    const usedArea = sheet.cuts.reduce((sum, c) => sum + c.widthIn * c.heightIn, 0);
    totalUsedArea += usedArea;
    return {
      ...sheet,
      utilizationPercent: sheetArea === 0 ? 0 : (usedArea / sheetArea) * 100,
    };
  });

  const totalSheetArea = finalized.length * sheetArea;
  const scrapEfficiencyPercent =
    totalSheetArea === 0 ? 100 : (totalUsedArea / totalSheetArea) * 100;

  return {
    sheets: finalized,
    totalSheets: finalized.length,
    scrapEfficiencyPercent,
  };
}
