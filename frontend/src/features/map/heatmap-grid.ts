export interface GridCellLike {
  row: number;
  col: number;
}

export interface RiskCellLike extends GridCellLike {
  risk: readonly number[];
}

export function buildNearestCellMap(
  rows: number,
  cols: number,
  cells: readonly GridCellLike[],
): Int32Array {
  const nearest = new Int32Array(rows * cols);
  if (cells.length === 0) {
    return nearest;
  }

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      let bestIndex = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (let index = 0; index < cells.length; index += 1) {
        const cell = cells[index];
        const rowDelta = row - cell.row;
        const colDelta = col - cell.col;
        const distance = rowDelta * rowDelta + colDelta * colDelta;
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = index;
        }
      }
      nearest[row * cols + col] = bestIndex;
    }
  }

  return nearest;
}

export function buildHourGrid(
  rows: number,
  cols: number,
  nearest: Int32Array,
  cells: readonly RiskCellLike[],
  hour: number,
): Uint8Array {
  const values = new Uint8Array(rows * cols);
  const hourCount = cells[0]?.risk.length ?? 1;
  const safeHour = Math.max(0, Math.min(hour, hourCount - 1));
  for (let index = 0; index < values.length; index += 1) {
    const cell = cells[nearest[index] ?? 0];
    const value = cell?.risk[safeHour];
    values[index] = typeof value === "number" ? value : 0;
  }
  return values;
}
