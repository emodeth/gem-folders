<p align="center">
  <img src="assets/icon.png" alt="Gemfolders — blue folder with Gemini diamond" width="160" height="160" />
</p>

<h1 align="center">Gemfolders</h1>

<p align="center">
  <strong>Organize your Gemini conversations and ideas in one place.</strong>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/gemini-folders-bookmarks/dnlonnjaceadodcffgillnlkgfoaclfi">
    <img src="https://img.shields.io/badge/Chrome_Web_Store-Install-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Chrome Web Store" />
  </a>
  &nbsp;
  <a href="https://www.gemfolders.com">
    <img src="https://img.shields.io/badge/Website-gemfolders.com-FF6F61?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Website" />
  </a>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/gemini-folders-bookmarks/dnlonnjaceadodcffgillnlkgfoaclfi">
    <img src="https://img.shields.io/chrome-web-store/rating/dnlonnjaceadodcffgillnlkgfoaclfi?style=flat-square&label=Rating" alt="Chrome Web Store Rating" />
  </a>
  <a href="https://chromewebstore.google.com/detail/gemini-folders-bookmarks/dnlonnjaceadodcffgillnlkgfoaclfi">
    <img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fwww.gemfolders.com%2Fapi%2Fbadge%2Fusers&style=flat-square&label=Users" alt="Chrome Web Store Users" />
  </a>
  <a href="https://chromewebstore.google.com/detail/gemini-folders-bookmarks/dnlonnjaceadodcffgillnlkgfoaclfi">
    <img src="https://img.shields.io/chrome-web-store/v/dnlonnjaceadodcffgillnlkgfoaclfi?style=flat-square&label=Version" alt="Chrome Web Store Version" />
  </a>
  <img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" alt="License" />
</p>

---

Stop losing important threads. Gemfolders is a browser extension that brings structure to your Google Gemini workflow with native folders, instant search, and bookmarks — all directly inside Gemini's sidebar.

## 🛠️ What's New in v2.0.7

- **Google sign-in works again** — Signing in with Google no longer fails with "Failed to authenticate with Google".
- **No stray scrollbar** — The side panel no longer shows a horizontal scrollbar.
- **Calmer folder button** — The folder button on a chat uses the same neutral color as the bookmark button, and fills in when the chat is in a folder.
- **Clearer wording** — Taking a chat out of a folder now says "Remove" instead of "Delete". The chat itself is never deleted.

## ✨ Features

- **📁 Custom Folders** — Create, rename, and color-code folders to categorize chats by project, topic, or client.
- **🔖 Bookmarks** — Pin important conversations for instant one-click access.
- **🔍 Search** — Instantly find past chats by title or keyword. No more endless scrolling.
- **🖱️ Drag & Drop** — Move chats between folders effortlessly.
- **⚡ Native Sidebar Integration** — Blends seamlessly into Gemini's interface without disrupting your flow.
- **🌗 Theme Aware** — Automatically adapts to Gemini's light and dark modes.
- **🔒 Privacy-Focused** — Without an account, your folders and bookmarks stay local in your browser. We never collect or share your chat content.
- **🔄 Cloud Sync** — Sign in to back up your folders and bookmarks and use them on any computer.
- **📤 Export** — Download your folders, bookmarks, and cached chat info as a JSON file at any time.

## 💎 Plans

|                                   | Folders   | Bookmarks | Subfolder depth | Cloud sync |
| --------------------------------- | --------- | --------- | --------------- | ---------- |
| Without an account                | 5         | 5         | 1 level         | —          |
| Free account                      | 10        | 10        | 2 levels        | ✓          |
| Pro (monthly, yearly or lifetime) | Unlimited | Unlimited | Unlimited       | ✓          |

See current pricing at [gemfolders.com](https://www.gemfolders.com).

## 🚀 Getting Started

Install Gemfolders from the [Chrome Web Store](https://chromewebstore.google.com/detail/gemini-folders-bookmarks/dnlonnjaceadodcffgillnlkgfoaclfi) — it's free to get started.

## 🛠️ Development

To set up a local development environment:

1. **Clone & Install**

   ```bash
   git clone https://github.com/emodeth/gemfolders.git
   cd gemfolders
   pnpm install
   ```

2. **Environment Setup**

   ```bash
   cp .env.example .env
   ```

   Fill in your Supabase credentials in `.env`.

3. **Run Development Server**

   ```bash
   pnpm dev
   ```

4. **Load in Chrome**
   - Navigate to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the `build/chrome-mv3-dev` directory
   - Changes will hot-reload automatically

5. **Edge and Firefox builds**

   ```bash
   pnpm build:chrome    # build/chrome-mv3-prod (same as pnpm build)
   pnpm build:edge      # build/edge-mv3-prod
   pnpm build:firefox   # build/firefox-mv3-prod (drops oauth2 and externally_connectable)
   pnpm package:all     # builds all three and writes build/<target>-mv3-prod.zip
   ```

   - Load the Edge build from `edge://extensions` ("Load unpacked").
   - Load the Firefox build from `about:debugging#/runtime/this-firefox` ("Load Temporary Add-on", pick `manifest.json`).
   - Google sign-in on Edge and Firefox uses `identity.launchWebAuthFlow` and needs `PLASMO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (a Google "Web application" OAuth client whose authorized redirect URIs include the value of `chrome.identity.getRedirectURL()` for that browser). Without it, those builds hide the Google button and offer the email link only. Chrome keeps using `getAuthToken` and `manifest.oauth2`.

6. **Feature Flags**

   `src/lib/featureFlags.ts` has two switches you can turn off if Supabase is unavailable:
   - `AUTH_ENABLED` — shows the Account tab (sign-in and sync)
   - `PAYWALL_ENABLED` — enforces plan limits and shows upgrade prompts

6. **Supabase Edge Functions**

   The functions live in `supabase/functions`. Deploy them with the Supabase CLI:

   ```bash
   supabase functions deploy google-auth --project-ref <your-project-ref>
   ```

   `supabase/config.toml` turns off JWT verification for `google-auth`, because the extension calls it before the user has a session.

## 🧱 Tech Stack

| Layer     | Technology                                                               |
| --------- | ------------------------------------------------------------------------ |
| Framework | [Plasmo](https://docs.plasmo.com/)                                       |
| UI        | [React](https://reactjs.org/) + [Tailwind CSS](https://tailwindcss.com/) |
| Backend   | [Supabase](https://supabase.com/) (auth & sync)                          |
| Icons     | [Lucide React](https://lucide.dev/)                                      |
| Tree View | [React Arborist](https://github.com/brimdata/react-arborist)             |

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.

## 👤 Author

**Emirhan Keskin**

## 🔗 Links

- 🌐 **Website:** [gemfolders.com](https://www.gemfolders.com)
- 🏪 **Chrome Web Store:** [Install Gemfolders](https://chromewebstore.google.com/detail/gemini-folders-bookmarks/dnlonnjaceadodcffgillnlkgfoaclfi)
- 📺 **Demo Video:** [Watch on YouTube](https://youtu.be/zsiw4Z9-ajI?si=hXfGFZyc7mnl7jCU)
- 📧 **Contact:** emirhankeskindev@gmail.com
- 🔐 **Privacy Policy:** [gemfolders.com/legal/privacy](https://www.gemfolders.com/legal/privacy)

---

<p align="center">
  <sub><em>Not affiliated with Google or Gemini.</em></sub>
</p>
