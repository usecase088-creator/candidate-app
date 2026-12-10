# UI round 3: website parity (D33, 2026-12-09)

The client tested preview `e310adf9` and sent 12 UI issues (below). Raj: fix every one, "picture perfect, as the
client wants". Reference = the **candidate website on a phone** (https://apronhanger-staging-candidate.pages.dev at
412 px, Pixel 7). D32 chose platform-guide sizes and a flat "sheet with hairlines" look; the client wants the website's
density, cards, depth and imagery. Colours, wording and behaviour stay as they are.

## The client's 12 points and the fix

| # | Client | Fix |
| --- | --- | --- |
| 1 | picture slider is not there | Home hero = the website's 3 photos cross-fading every 5 s (1.5 s fade, slow 1.05 -> 1 zoom) under a white gradient, headline in navy with "curated" in brand blue, glass pills, glass search card, slide dots. |
| 2, 11 | text too large; fonts different and big | D33 ramp (done, `src/theme/tokens.ts`, `Text.tsx`). Screens must not set bigger sizes by hand. |
| 3, 12 | buttons and cards have no depth; add glassmorphism | `Card` (white, radius 16, faint edge, soft shadow, press scale) and `GlassView` (see-through white; real blur on iOS). Buttons: navy, radius 10-12, soft shadow, press feedback. |
| 4 | no spacing between two job openings | Job lists = separate cards, 12-pt gap, 16-pt side margin (website job card layout). |
| 5 | no footer | `AppFooter` at the end of Home and Profile: logo + "ApronHanger", the website disclaimer, Legal & policies links, Support e-mail, copyright. |
| 6 | job page too filled | Website job page: header card, tag chips, one card per section with small uppercase section labels, compact salary, sticky Apply bar. |
| 7 | CV does not look like a CV | A CV document: navy gradient header card (Doctor CV pill, name, title, summary, contact, glass registration box), then a white paper sheet with CV sections. |
| 8 | notification sound not coming | `shouldPlaySound: true` in the foreground handler; Android channel `default` at HIGH importance with sound. |
| 9 | does not ask for notification permission | One-time primer after sign-in ("Turn on notifications?") that calls the system prompt; Settings toggle stays; the after-apply ask stays as a fallback. |
| 10 | use the ApronHanger logo | App icon, Android adaptive icon, splash, header mark from the website logo (`../job/candidates/public/logo (1).webp`, only 96x130: ask the client for the original). |

## Measured website values (phone, 412 px)

Type: hero 25.6/600 (lh 1.2); page titles 20-24/600; section titles 18/600; job title in list 14/600; hospital 12/600;
meta, "Showing 5 of 5", tags 12/400-500; pills and "Today" 11; body 14 (lh 22.75); section labels on job page 12-14/600
UPPERCASE muted, tracking ~0.06em; buttons 12-14/500. Font Inter. Colours: navy `#0D172F` buttons, brand `#326AD9`.

Shapes: cards radius 16-20, white, 1 px faint edge, soft shadow (`0 1px 3px rgba(15,23,42,.06), 0 10px 28px -10px
rgba(15,23,42,.12)`); buttons radius 10; chips/pills full radius with a 1 px tinted border; glass = `bg-white/80-90`
+ `backdrop-blur` + white border + soft shadow. Page background `#F7FBFD`. Gaps between cards 12-16.

Website job card (list): 40-pt logo tile, hospital name 12/600 + verified pill, location line, role 14/600,
specialty 12 muted, tag pills (type / experience / salary in tinted outlined pills), bottom row: "Today" left, match
ring + navy "View Details" button right.

Reference screenshots (local): `scratchpad/web-e2e/m-*.png`, `*-top.png`; the client's annotated phone screenshots:
`images/2.png`-`5.png` in the session folder.

## Rules for every change

- TDD (CLAUDE.md): failing test first, then code. Never loosen a test to get green; update an assertion only where
  the D33 ramp or layout intentionally changed it, and say so.
- Tokens only (`src/theme/tokens.ts`: `colors`, `spacing`, `radius.card`, `shadows`, `glass`); new primitives in
  `src/components/ui/` (`Card`, `GlassView`). Keep every testID that Maestro / Playwright use; add new ones.
- 320-pt width and font scale 2.0 must still work (caps in `Text.tsx`). Safe areas, Android edge-to-edge.
- Website wording. No backend or database writes in any check: the web checks use the mocked backend
  (`e2e/web/*Helpers.ts`). Staging is being tested by the client.
