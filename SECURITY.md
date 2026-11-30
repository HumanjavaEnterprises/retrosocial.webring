# Security Policy

Retrosocial Webring is a static, no-backend tool, and the ring is curated (only the host's signed
list is read), so there is no server to breach and no open feed to flood. The meaningful risks live
in the front-end code. Reports are welcome.

## Reporting a vulnerability
Please report **privately**, not in a public issue:
- Preferred: GitHub's private vulnerability reporting on this repo (the **Security** tab, then
  "Report a vulnerability").
- Or email **vergel (at) humanjava.com** with "retrosocial security" in the subject.

Include what you found, how to reproduce it, and the impact. This is a small open-source project, so
please set expectations accordingly.

## In scope
- Any way to break the inert-render guarantee (getting HTML or JS from a member entry to execute).
- A way to make the widget read a ring that is not signed by the configured host (spoofed ring).
- The join flow leaking anything beyond the intended encrypted DM, or sending to the wrong recipient.
- A regular-expression or parsing denial of service in the widget or `manage.html`.

## Not a vulnerability
- The host adding a bad site to their own ring. The ring is curated; membership is the host's choice.
- Attribution: a member's npub is taken from the host's signed list and linked as-is; it is not
  independently re-verified in the browser.

## Supported
The current `main` branch. These are single-file tools with no release branches.
