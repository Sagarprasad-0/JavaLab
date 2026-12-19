# ☀️ JavaLab Studio

A cheerful, Google-Colab-style collaborative IDE for **Java Notebooks (`.ijnb`)** and **Java files (`.java`)**.

| Folder | What it is |
| --- | --- |
| `/frontend` | React 18 + Vite + Tailwind, CodeMirror 6, Yjs, react-markdown, qrcode.react, jsdiff |
| `/backend` | Spring Boot 3 (Java 25), JWT auth, SQLite, **real `jdk.jshell` kernel**, `javac`/`java` runner, AI proxy |
| `/collab-server` | Node.js Yjs sync server (y-websocket) on port `1234` |
| `docker-compose.yml` | Runs all three together |

> The files at the repo root (`src/`, `package.json`, …) are only a small Next.js "project hub" page used by the hosted preview. **The product itself is the three folders above.**

## Quick start (local)

Requirements: **JDK 25+ (a full JDK, not a JRE — JShell and `javac` are used at runtime)**, Maven 3.9+, Node 20+.

```bash
# 1) backend  → http://localhost:8080
cd backend
cp .env.example .env            # paste your Gemini key after AI_API_KEY= in this file
mvn spring-boot:run

# 2) collab server  → ws://localhost:1234
cd collab-server
npm install
npm start

# 3) frontend  → http://localhost:5173
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open <http://localhost:5173> and press **Demo Login** (user `demo`) — or **Demo as Alex** in a second browser window (password for both: `demo1234`). The two demo users are already friends.

## Quick start (Docker)

```bash
docker compose up --build
# To enable Gemini, copy docker.env.example to docker.env, paste your key after
# AI_API_KEY= in docker.env, then run:
cp docker.env.example docker.env
docker compose --env-file docker.env up --build
```

App: <http://localhost:5173> · API: <http://localhost:8080> · Sync: ws://localhost:1234

## Configuration

For local development, paste your Gemini key into `backend/.env` after `AI_API_KEY=`. For Docker, paste it into the root `docker.env` after `AI_API_KEY=` (copy `docker.env.example` first). Keep these private environment files out of source control.

The AI settings are:

```properties
# Ollama (local, no key)
AI_BASE_URL=http://localhost:11434/v1
AI_MODEL=qwen2.5-coder
# Gemini
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/
AI_API_KEY=PASTE_YOUR_GEMINI_API_KEY_HERE
AI_MODEL=gemini-4-hydrogen
# OpenAI
AI_BASE_URL=https://api.openai.com/v1
AI_API_KEY=sk-...     AI_MODEL=gpt-4o-mini
```
If nothing is configured, the AI drawer shows a friendly setup hint instead of failing.

`frontend/.env`: `VITE_API_URL` (default `http://localhost:8080`), `VITE_COLLAB_URL` (default `ws://localhost:1234`).

## How it works

