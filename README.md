# RUUP?

RUUP? is an adults-only nighttime app. Your night isn’t over. Meet tonight.

Set your profile. Set your standards. Join the dance floor.

This branch is a **browser-only GitHub Pages preview**. It stores everything in `localStorage`. There is no server, no account sync, and no real nearby users. Discovery cards are fictional demo profiles.

Open the hosted preview at [https://calderpowers-lgtm.github.io/ruup/](https://calderpowers-lgtm.github.io/ruup/).

## Browser preview

- Welcome, 18+ account creation, and a clearly labeled selfie-verification simulation
- Five-photo profiles, including iPhone camera-roll uploads compressed in the browser
- Private standards, daytime closed screen, and nighttime **Join the dance floor**
- Photo-first fictional discovery, pass, undo, requests, chats, leave, 7 a.m. reset, settings, blocking, reporting, and account deletion
- **Preview Controls** to switch Night (11:30 PM), Day (2:00 PM closed screen), Trigger 7 AM Reset, and Reset Demo Data

The full-stack server/Supabase app lives on `cursor/dance-floor-brief-c773`.

## Local static build

```bash
npm install
BASE_PATH=/ruup npm run build
```

The static site is written to `out/`. Serve that folder under `/ruup/` to match GitHub Pages.

## GitHub Pages

1. Push this branch to `https://github.com/calderpowers-lgtm/ruup`.
2. In the repository settings, set Pages to deploy from GitHub Actions.
3. The workflow in `.github/workflows/pages.yml` builds with `BASE_PATH=/ruup` and publishes `./out`.

## Night rules

- Discovery and messaging run from 10:00 p.m. to 7:00 a.m. in the user's IANA time zone.
- At 7:00 a.m., dance-floor sessions end, requests and chats disappear from the app, and nightly passes reset.
- Accounts, profiles, verification, preferences, blocks, and reports remain in this browser.
- Leaving the dance floor removes tonight’s visible session immediately. Closing the app is not leaving.
- Messages leaving the app does not mean screenshots or copies outside RUUP? vanish.

## Privacy

This preview never sends profile data to a server. Transgender identity is optional, private, and never inferred from photos. Undisclosed identity is never treated as confirmed cisgender. Verification in this build is a browser simulation and does not guarantee there are no fake profiles. 18+ eligibility is a separate gate.
