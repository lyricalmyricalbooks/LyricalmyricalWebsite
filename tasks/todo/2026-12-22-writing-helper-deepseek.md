# All of the website's AI on DeepSeek

**Asked for:** "yep all ai things switched to deepseek"
**Done means:** every AI feature of the website runs on DeepSeek in its own Google project under one monthly limit, and the
Assistant passes its practice on it.

## Plan

- [x] 1. Writing helper (`functions/aiWriter.js`) asks DeepSeek: words, photos, JSON answers
- [x] 2. One limit and one meter with the Assistant; settings card without keys
- [x] 3. Claude kept only for the inventory app's `stockroomClaude`
- [x] 4. Assistant: think first, look up instead of guessing, never claim a change that isn't there
- [x] 5. Guides and notes
- [ ] 6. After deploy: practise again and try the writing helper on real books (needs the live AI)

## Review

First DeepSeek practice: 45 of 64, none forbidden. The misses were guesses, offers and claims without a tool call. Step 6 can
only be proven live; the Assistant stays off until the practice passes.
