export interface CutDemand {
  id: string;
  label: string;
  lengthIn: number;
}

export interface PackedBoardCut {
  demandId: string;
  label: string;
  lengthIn: number;
  startOffsetIn: number;
}

export interface PackedStockBoard {
  boardIndex: number;
  stockLengthIn: number;
  cuts: PackedBoardCut[];
  usedLengthIn: number;
  remainingLengthIn: number;
}

export interface BinPack1DResult {
  stockLengthIn: number;
  kerfIn: number;
  boards: PackedStockBoard[];
  totalBoards: number;
  totalDemandLengthIn: number;
  totalStockLengthIn: number;
  wastePercent: number;
}

export interface SheetDemand {
  id: string;
  label: string;
  widthIn: number;
  heightIn: number;
  moistureResistant: boolean;
}

export interface PlacedSheetCut {
  demandId: string;
  label: string;
  xIn: number;
  yIn: number;
  widthIn: number;
  heightIn: number;
}

export interface PackedSheet {
  sheetIndex: number;
  sheetWidthIn: number;
  sheetHeightIn: number;
  moistureResistant: boolean;
  cuts: PlacedSheetCut[];
  utilizationPercent: number;
}

export interface BinPack2DResult {
  sheets: PackedSheet[];
  totalSheets: number;
  scrapEfficiencyPercent: number;
}

export interface PriceBookItem {
  sku: string;
  name: string;
  unit: string;
  unitPrice: number;
  vendor: string;
}

export interface PriceBook {
  region: string;
  currency: string;
  updatedAt: string;
  items: PriceBookItem[];
}
