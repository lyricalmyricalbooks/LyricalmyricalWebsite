// Which shape a saved design is in, so an old one always opens in a newer website. Every design Studio saves carries
// `designFormat`; a design without the number is older than numbering (format 0). To change how designs are stored, add
// one step to the end of STEPS: it takes a design in the format before it and returns the new shape without editing the
// one it was given. Never change or remove an existing step. A design from a NEWER website is left as it is.
type Step = (design: any) => any;

const STEPS: Step[] = [
  // 0 → 1: only the number itself.
  design => design,
];

export const DESIGN_FORMAT = STEPS.length;

export function designFormatOf(design: any): number {
  const n = design?.designFormat;
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/** The design in today's shape; the very same object when it already is. */
export function upgradeDesign(design: any): any {
  if (!design || typeof design !== "object" || Array.isArray(design)) return design;
  const from = designFormatOf(design);
  if (from >= DESIGN_FORMAT) return design;
  let next = design;
  for (const step of STEPS.slice(from)) next = step(next);
  return { ...next, designFormat: DESIGN_FORMAT };
}
