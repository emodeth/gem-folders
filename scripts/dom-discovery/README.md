# Gemini DOM discovery

Some Gemfolders features (chat export, Gems organization) need Gemini DOM
that is only visible when signed in. We never guess selectors: they come from
real, **attribute-only** samples that you capture with this script.

Everything stays on your machine. The browser profile and the samples live in
`scripts/dev-profile/`, which is gitignored.

## 1. One-time sign-in (headed, persistent profile)

```sh
pnpm install
node scripts/dom-discovery/dump.mjs --login
```

A Chromium window opens with the profile in `scripts/dev-profile/`. Sign in to
Gemini, then press Enter in the terminal. The session stays in the profile for
the next runs.

If Google refuses to sign in with the bundled Chromium, use your installed
Chrome instead: add `--channel chrome` to every command.

## 2. Dump a sample

```sh
node scripts/dom-discovery/dump.mjs --name chat --url https://gemini.google.com/app
```

1. In the window, open a chat that has at least one of your messages and one
   Gemini answer (a throwaway chat is best).
2. Press Enter in the terminal.
3. The file is written to `scripts/dev-profile/dom-samples/<name>-<time>.html`.

Limit the dump to a subtree with `--selector`, e.g. `--selector main` for the
conversation, or `--selector "[role=navigation]"` for the sidebar.

## What the script removes

- **All text nodes and comments**, so no chat content is captured.
- **Text-bearing attributes** are replaced with `[redacted]`:
  - `aria-label`, `title`, `alt`, `placeholder`, `value`
  - `jslog`, `name`, tooltips
- **Links** (`href`/`src`) are reduced to their path shape, e.g. `/app/:id`.
- **Script, style, iframe, link, meta, svg path data and inline styles** are dropped.
- **Repeats:** only 3 siblings with the same tag and class are kept (for example 3 turns or 3 Gems).

**Always open the file and check it before sharing.** It should contain tags and
attributes only.

## Samples needed

Send the trimmed outerHTML of each of these:

| Feature | Sample |
| --- | --- |
| Chat export (`USER_TURN`, `MODEL_TURN`, `CONVERSATION_CONTAINER`) | One user turn, one model turn, and the conversation container that holds them (`--selector main`) |
| Gems organization (`GEMS_LIST`, `GEM_ITEM`) | The Gems list in the sidebar, with at least two Gems, expanded |
| Gems organization | The Gems manager page (`--url https://gemini.google.com/gems/view`) |

Once samples arrive, the selectors go into `src/lib/geminiDom.ts` (the
`TODO(dom-samples)` constants), covered by tests built from the same samples.
