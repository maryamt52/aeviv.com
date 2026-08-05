# CLAUDE.md

Guidance for Claude (or anyone) working in this repository.

## 1. PROJECT

**Aeviv** is a longevity, fitness, and nutrition coaching platform. **Align
Health Method (AHM)** is the parent company — brand customer-facing surfaces
as "Aeviv by Align Health Method."

Aeviv is built for longevity and body-composition change in adults 40+, with
particular strength in central/visceral fat reduction and lean-mass
preservation. The niche shapes what the product measures and how it programs
— it does not show up as loud positioning. Copy stays calm, precise, and
clinical-adjacent: no hype, no urgency, no before/after transformation
claims.

Three differentiators, in priority order for how hard to protect them:

1. **On-device movement engine** — the AEVIV pose engine (`src/movement/`):
   browser-only, MediaPipe-based squat-form assessment. Raw camera video
   never leaves the device — that's both a privacy guarantee and a
   competitive claim no generic coaching platform (Everfit, Trainerize, Hevy
   Coach) has. See `README.md`, `VALIDATION.md`, `AXIS_CONVENTIONS.md`.
2. **Longevity-grade metrics** — beyond scale weight: waist/WHtR, body
   composition, VO2max, grip strength, RHR/HRV, sleep. Waist and WHtR are
   prioritized over scale weight in the UI, not an afterthought.