* **Stateful kernel** – `WebSocket /ws/execute/file-{id}?token=JWT` keeps one `JShell` per open notebook (shared by everyone editing it). Variables, methods, imports and classes persist across cells. 15 s timeout per cell, `Interrupt` and `Restart Runtime` buttons, `-Xmx256m` on the remote VM.
* **`.java` files** – `POST /api/run/java` compiles with `javac` and runs `java` in a throw-away temp dir with a 15 s kill timer, heap cap and output caps.
* **Storage** – real files on disk: `backend/workspaces/u{ownerId}/…/*.ijnb|*.java` (`.ijnb` is nbformat-v4 JSON with a Java kernelspec, so it stays portable). Users, friendships, shares, join codes and commits live in SQLite (`backend/data/javalab.db`).
* **Live collaboration** – each file is a Yjs room `file-{id}`. `.java` → one `Y.Text`; `.ijnb` → `Y.Array` of `Y.Map` cells (`id`, `cell_type`, `source: Y.Text`, `outputs`, `executionCount`). Cursors, cell add/delete/reorder and run outputs sync live. The first client to enter an *empty* room hydrates it from disk, so nobody gets duplicated content. If the sync server is unreachable the editor falls back to solo mode.
* **Permissions** – `OWNER / EDITOR / VIEWER`, enforced in the UI (read-only CodeMirror, disabled controls) **and** in every API (`403`), plus the kernel socket (viewers can't connect).
* **Versions** – `Commit` stores an immutable snapshot (hash, author, parent, tag). `History` shows a timeline with a line diff against the live file. `Rollback` writes the snapshot to disk, records a new automatic commit (`Rolled back to v3: …`) and replaces the live `Y.Doc` so every collaborator sees it instantly.

### REST overview

```
POST /api/auth/signup | /login | /demo      GET /api/auth/me
GET  /api/friends  POST /api/friends/request  POST /api/friends/{id}/accept|decline  GET /api/users/search?q=
GET  /api/files  GET /api/files/shared  POST /api/files  POST /api/files/upload
GET|PUT /api/files/{id}[/content]  PUT /api/files/{id}/rename|move  DELETE /api/files/{id}  GET /api/files/{id}/download
GET  /api/files/{id}/access  POST|PUT|DELETE /api/files/{id}/shares[/{userId}]
GET  /api/files/{id}/join-code?role=EDITOR|VIEWER   POST /api/join/{code}
GET|POST /api/files/{id}/versions  GET /api/files/{id}/versions/{vid}  POST …/{vid}/rollback
POST /api/run/java    POST /api/ai/assist {mode: generate|fix|debug, code, context, error, instruction}
```

## ✅ Verification checklist

1. **Stateful cells** – Demo Login → open *Getting Started → WelcomeToJavaLab.ijnb* → `Run All`. Cell 2 uses `base` and `doubleIt()` from Cell 1, Cell 3 uses `languages` from Cell 2. Change a value in Cell 1 and re-run to see state change. `while(true){}` is stopped after 15 s (or press **Interrupt**). **Restart Runtime** forgets everything.
2. **Java file** – open `HelloWorld.java` → **Run Java File**. Break the code and see the red error card with line numbers.
3. **Save** – edit something: the pill goes `Unsaved changes → Saving... → Saved`; `Ctrl/Cmd+S` saves immediately. Check `backend/workspaces/u1/Getting Started/` for the real files.
4. **Friends** – window 2 (private window): *Demo as Alex*. Both are already friends and show **Online**. Or sign up a new user and add friends via username / friend code.
5. **Share by Friends list** – window 1: **Share → Invite Friends → Invite** Alex as *Viewer*. Alex sees it under **Shared** (owner, role badge, updated time). In **Access List** switch Alex to *Editor* / revoke.
6. **Share by QR / code** – **Share → QR & Code**: scan the QR or copy the link `/join/XXXXXX`; or in window 2 click **Join with Code** and type the code (`JV4-9K2` style). Choose *Can Edit* vs *View Only*.
7. **Viewer enforcement** – as a viewer the editor is read-only; Run, Commit, Save, Rollback are disabled and the APIs return 403.
8. **Live editing** – with both windows on the same notebook: type (colored cursors with names), add/reorder/delete cells, run a cell — the output appears in both windows. The navbar shows both avatars.
9. **Commit → diff → rollback live** – window 1: edit, **Commit** (message required, optional tag). Edit more, open **History**, click a version → **Preview & Diff**, then **Rollback to this Version**. Window 2 updates instantly, and History gains a `Rolled back to vN: …` commit.
10. **AI Fix** – set the `AI_*` variables (e.g. Ollama `qwen2.5-coder`), restart the backend, write `int x = "hello";` and run. Click the glowing **Fix with AI** on the error card → **Apply to Cell**; the teammate in window 2 sees the fixed code live. **Debug** and the **Ask AI ✨** bar work the same way.
11. **Files** – create nested folders, new notebook/Java file, rename, move, download, import an existing `.ijnb`/`.java`, delete (with confirmation).
12. **Responsive** – shrink the window: the sidebar becomes a drawer, the toolbar scrolls horizontally, outputs scroll sideways instead of overflowing. Toggle dark mode in the navbar.

## Notes

* The Yjs sync server uses `y-websocket@2`'s server utilities with `yjs@13`. (The `@y/websocket-server` 0.1.x line pins a Yjs-14 prerelease that is not wire-compatible with `y-websocket`/`y-codemirror.next` clients, so it was not used.)
* Code execution is sandboxed only by process limits (timeout, heap cap, temp dir). For a public deployment run the backend in a locked-down container and set a strong `JWT_SECRET`.
