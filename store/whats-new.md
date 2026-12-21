# What's new: next release

Release notes for the next version (after 2.0.7). Paste the "Store / website" block into the Chrome Web Store description update or the gemfolders.com changelog; the "Details" section is for GitHub releases.

## Store / website (short)

```
What's new in Gemfolders
• Fixed: purchases now always unlock Pro correctly.
• New, simpler pricing: Lifetime $29.99 one-time, or Monthly $3.99.
• Try Pro free for 7 days when signed in.
• Privacy-friendly anonymous usage stats, with an opt-out in Settings.
• A notice if a Gemini layout change affects Gemfolders.
• New welcome page and clearer guidance for creating your first folder.
• New languages: Português (Brasil), Français and 日本語 (planned in this release).
• Coming: Microsoft Edge and Firefox support.
```

## Details

### Fixes
- **Payments webhook fixed.** The Polar.sh webhook was rebuilt and checkouts are now linked to your account, so a completed purchase always unlocks Pro.

### Pricing and Pro
- **Simpler pricing.** Two options: **Lifetime $29.99** (one-time payment) or **Monthly $3.99**.
- **7-day free trial.** Signed-in users can try every Pro feature free for 7 days.

### Privacy
- **Anonymous usage analytics with an opt-out.** Gemfolders now sends anonymous feature usage counts and layout-breakage errors to PostHog (EU) to help us fix problems faster. It never sends chat content, chat titles, folder names, prompts or your email. Turn it off any time in **Settings → Share anonymous usage data**.

### Reliability
- **Gemini layout-change notice.** If Google changes Gemini's page in a way that breaks part of the integration, Gemfolders now tells you, instead of failing silently, while we ship a fix.

### Getting started
- **Welcome page** after install that explains the basics.
- **Better first-folder guidance** so new users find "Create folder" right away.

### Languages
- **Português (Brasil), Français, 日本語**: planned in this release.

### Coming
- **Microsoft Edge and Firefox** support is on the way.
