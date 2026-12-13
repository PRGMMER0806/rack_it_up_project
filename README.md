# Vidhatri Learning Platform — Share Package

This folder is a self-contained handoff of the current working project. It includes the integrated learning app, its copied Knowledge Tracker, Resource Management, and Engagement components, the standalone Realmweaver game prototype, and the project records.

## Included

- `integrated-platform/` — the main app and its integrated engine copies. The module-to-mission flow and eight-module limit are included.
- `gamification-prototype/` — the original standalone game source, unchanged. The main app serves this same source at `/game/`.
- `project-records/` — requirements, decision records, idea spill, and work log.
- `.env` and `.env.example` — runtime provider configuration and a blank template. The populated environment file contains project API credentials.

Generated caches, Python bytecode, installed Node packages, and temporary logs are omitted; install/build steps below recreate required local dependencies.

## Start the application

Run each component in its own PowerShell terminal from this folder.

### 1. Knowledge Tracker

```powershell
Set-Location .\integrated-platform\knowledge-tracker
npm install
node node_modules/vite/bin/vite.js build
node node_modules/wrangler/bin/wrangler.js d1 migrations apply luminagraph-db --local
node node_modules/wrangler/bin/wrangler.js dev --local --port 8787
```

### 2. Resource Management

```powershell
Set-Location .\integrated-platform
python -m pip install -r requirements.txt
python run_resource.py
```

### 3. Main app

In another terminal:

```powershell
Set-Location .\integrated-platform
python -m pip install -r requirements.txt
python -m uvicorn backend.main:app --app-dir . --port 8000
```

Open `http://127.0.0.1:8000`. The main app mounts the Engagement Engine at `/activities/` and the standalone game at `/game/`. Each module has a matching mission; completing it returns the learner to the course. Learning paths are limited to eight modules.

The standalone prototype can also be launched separately by serving `gamification-prototype/` with any static web server.

## Notes

- The package reflects the current working tree, including the latest module-to-mission integration edits.
- `.env` is populated with provider credentials. Keep it alongside the app when running locally, and share this package only through the intended project channel.
- The original teammate source folders and uploaded archives are not required; their integrated copies are in `integrated-platform/`.
