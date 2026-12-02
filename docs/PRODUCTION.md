# Production readiness — remaining requirements

The application is functionally complete. The items below are **not** engineering gaps the code can close by itself. They need people, contracts, or verified external decisions. Do not launch until each one is resolved.

## 1. Clinical & safety review (blocking)
- [ ] A qualified mental-health professional reviews:
  - every crisis template (`src/lib/safety/responses.ts`)
  - the safety-mode instruction
  - the deterministic lexicon (`src/lib/safety/engine.ts`)
  - the persona's boundaries (`src/lib/ai/persona.ts`)
- [ ] Verify each emergency number with the official body: 997 Saudi Red Crescent; 911 unified emergency number and **the regions where it is available**; 937 MOH. Then mark each one "verified" in Admin → Safety.
- [ ] Decide whether to add further verified official helplines. None were added without verification.
- [ ] Extend the safety test set with professional input. Run `npm test` and `npm run eval:ai` and have the transcript reviewed by a human.
- [ ] Define the incident procedure for when safety-event counts spike.

## 2. Knowledge base (blocking for factual answers)
- [ ] Collect official publications from NCMH (ncmh.org.sa), MOH (moh.gov.sa) and PHA/Weqaya (pha.gov.sa). The URLs are starting points only; each document must be individually approved.
- [ ] Upload → review the extracted text page by page → approve. Scanned PDFs need OCR before upload.
- [ ] Optional: configure an embeddings provider that meets the same privacy requirements (`EMBEDDINGS_*`), then run "rebuild" on each source.
- [ ] Write and approve library articles and weekly topics linked to approved sources.

## 3. Saudi PDPL preparation (blocking — do not claim compliance before this)
Document and have legal counsel approve:
- [ ] **Data controller and processor roles**: the operating entity, the hosting provider, the AI provider (GroqCloud), and the DB provider.
- [ ] **Processing purposes**: awareness conversations; aggregated service analytics; safety-protocol improvement (counts only).
- [ ] **Legal basis** for each purpose. Health-related content may be **sensitive data**.
- [ ] **Retention**: sessions and messages last `SESSION_TTL_HOURS` (default 24h) and are then hard-deleted; analytics are aggregated and kept indefinitely; audit logs are append-only (decide their retention); uploaded official documents are kept as long as the source is active.
- [ ] **User rights**: immediate deletion (End session). Access exists within the session. No identity is held, so post-session requests cannot be linked to a person; document this.
- [ ] **International transfer**: GroqCloud processes prompts outside KSA. Assess this against PDPL transfer rules and the provider's terms (retention, training use, sub-processors), or choose an in-Kingdom or approved provider.
- [ ] **Third-party processing agreements** with every processor.
- [ ] **Security incident procedure** and SDAIA notification timelines.
- [ ] Publish the formal privacy policy. `/privacy` currently explains technical behaviour only and says so.

## 4. Infrastructure
- [ ] Choose hosting that satisfies data residency for **every** component: web tier, database, file storage, logs, and backups.
- [ ] Encryption at rest for the DB and uploads; TLS everywhere. (HSTS and a strict CSP are already set.)
- [ ] Make sure platform logs do not capture request bodies. The app itself never logs message content.
- [ ] Use a shared rate-limit store if running more than one instance.
- [ ] Schedule retention purging (cron calling a small script, or keep the on-demand purge).
- [ ] Back up the DB, excluding or short-retaining conversation tables in line with the retention policy.
- [ ] Move to a **paid AI tier**. The free tier allows 8k tokens/min per model, about 2 conversations/min, and 1k requests/day.
- [ ] Rotate the Groq API key that was shared in plain text during development.

## 5. Quality
- [ ] Manual device QA on iPhone Safari, Android Chrome, desktop Chrome and desktop Safari (layouts were checked in Chromium at 390px and 1366px).
- [ ] Accessibility audit with a screen reader (VoiceOver Arabic, TalkBack).
- [ ] Load test `/api/chat` against your provider tier.
