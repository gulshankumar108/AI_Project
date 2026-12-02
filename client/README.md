# AshaAssist client

## Run locally

1. Copy `.env.example` to `.env` and set the Firebase web app configuration.
2. From this directory, run `npm install` and `npm run dev`.
3. Keep the app open and use **Prepare Nano** while connected if offline chat is needed later.

## Hybrid chat

Chat uses one Firebase AI Logic model in `PREFER_IN_CLOUD` mode. It tries the
Google AI cloud model first and uses Gemini Nano through Chrome's built-in
Prompt API when Firebase reports a supported cloud failure and the local model
is available. The chat shows the inference source for each response.

Offline Gemini Nano requires a compatible Chrome version/device. Use **Prepare
Nano** while online to complete its initial download. The browser may not offer
the Prompt API on every device. Firebase AI Logic also requires App Check for
requests; use its debug provider/token for local development. The PWA service
worker is registered in production builds; serve the production app from
localhost or HTTPS for offline app-shell access.

## Topic questions

Opening a featured or library topic shows its health guide and a contextual
**Ask about this topic** chat on the same page. Follow-up questions use the
guide's sections as context and the same Firebase AI Logic hybrid model.

## ASHA visit notes

In **Record a visit**, write or dictate the visit in the description box.
**Speak offline** uses Speech Recognition with on-device language packs. Use
**Prepare Hindi/English offline voice** once while connected; after the pack is
installed, dictation runs on the device without internet. **Speak online** uses
the browser's remote speech service, requires internet, and sends audio to that
service. Choose **Organize with AI** to draft the date, notes, and observations.
The household is selected separately. Review and edit the suggested fields
before saving. Avoid entering patient-identifying details; while online,
Firebase may process the description using cloud AI.
