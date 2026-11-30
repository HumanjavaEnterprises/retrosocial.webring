# retrosocial.webring

**A webring, reborn on Nostr.** A curated circle of sites that link to each other (prev / random /
next), in one HTML file. No backend, no database. The ring itself is a signed Nostr event the host
maintains; the widget that reads it is a single static file any member can host.

Part of **Retrosocial**, a small collection bringing back the personal pieces of the early web as
tiny, self-hosted, sovereign drop-ins. Sibling: [retrosocial.guestbook](https://github.com/HumanjavaEnterprises/retrosocial.guestbook).

**Live / landing:** https://humanjavaenterprises.github.io/retrosocial.webring/

## Why it's worth doing
Before feeds, you found good sites by following a ring from one to the next, each vouched for by the
last. Nostr makes that sovereign again: the ring is a signed list on open relays, and the widget is a
static file with no server behind it. A curated circle, minus the lock-in.

## The two files
- **`webring.html`** — the widget members drop into their footer. Renders a bar
  (**&larr; prev &middot; random &middot; next &rarr;**) plus a "the ring" bottom sheet listing up to
  32 members, each linking to their site and their Nostr profile. Includes a "Request to join" button.
- **`manage.html`** — the host tool. Edit the member list and sign/publish the ring event with the
  host key. Only the host's signature is read, so the ring stays curated.

## For members (add the widget)
1. Copy `webring.html`'s `<script>` and a container (`<div id="retrosocial-webring"></div>`) into
   your footer, or host the file as-is.
2. Set `CONFIG.site` to **your** site URL (so the widget knows where you sit in the ring) and
   `CONFIG.host` / `CONFIG.ringId` to the ring you belong to.
3. Host it anywhere static.

## For the host (run the ring)
1. Open `manage.html` signed in as the ring's Nostr key (e.g. NostrKey holding the host identity).
2. Edit the members JSON (`{ url, npub, name }` each) and **Sign & publish**.
3. Re-publish any time to add or remove members. Join requests arrive as encrypted DMs to the host.

## How it works
The ring is one addressable Nostr event (`kind 30078`, `d = retrosocial-webring`) signed by the host,
holding the members as JSON. The widget opens a plain WebSocket to a few relays, reads the event,
finds the current site, and renders the navigation plus a directory. No backend, and because the ring
is curated, only the host's signed list is ever read.

## Security / safety
- **No backend, nothing to hack.** Static, read-only files.
- **Curated by design.** Only the host's signed ring event is read, so there is no open feed to spam.
- **Inert rendering.** Member names and URLs are written with `textContent`, never `innerHTML`.
- **Join is a private DM.** The "Request to join" button sends an encrypted NIP-04 DM to the host; it
  does not post anything public or write to a server.
- See [SECURITY.md](SECURITY.md) to report a vulnerability (privately).

## Bugs, features, and security
- Bug or idea? Open a [GitHub issue](https://github.com/HumanjavaEnterprises/retrosocial.webring/issues/new/choose).
- Security vulnerability? Report it **privately** (see [SECURITY.md](SECURITY.md)), not a public issue.

## License
MIT. Built by [Humanjava](https://humanjava.com).
