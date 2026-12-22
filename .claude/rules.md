# Working rules

These come from the owner. Follow them in every session.

## Pace

1. **Slow, one file at a time.** No rushing.
2. **Explain first.** Before each file, say in plain words what it does and why.
3. **Wait for OK** before writing the next file.
4. **Ask when unsure.** Don't guess.

## Git

5. Work on the **`main`** branch.
6. **Push to `main` after every commit**, without asking (owner's rule from 2026-12-20). `main` only.
7. No pull requests unless asked.

## Code

8. **Plain JavaScript, HTML, CSS.** No frameworks, no npm, no build step.
9. **One job per file.** Small, clearly named files.
10. **No copies of helpers.** Each shared helper lives in one file only.
11. **Keep the single-file idea:** notes live in one file, never loose folders of images.
12. **Never lose notes.** Saved notes must keep opening after every change.
13. **Icons are inline SVG**, never emoji.
14. Use the `Notes` branch only as a reference. Rebuild each piece cleanly.

## Safety

20. If a new feature needs, or would lead to, a change or break in a feature that already works: tell the owner first, in plain words, and go ahead only after they agree (owner, 2026-12-22).

## Talking

15. Short replies, simple words, little jargon.
16. No walkthrough or changelog documents. Keep notes in this folder only.
17. At the end of a step: what changed, what the owner should test, what is next.

## After every step

18. Test it in a browser, at phone (375 px), tablet (768 px) and desktop (1280 px) widths.
    Test screenshots and scripts stay outside the repo (Claude's scratchpad). Never commit images; `.gitignore` blocks them.
19. Update `progress.md`, `plan.md` and, if needed, `decisions.md`.
