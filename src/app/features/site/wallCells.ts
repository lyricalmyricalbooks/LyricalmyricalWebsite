// The arithmetic of the Wall (Studio › Shop page › Books › Layout): how far each cell reaches, so the wall never has a hole in
// it whatever the number of books. Drawn by ShopLooks.tsx. From the Colophon designer, 29 December 2026.

/** Across and down on a computer, across on a phone (the wall is two wide there). */
export type WallCell = { across: number; down: number; phone: number };

/** `count` cells over `width` columns: each at least one wide, together exactly the width, the last ones widest. */
function stretch(count: number, width: number): number[] {
  const each = Math.floor(width / count), over = width - each * count;
  return Array.from({ length: count }, (_, i) => each + (i >= count - over ? 1 : 0));
}

/** Rows of a full width, never leaving one cell alone on the last row when the row above can spare one. */
function rowsOf(count: number, width: number): number[] {
  const rows: number[] = [];
  for (let left = count; left > 0; left -= width) rows.push(Math.min(left, width));
  const last = rows.length - 1;
  if (last > 0 && rows[last] === 1 && width > 2) { rows[last] = 2; rows[last - 1] -= 1; }
  return rows;
}

/** The size of each cell, in order. `large`: the first one takes two by two, and few cells beside it grow to fill its rows. */
export function wallCells(count: number, large: boolean, columns = 4, phoneColumns = 2): WallCell[] {
  if (count <= 0) return [];
  const width = Math.max(2, Math.min(6, Math.round(columns) || 4)), big = large && width >= 3;
  const cells: WallCell[] = [];
  const put = (rows: number[], over: number) => { for (const n of rows) for (const across of stretch(n, over)) cells.push({ across, down: 1, phone: 1 }); };
  if (big) {
    const beside = width - 2, room = beside * 2, rest = count - 1;
    cells.push({ across: rest ? 2 : width, down: 2, phone: 2 });
    if (rest === 1) cells.push({ across: beside, down: 2, phone: 1 });
    else if (rest < room) put([Math.ceil(rest / 2), Math.floor(rest / 2)].filter(Boolean), beside);
    else { put([beside, beside], beside); put(rowsOf(rest - room, width), width); }
  } else put(rowsOf(count, width), width);
  if (phoneColumns < 2) return cells.map(c => ({ ...c, phone: 2 }));
  if (large) cells[0].phone = 2;
  // On a phone the cells go two by two, so one left over at the end takes the whole width.
  if ((count - (cells[0].phone === 2 ? 1 : 0)) % 2) cells[cells.length - 1].phone = 2;
  return cells;
}