3. **Coach-owned, evidence-based nutrition math** — the AHM calorie/macro
   framework (extracted from the owner's `AlignHealthy` repo), not a generic
   third-party calculator. Coach-adjustable, coach-approved before a client
   ever sees a target.

## 2. BRAND

Align Health Method visual identity — apply via the CSS custom properties in
`src/styles.css`, not new hardcoded hex values.

**Colors**: Ivory `#F4F1EC` · Warm White `#FAFAF7` · Obsidian `#111210` ·
Charcoal `#1C1D1A` · Sage `#5C7260` · Sage Mid `#8A9E8C` · Sage Light
`#B8C9BA` · Gold `#B89A6A` · Gold Light `#D4B98A` · Stone `#A8A49E` · Warm
Gray `#6B6860`.

**Typography**: Cormorant Garamond (weight 300, italic for emphasis) for
display/headings — **never bold**. Jost (weight 300, wide-tracked uppercase
for small labels) for body/UI. Two fonts only; no system-font fallback as
the primary face.

**12px minimum font size, everywhere in the product UI** — the brand's
smaller print sizes from marketing materials do not apply here. This was
violated in a few spots during the initial brand pass (found via a numeric
sweep of every `font-size` in `styles.css`) — re-check this whenever adding
new UI.

## 3. WORKING AGREEMENT

- **Branch naming**: `feature/<topic>` for new work, `hotfix/<topic>` for
  urgent fixes to already-merged code, `docs/<topic>` for documentation-only
  changes. Stack dependent branches off each other rather than off `main`
  when one genuinely depends on another's code.
- **Commit in logical increments** — one coherent change per commit, with a
  message that explains *why*, not just *what*. Don't squash a whole
  feature's history into one commit.
- **Never merge to `main` without explicit approval from the owner.** Open a
  PR, verify it independently (typecheck, tests, build, and — critically —
  a real preview deployment, see §5), and wait to be told to merge.
- **Definition of Done**, before calling anything finished:
  - [ ] A real vertical slice — frontend, backend, database, validation,
        and tests together, not one layer alone
  - [ ] Server-side authorization actually tested, not just a client-side
        route guard
  - [ ] Database migrations included (and applied, not just generated)
  - [ ] Typecheck, unit tests, and integration/authorization tests passing
  - [ ] Verified responsive on mobile, not just desktop
  - [ ] A real preview URL posted for review
  - [ ] The main user flow actually exercised end-to-end — signup/login/the
        feature itself — not just "the code looks right"

## 4. NON-NEGOTIABLES

- Health data (progress photos, lab values, wearable connections) requires
  **separate, explicit, revocable consent per purpose** — never bundled
  into general Terms/Privacy acceptance.
- **Server-enforced authorization on every protected resource, always.**
  Client-side route guards are UX convenience only; they are never the
  actual security boundary.
- Aeviv provides coaching guidance, **not medical advice** — never
  diagnose, never interpret lab values, never contradict a physician. Route
  injury, medication, pregnancy, eating-disorder, and mental-health topics
  to a qualified human, visibly, in the UI.
- **Wearable data never automatically changes a client's calorie, macro, or
  training targets.** It's contextual input for the coach. Only a coach
  changes prescribed targets.
- **Raw form-check video is never uploaded or stored**, anywhere, under any
  circumstance. Inference stays on-device. This is absolute, not a
  performance optimization.
- **Never modify the AEVIV movement engine's rules, thresholds, or
  calibration logic without the owner's explicit approval.** It's a
  first-class subsystem with its own tests and fixtures, not legacy code to
  refactor freely.

## 5. LESSONS LEARNED

**Local `wrangler dev` (miniflare) does not enforce real Cloudflare Workers
runtime limits.** This is exactly how a critical bug reached the point of
being ready to merge: password hashing used 210,000 PBKDF2 iterations
(OWASP's recommendation), which miniflare silently allowed — every unit
test, every integration check, every manual browser verification passed
cleanly, for the entire session. The real Workers runtime (workerd) hard-
caps PBKDF2 at 100,000 iterations and rejects anything higher outright.
Signup would have been **completely broken** in real production. It was
only caught by deploying an actual preview and testing signup against it
directly (see PR #11).

**Always verify against a real preview deployment before merging** —
not local dev alone, no matter how thorough the local test suite looks.

Secondary lessons from the same session, worth remembering:
- A test script that silently assumes the local D1 database is already
  migrated will pass or fail based on leftover state from whatever you ran
  last, not on the code under test. Scripts should apply migrations
  themselves rather than assume.
- When verifying multiple stacked branches in sequence, reset local D1
  state (`rm -rf .wrangler/state`) between them — otherwise a later
  branch's migrations can mask an earlier branch's actual gaps.

## 6. CURRENT STATE

*(Accurate as of this writing — check `gh pr list` / `gh issue list` for
the live state, this section will drift.)*

**Merged to `main`**: PR #5 (auth, roles, coach/client dashboards,
Cloudflare Workers + D1 backend) — plus the pre-existing movement-engine
work (#1, #3, #4) from before this rebuild began.

**Open, stacked, awaiting the owner's review and merge approval, in this
order**:
1. PR #11 — hotfix, PBKDF2 iteration cap (targets `main` directly, ahead of
   the stack)
2. PR #6 — calendar, workout assignment, set logging
3. PR #7 — program templates, supersets/circuits, progressive overload,
   invite-only auth
4. PR #8 — Align Health Method brand identity
5. PR #9 — Free Exercise DB integration (868 real exercises)

Also open: PR #2, an old Cloudflare-auto-generated config PR, superseded by
what's already in #5 — worth closing once the stack above is settled.

**Deferred, tracked, not silently resolved**:
- Issue #10 — licensed exercise video/animation is still an unmet
  requirement. Free Exercise DB (#9) provides photos only, not video.
- Issue #12 — PBKDF2@100k is below OWASP's own guidance (Argon2id is the
  real fix, feasible on Workers via WASM, backlogged behind the current
  stack and nutrition work).
- Issue #13 — no first-run owner/coach setup flow; the only bootstrap path
  is a direct API call gated by `COACH_INVITE_CODE`.

**What's next**: owner is reviewing the #8/#9 preview deployments and
testing signup. Once approved, merge the stack in the order above. After
`main` is clean, continue into the **nutrition macro engine** (AHM
calorie/macro formulas already extracted and banked) — movement-engine
integration (Form Check) is deferred to last per the owner's explicit
prioritization.
