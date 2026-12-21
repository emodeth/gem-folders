# Chrome Web Store: Privacy practices tab

Ready-to-paste answers for the **Privacy practices** tab of the Chrome Web Store developer dashboard. Each answer below matches the code on `feat/analytics` (`package.json` manifest, `src/lib/analyticsBackground.ts`, `src/lib/analyticsSchema.ts`, `src/lib/storage.ts`, `src/lib/cloudStorage.ts`). Update this file if any of those change.

---

## Single purpose description

```
Gemfolders organizes Google Gemini chats. It adds folders, subfolders (drag & drop), bookmarks and search to the Gemini sidebar, with optional cloud sync of that organization when the user signs in.
```

---

## Permission justifications

### `storage`

```
Stores the user's folders, subfolders and bookmarks (chat titles and chat URLs) and the extension's settings locally in chrome.storage.local, so the organization persists between sessions and works without an account. It also keeps a random install ID and the user's analytics opt-out choice.
```

### `identity`

```
Used only for the optional "Sign in with Google" button. chrome.identity.getAuthToken obtains a Google sign-in token (email and basic profile scopes only), which is exchanged for a Supabase session so the user's folders and bookmarks can be synced to their account. The extension never uses identity without the user clicking sign-in.
```

### Host permission: `https://gemini.google.com/*`

```
Gemfolders works inside Google Gemini. It injects the folders, bookmarks and search UI into the Gemini sidebar and reads the titles and URLs of the chats the user chooses to organize or bookmark. It does not read or transmit chat messages.
```

### Host permission: `https://jqiqlsdtubcacdfyxbqz.supabase.co/*`

```
This is the extension's own Supabase backend. It is used for optional sign-in (Google or email magic link), for syncing the signed-in user's folders and bookmarks to their account (row-level security, owner-only access), and for checking the user's subscription status. Nothing is sent here unless the user signs in.
```

### Host permission: `https://eu.i.posthog.com/*`

```
Sends anonymous product usage events to PostHog (EU region): feature usage counts (for example "folder created" or "search used", with numbers such as total folder count) and errors when Gemini's page layout changes and breaks the integration. Events carry a random install ID, which is linked to the Supabase account ID if the user signs in. Email addresses, chat content, chat titles, folder names and prompts are never sent. Users can turn this off in Settings ("Share anonymous usage data").
```

---

## Remote code

**Are you using remote code?** No, I am not using remote code.

```
All JavaScript is bundled in the extension package. The extension only exchanges JSON data with its Supabase backend and PostHog; it never downloads or evaluates remote code.
```

---

## Data usage

### What user data do you plan to collect from users now or in the future?

| Category | Check? | Why |
|---|---|---|
| Personally identifiable information | **Yes** | The user's email address, only if they sign in (Google or magic link), used for authentication in Supabase and passed to Polar.sh for purchases. It is **not** sent to analytics. |
| Health information | No | |
| Financial and payment information | No | Payments are completed on Polar.sh's checkout. The extension never sees or stores card or bank details; it only reads whether the account has Pro. |
| Authentication information | **Yes** | The Supabase session (access/refresh token) and the Google sign-in token used to create it, kept only to keep the user signed in. |
| Personal communications | No | Chat messages are never read or transmitted. |
| Location | No | |
| Web history | No | The extension does not record browsing history. It only stores the URLs of Gemini chats that the user explicitly puts in a folder or bookmarks. |
| User activity | **Yes** | Anonymous feature usage counts sent to PostHog (e.g. folder created, search used, paywall viewed) and layout-breakage errors. No clicks, keystrokes or page content. Opt-out in Settings. |
| Website content | No (see owner note) | |

### What is NOT collected (state this if a free-text field is offered)

```
Gemfolders never collects or sends chat messages, prompts, chat titles, folder names or email addresses to analytics. Analytics events contain only feature usage counts, extension version, browser, UI language, plan tier, days since install and Gemini layout-breakage errors, keyed by a random install ID (linked to the Supabase account ID after sign-in). Users can turn analytics off in Settings ("Share anonymous usage data"; on by default). The uninstall survey on gemfolders.com sends only the selected reason, extension version, browser, days since install and whether a comment was written.
```

> **Owner note (please decide before submitting):** when a user is signed in, their folders and bookmarks, which include **chat titles and chat URLs**, are synced to Supabase under their own account (RLS, owner-only). This is user-initiated storage for the product's single purpose, not analytics, but Google's "Website content" category covers "text … or hyperlinks" from pages. If you want to be conservative, also tick **Website content**; the extra box does no harm. Also check whether PostHog's "Discard client IP data" project setting is on: the extension never sends an IP property, but PostHog can see the request IP of any HTTP call unless that setting is enabled.

### Certifications (tick all three)

- [x] I do not sell or transfer user data to third parties, outside of the approved use cases.
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes.

---

## Privacy policy URL

Use the existing privacy policy on gemfolders.com. Make sure it mentions PostHog (EU), the random install ID linked to the account ID after sign-in, the Settings opt-out, Supabase sync and Polar.sh payments, so it matches the answers above.
