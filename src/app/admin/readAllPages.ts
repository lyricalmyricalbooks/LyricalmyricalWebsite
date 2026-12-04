// Reads a whole Firestore query in pages, so an admin list never quietly stops at a fixed count.
// Pure about Firestore: the caller passes one page reader (`after` = the last document of the previous page,
// or null for the first page); this keeps going until a page comes back short.
export const PAGE_SIZE = 1000;

export async function readAllPages<D>(readPage: (after: D | null, pageSize: number) => Promise<D[]>, pageSize = PAGE_SIZE): Promise<D[]> {
  const out: D[] = [];
  let after: D | null = null;
  for (;;) {
    const page = await readPage(after, pageSize);
    out.push(...page);
    if (page.length < pageSize) return out;
    after = page[page.length - 1];
  }
}
