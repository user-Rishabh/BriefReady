# BriefReady

Crash-test your client's project request before you build it.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000

Other commands: `npm run lint`, `npm run build`, `npm start`.

## Status

Phase 1 (Foundation & UI) is complete: landing page, dashboard and request workspace.
There is no AI analysis, login, database or project saving yet.

## Structure

- `src/app`: routes (`/`, `/dashboard`, `/workspace`)
- `src/components/ui`: shadcn-style base components
- `src/components/{layout,landing,dashboard,workspace}`: page components
- `src/lib`: site settings, validation rules and example content
- `src/types`: shared types, including the requirement format for Phase 2
