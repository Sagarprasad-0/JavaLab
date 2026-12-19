const parts = [
  {
    name: "/frontend",
    badge: "React + Vite",
    color: "#FF6B4A",
    text: "Tailwind UI, CodeMirror 6 Java cells, Markdown cells, Yjs live cursors, QR sharing, jsdiff version diffs, AI drawer.",
  },
  {
    name: "/backend",
    badge: "Spring Boot 3",
    color: "#3B82F6",
    text: "JWT auth, SQLite, friends & sharing, real jdk.jshell kernel over WebSocket, javac runner, commits & rollback, AI proxy.",
  },
  {
    name: "/collab-server",
    badge: "Node + Yjs",
    color: "#22C58B",
    text: "y-websocket server on port 1234 that syncs documents, cursors and cell outputs between collaborators.",
  },
];

const steps = [
  ["1 · Backend (JDK 17+)", "cd backend && cp .env.example .env && mvn spring-boot:run"],
  ["2 · Collab server", "cd collab-server && npm install && npm start"],
  ["3 · Frontend", "cd frontend && cp .env.example .env && npm install && npm run dev"],
  ["Or everything at once", "docker compose up --build"],
];

const checks = [
  "Run All in WelcomeToJavaLab.ijnb — variables carry across cells (real JShell)",
  "Run HelloWorld.java and see compile / runtime errors with line numbers",
  "Share via QR / join code (JV4-9K2 style) or the Friends list, as Editor or Viewer",
  "Edit together in two windows: colored cursors, cell sync, shared run outputs",
  "Commit → History diff → Rollback; the other window updates live",
  "Break a cell and click Fix with AI → Apply to Cell",
];

export default function Page() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-12 sm:py-16">
      <header className="text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl bg-[#FF6B4A] text-3xl text-white shadow-lg">☀️</div>
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          JavaLab <span className="text-[#FF6B4A]">Studio</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-lg text-[#766F64]">
          A cheerful, Colab-style collaborative IDE for <code className="font-mono text-[#FF6B4A]">.ijnb</code> Java notebooks and{" "}
          <code className="font-mono text-[#3B82F6]">.java</code> files.
        </p>
        <p className="mx-auto mt-4 inline-block rounded-full bg-[#FEF0D2] px-4 py-1.5 text-sm font-semibold text-[#D97706]">
          The full application lives in /frontend, /backend and /collab-server — this page is the project hub.
        </p>
      </header>

      <section className="mt-12 grid gap-4 sm:grid-cols-3">
        {parts.map((p) => (
          <div key={p.name} className="rounded-2xl border border-[#ECEAE4] bg-white p-5 shadow-sm">
            <span className="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold text-white" style={{ background: p.color }}>
              {p.badge}
            </span>
            <h2 className="mt-3 font-mono text-lg font-bold">{p.name}</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#766F64]">{p.text}</p>
          </div>
        ))}
      </section>

      <section className="mt-10 rounded-2xl border border-[#ECEAE4] bg-white p-6 shadow-sm">
        <h2 className="text-xl font-extrabold">Run it locally</h2>
        <div className="mt-4 space-y-3">
          {steps.map(([label, cmd]) => (
            <div key={label}>
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#766F64]">{label}</p>
              <pre className="overflow-x-auto rounded-xl bg-[#26221C] px-4 py-3 font-mono text-sm text-[#FAF9F6]">{cmd}</pre>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-[#766F64]">
          Then open <code className="font-mono">http://localhost:5173</code> and press <b>Demo Login</b> (use <b>Demo as Alex</b> in a second window to try collaboration).
        </p>
      </section>

      <section className="mt-6 rounded-2xl border border-[#ECEAE4] bg-white p-6 shadow-sm">
        <h2 className="text-xl font-extrabold">Verification checklist</h2>
        <ul className="mt-3 space-y-2">
          {checks.map((c) => (
            <li key={c} className="flex gap-2.5 text-sm">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DDF7EC] text-xs font-bold text-[#14A874]">✓</span>
              {c}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-[#766F64]">See the root README.md for the complete, step-by-step checklist and configuration (Ollama / Gemini / OpenAI).</p>
      </section>
    </main>
  );
}
