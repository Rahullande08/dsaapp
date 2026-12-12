# Adding Content & Languages to RoadMentor

All learning roadmaps, curated resources, and problem links live in `/content` as versioned JSON files validated by Zod (`content/schemas/content.schema.ts`). You can add new languages, goals, topics, or problems without touching application code.

## 1. Directory Layout

- `content/resources/*.json` — Learning resources (`Primary` or `Alternative`).
- `content/problems/*.json` — Practice problem links (sorted Easy -> Medium -> Hard). **Link-only: never copy problem statements.**
- `content/roadmaps/*.v1.json` — Ordered phases and topics mapped to `goal` + `language`.

## 2. Rules Enforced by Validation

1. Every topic must specify **1 Primary** resource and **at most 1 Alternative** resource.
2. Every `resourceId` and `problemId` referenced in a roadmap must exist in `content/resources` or `content/problems`.
3. Every prerequisite slug must exist in the same roadmap and cannot be self-referential.
4. Any uncertain URL should include `"verifyNote": "TODO: verify"` until verified.

## 3. Adding a New Language or Goal

1. Add the language option in `src/config/site.ts` (`PROGRAMMING_LANGUAGES`) if it is a new language.
2. Add any language-specific primary resources in `content/resources/`.
3. Add a new roadmap JSON file in `content/roadmaps/` (for example `dsa-go.v1.json` with `"goal": "dsa-interviews"`, `"language": "go"`).
4. Validate everything before committing:

```bash
npm run content:validate
npm run content:check-links
```

## 4. Adding a New UI Translation Locale

1. Copy `messages/en.json` to `messages/<locale>.json` (for example `messages/es.json` or `messages/ar.json`).
2. Add the locale code to `siteConfig.supportedLocales` in `src/config/site.ts`.
3. All layout styles use logical CSS properties (`ms-*`, `me-*`, `ps-*`, `pe-*`) so RTL languages work cleanly.

