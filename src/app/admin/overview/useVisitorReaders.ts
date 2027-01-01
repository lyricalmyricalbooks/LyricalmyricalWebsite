// Visitors › Readers, worked out once for the computer's page and the phone's.
import { useMemo, useState } from "react";
import { adminApi } from "../api";
import { visitorMix } from "./overviewVisitors";
import { recordedSince } from "./overviewTraffic";
import type { VisitorsInput } from "./useVisitors";
import { bookIsShown, buyersOf, countryRows, lookedOnly, missedSearches, timeToBuy, withWord } from "./visitorReaders";

export function useVisitorReaders(input: VisitorsInput) {
  const { daily, dailyAll, report } = input.visits, { books, current, paid, range } = input, google = input.trafficSource === "google" ? report : null;
  // The books on the page are read again only later, so an added word is remembered here.
  const [added, setAdded] = useState<string[]>([]);
  const mix = useMemo(() => (google ? visitorMix(google)?.current || null : null), [google]), buyers = useMemo(() => (paid && current ? buyersOf(paid, current, range.startKey) : null), [paid, current, range.startKey]);
  const countries = useMemo(() => (current ? countryRows(google, current) : null), [google, current]), waits = useMemo(() => (current ? timeToBuy(current) : null), [current]);
  const searches = useMemo(() => (books && dailyAll ? missedSearches(daily, books) : null), [daily, dailyAll, books]);
  /** Puts the word on a book, so the next person who types it finds that book. */
  const addWord = async (words: string, id: string) => {
    // Read now: the books on the page may be older than a word added a moment ago.
    const book: any = await adminApi.getBook(id);
    if (!book) throw new Error("That book is no longer here.");
    const tags = withWord(book, words);
    if (tags) await adminApi.updateBook(id, { title: book.title, tags }, book);
    setAdded(was => [...was, words]);
  };
  const findable = useMemo(() => (books || []).filter(bookIsShown).sort((a, b) => String(a.title).localeCompare(String(b.title))), [books]);
  return { mix, buyers, countries, looked: countries ? lookedOnly(countries) : null, waits, searches: searches?.filter(s => !added.includes(s.words)) || null, searchesCounted: !!dailyAll && !!(recordedSince(dailyAll, "noResults") || recordedSince(dailyAll, "searches")), findable, addWord };
}
