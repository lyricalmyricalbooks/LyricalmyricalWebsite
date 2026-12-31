import { COPY_SCHEMA } from "./storeCopySchema";

/**
 * Every editable string's default, without the names and hints Studio shows beside them. A build works this list out once and
 * ships only the result (vite.config.ts › shopWordsOnly), so shoppers don't download the owner's notes with each page.
 */
export const WORD_DEFAULTS: Record<string, string> = Object.fromEntries(COPY_SCHEMA.flatMap((g) => g.fields.map((f) => [f.key, f.default])));
