# The practice copy of the phone admin

One page to try the admin's phone app on before anything goes live. It is the real app (`src/app/admin/phone/` inside the
real `Dashboard.tsx`) with no shop behind it.

```
PHONE_TRY=/tmp/practice pnpm exec vite build --config scripts/phone-try/vite.config.mjs
pnpm run test:practice   # builds it and uses it in a locked-down frame (CI's phone-app job)
```

Open `index.html` of the built folder from a web server. It works as files of a private page: relative addresses, no network.

- **Real in it:** the press's book titles and covers, and some prices (`shop.js`, `covers/`). Stock is made up.
- **Made up:** every order, reader, message, figure and setting (`../admin-shots/seed.js`), with the same answers the screenshots use.
- **The server** is `stand-in/server.js`: it answers every call in the page and writes to the pretend database, so a change shows
  at once and is gone on reload. Anything that would reach someone, spend money or leave the page says "Practice page".
- **Not in it:** the page editor (Studio).
- **Signed in** as nobody: `vite.config.mjs` opens the debug door for this build only. No key, address or email of the shop's is
  in the files, and `check.mjs` fails if one appears.

A new server call needs an answer in `stand-in/server.js`, or the page says it isn't in the practice copy.
