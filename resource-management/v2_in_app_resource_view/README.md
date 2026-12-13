# Rack It Up In-App Viewer

This companion interface uses the existing Phase 1 curation API and displays resource previews in a viewing panel. It is kept separate so the existing application files do not need to be changed.

## Run locally

Start the existing agent service in one PowerShell window from the repository root:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Start the viewer in a second PowerShell window, also from the repository root:

```powershell
.\.venv\Scripts\python.exe -m uvicorn viewer:app --app-dir hack_project_2 --reload --host 127.0.0.1 --port 8001
```

Open <http://127.0.0.1:8001>. The viewer proxies requests to the agent at `http://127.0.0.1:8000`. To use a different agent URL, set `RACK_IT_UP_AGENT_URL` before launching the viewer.

## In-app viewing behavior

- YouTube videos and playlists use YouTube's supported embed player when a valid YouTube URL is available.
- Lecture playlist cards open an ordered video list beside the player. Selecting a row starts that playlist position, and the embedded player keeps the playlist loaded for next-video playback. The viewer loads playlist entries in pages of up to 50 so large playlists can be browsed without downloading the full list at once.
- Articles, blogs, and papers are shown in an embedded frame when the source permits it. arXiv abstract links are mapped to the corresponding PDF view.
- Every viewer includes the agent's summary, relevance note, and source link. Some publishers block embedding; in that case the summary stays in the viewer and the source link remains available.
- Playlist browsing calls YouTube's Data API from the viewer server using `YOUTUBE_API_KEY` or `YOUTUBE_API_KEYS` in the environment or repository `.env`; keys are never sent to the browser.

This viewer does not bypass publisher or platform embedding restrictions and does not copy or host third-party content.
