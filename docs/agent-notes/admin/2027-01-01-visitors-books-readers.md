# Visitors › Books and Readers (stage 4 of the analytics plan)

- **The shop's own count:** `bookDid` on the day, one map: `<book>:photos`, `<book>:details` (`funnelApi.trackBookDid`) and `<book>:from:<source>` (beside `bookViews`). Once per book and session. Google's press counts fill in for earlier days and are never shown above the openings.
- **Google:** `bookSources` is a ninth, optional batch (a batch holds five reports). Empty or refused falls back to the shop's count.
- **Verdicts** (`bookLines` in `visitorBooks.ts`): each book beside the average of the books that could be bought. A book that can't be bought is never judged on its bags.
- **Bought** is web orders holding the book, the same orders the list behind it opens; gift cards and bookshops left out.
- **First 30 days:** only for a book that came out after the shop began counting. Sales are of those days alone, so pre-orders from before are not in it.
- **Bought together:** over every web order ever, twice at least. "Suggest them together" opens the first book at its recommendations; nothing is saved for the owner.
- **Readers:** new and returning visitors are Google's only. Time to buy reads `acquisition.firstAt`, kept since `FIRST_VISIT_SINCE`; earlier orders are left out.
- **Searches that found nothing:** a word that finds a book today is dropped. "Add to a book" adds it to the book's tags (`adminApi.updateBook`).
