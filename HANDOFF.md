# Childfree Space — Session Handoff

## What This Is

Childfree Space is a standalone Vue 3 app extracted from Childfree Connection (CFC). It lives at `/Users/b1llstar/Documents/GitHub/Childfree_Space` and deploys to `childfree.space` via Firebase Hosting. It shares the same Firebase project (`childfree-connection-v3`) as CFC but uses separate Firestore collections (`spaceUsers`, `spaceUsernames`, `servers`, `dmConversations`).

CFC repo: `/Users/b1llstar/Documents/GitHub/Childfree_Connection_Vue_Edition`  
CFS repo: `/Users/b1llstar/Documents/GitHub/Childfree_Space`  
CFC branch with Space work: `mobile-nav`

---

## What's Done

### Phase 0 — Standalone App
- Vue 3 + Vite project scaffolded, Firebase v3 credentials wired
- All Space views copied: `SpaceLoginPage`, `SpaceSignupPage`, `SpaceOnboardingPage`, `SpaceApp` (renamed from DirectMessagesPageV3)
- Display name resolution refactored: reads `spaceUsers/{uid}` first, falls back to `users/{uid}` avatar
- Router: `/login` → `/signup` → `/onboarding` → `/` (SpaceApp)
- Embed shim: `?embedded=true` hides chrome, accepts CFC Firebase ID token via `postMessage`
- All CFC-specific deps (Capacitor, push notifications, karma service) stubbed out
- Firebase Hosting config: `firebase.json` + `.firebaserc` targeting `childfree-space` site on v3 project
- Deploy script: `scripts/deploy.sh` — runs `npm run build && firebase deploy --only hosting:childfree-space`

### Phase 1 — Bridge Mechanics
- **User profile hover card** — clicking any avatar/username anywhere in the app opens a popover showing: avatar banner, display name, @spaceUsername, CF Verified badge (green), karma tier badge (gold), member since date, Message button, Add Friend button, Connect on CFC button (placeholder, disabled), Block/Unblock. Badges load async via `spaceUserService.getCFCBadges(uid)` which reads `users/{uid}` from CFC.
- **Karma sync toggle** — EXISTS BUT NEEDS TO BE REMOVED (see below). Currently an opt-in toggle in a Space Settings modal. Decision was made to remove it and make sync automatic for linked accounts.
- **`awardSpaceKarma` Cloud Function** — added to `functions/index.js` in CFC repo. Validates `cfcLinked`, enforces daily caps per action type, writes karma to `users/{uid}` as `"Community participation"` label. No Space content crosses over.
- **CFC iframe embed** — `/space` route in CFC loads `SpaceEmbedPage.vue` which fetches a fresh Firebase ID token and passes it to `childfree.space/?embedded=true&token=...`
- **Cross-frame unread badge** — `totalDMUnread` watcher in SpaceApp posts `cfs-unread-count` to parent frame when embedded. CFC's `VuetifyNavDrawer` listens via `postMessage` and shows a purple badge on the Space nav item.

---

## Immediate Task: Remove Karma Sync Toggle

**Decision:** The toggle was wrong UX. Karma should sync automatically for any user with `cfcLinked: true` in their `spaceUsers` doc. No toggle needed. The transparency is in the CFC karma history showing "Community participation" entries — not a settings screen.

**The "unlink" escape hatch** (privacy concern): Instead of a toggle, frame it as "Unlink from Childfree Connection" — a bigger, deliberate action that severs the bridge entirely. This is the right answer for users who want full anonymity in Space with no CFC footprint.

### What to remove from `SpaceApp.vue`:
1. The Space Settings modal (template block starting with `<Transition name="modal-fade">` around line 1636 — the one containing `space-settings-modal`)
2. The settings button in the user panel (the hamburger icon button with `title="Space Settings"` around line 245 — there are two instances, one around line 582 too)
3. These reactive refs and functions (around lines 4555–4568):
   ```js
   const showSpaceSettings = ref(false)
   const karmaSync = ref(false)
   async function loadKarmaSync() { ... }
   async function toggleKarmaSync() { ... }
   ```
4. The `loadKarmaSync()` call in `onMounted` (around line 5255)
5. All `.ssm-*` CSS classes and `.space-settings-modal` CSS (around lines 6838–6900+)
6. The `.modal-backdrop` CSS if it's only used by this modal (check first — it may be shared)

