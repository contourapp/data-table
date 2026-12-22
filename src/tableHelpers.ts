export const hasMoreRows = (
  loadedCount: number,
  totalRowCount?: number,
): boolean => totalRowCount === undefined || loadedCount < totalRowCount;
