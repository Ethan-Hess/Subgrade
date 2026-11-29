import type { BinPack1DResult, CutDemand, PackedStockBoard } from "./types.js";

export const DEFAULT_SAW_KERF_IN = 0.125;
export const STANDARD_STOCK_LENGTHS_IN = [96, 120, 144] as const;

/**
 * First-Fit Decreasing (FFD) 1D cutting-stock optimization with saw kerf compensation.
 */
export function pack1DLumber(
  demands: readonly CutDemand[],
  stockLengthIn = 96,
  kerfIn = DEFAULT_SAW_KERF_IN,
): BinPack1DResult {
  const sorted = [...demands].sort((a, b) => b.lengthIn - a.lengthIn);
  const boards: PackedStockBoard[] = [];

  for (const demand of sorted) {
    if (demand.lengthIn > stockLengthIn) {
      throw new Error(
        `Cut demand "${demand.label}" (${demand.lengthIn}") exceeds stock length (${stockLengthIn}").`,
      );
    }

    let placed = false;
    for (const board of boards) {
      const kerfNeeded = board.cuts.length > 0 ? kerfIn : 0;
      if (board.remainingLengthIn >= demand.lengthIn + kerfNeeded) {
        const startOffsetIn = board.usedLengthIn + kerfNeeded;
        board.cuts.push({
          demandId: demand.id,
          label: demand.label,
          lengthIn: demand.lengthIn,
          startOffsetIn,
        });
        board.usedLengthIn = startOffsetIn + demand.lengthIn;
        board.remainingLengthIn = stockLengthIn - board.usedLengthIn;
        placed = true;
        break;
      }
    }

    if (!placed) {
      boards.push({
        boardIndex: boards.length + 1,
        stockLengthIn,
        cuts: [
          {
            demandId: demand.id,
            label: demand.label,
            lengthIn: demand.lengthIn,
            startOffsetIn: 0,
          },
        ],
        usedLengthIn: demand.lengthIn,
        remainingLengthIn: stockLengthIn - demand.lengthIn,
      });
    }
  }

  const totalDemandLengthIn = demands.reduce((acc, item) => acc + item.lengthIn, 0);
  const totalStockLengthIn = boards.length * stockLengthIn;
  const wastePercent =
    totalStockLengthIn === 0 ? 0 : (1 - totalDemandLengthIn / totalStockLengthIn) * 100;

  return {
    stockLengthIn,
    kerfIn,
    boards,
    totalBoards: boards.length,
    totalDemandLengthIn,
    totalStockLengthIn,
    wastePercent,
  };
}