### What to change in `functions/index.js` (CFC repo):
The `awardSpaceKarma` function currently checks `spaceSnap.data().karmaSync`. Change this check to `spaceSnap.data().cfcLinked` instead — automatic for all linked accounts, no toggle field needed.

```js
// BEFORE:
if (!spaceSnap.exists || !spaceSnap.data().karmaSync) {
  return { awarded: false, reason: 'karmaSync not enabled' }
}

// AFTER:
if (!spaceSnap.exists || !spaceSnap.data().cfcLinked) {
  return { awarded: false, reason: 'not linked to CFC' }
}
```

---

## Phase 2 — Next Up (Community Features)

11. **Message pinning** — per-channel pinned messages. Firestore: add `pinned` subcollection to `servers/{id}/channels/{id}`. UI: pin button on message hover, pinned messages bar at top of channel.
12. **Unread channel dots** — bold channel name + dot indicator for channels with unread messages. Requires tracking last-read timestamp per user per channel in `spaceUsers/{uid}/channelReads/{channelId}`.
13. **User roles + colored names** — Moderator, Verified CF flair in member list and messages. Roles stored on server membership doc.
14. **Thread replies** — forked sub-conversations off a message.

## Phase 3 — Childfree-Specific

15. **CF Verified badge in messages** — small icon next to names for verified members. Blocked until Phase 2 hover card proven stable (badges only in hover card for now per strategy doc — this relaxes that constraint once hover card is solid).
16. **Anonymous channels** — `anonymous: true` flag on channel doc strips Space username from messages, shows "Anonymous". Real account still logged server-side for moderation.
17. **"Connect on CFC"** — mutual opt-in match request. The button already exists in the hover card (disabled placeholder). When built: tapping it sends a request stored in Firestore, neither profile revealed until both accept.

---

## Deployment

DNS is currently propagating for `childfree.space` (TTL set to 300). Once verified:

```bash
# From Childfree_Space directory:
./scripts/deploy.sh

# Which runs:
npm run build
firebase deploy --only hosting:childfree-space
```

Firebase Hosting site name: `childfree-space` on project `childfree-connection-v3`.  
Custom domain connected via Namecheap Basic DNS → Firebase A records.

The `awardSpaceKarma` Cloud Function in CFC has not been deployed yet. Deploy when ready:
```bash
# From Childfree_Connection_Vue_Edition/functions:
firebase deploy --only functions --project childfree-connection-v3
```

---

## Key Files

| File | Purpose |
|------|---------|
| `Childfree_Space/src/views/SpaceApp.vue` | Main app shell (8800+ lines) |
| `Childfree_Space/src/views/SpaceLoginPage.vue` | Login UI |
| `Childfree_Space/src/views/SpaceSignupPage.vue` | Signup UI |
| `Childfree_Space/src/views/SpaceOnboardingPage.vue` | Username/avatar picker |
| `Childfree_Space/src/services/spaceUserService.js` | spaceUsers CRUD + getCFCBadges |
| `Childfree_Space/src/router/index.js` | Route guards |
| `Childfree_Connection_Vue_Edition/src/views/SpaceEmbedPage.vue` | CFC iframe wrapper |
| `Childfree_Connection_Vue_Edition/src/components/VuetifyNavDrawer.vue` | Has Space nav item + unread badge |
| `Childfree_Connection_Vue_Edition/functions/index.js` | Has awardSpaceKarma at the bottom |
| `Childfree_Connection_Vue_Edition/notes/childfree-space-strategy.md` | Full strategy + architecture doc |

---

## Architecture Reminder

- **One Firebase project** (`childfree-connection-v3`), two apps
- **One auth** — same Firebase UID links both profiles
- **CFC profile** (`users/{uid}`) — never exposed in Space
- **Space profile** (`spaceUsers/{uid}`) — `spaceUsername`, `displayName`, `avatar`, `cfcLinked`, `cfcUid`
- **Badges** — read from `users/{uid}` at hover card open time, never stored in Space
- **Karma** — Space activity → CFC karma (automatic for linked accounts), never the reverse
- **Embed** — `childfree.space/?embedded=true` hides Space chrome, CFC wraps it in `/space` route
