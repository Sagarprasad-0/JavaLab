package dev.javalab.exec;

import jdk.jshell.*;
import jdk.jshell.SourceCodeAnalysis.Completeness;
import jdk.jshell.SourceCodeAnalysis.CompletionInfo;

import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * One persistent, stateful JShell session (one per open notebook).
 * Variables, methods, imports and classes declared in one run stay alive for the next.
 */
public class ExecSession {

    public static class Result {
        public String status = "ok"; // ok | error | timeout | interrupted
        public String stdout = "";
        public String stderr = "";
        public String value;
        public String ename;
        public String evalue;
        public List<String> traceback = new ArrayList<>();
        public List<Map<String, Object>> errors = new ArrayList<>();
        public long durationMs;
    }

    private static class CapStream extends ByteArrayOutputStream {
        private static final int MAX = 1_000_000;

        @Override public synchronized void write(int b) { if (count < MAX) super.write(b); }
        @Override public synchronized void write(byte[] b, int off, int len) { if (count < MAX) super.write(b, off, len); }

        synchronized String drain() {
            String s = new String(buf, 0, count, StandardCharsets.UTF_8);
            reset();
            return s;
        }
    }

    private static final String[] DEFAULT_IMPORTS = {
            "import java.io.*;", "import java.math.*;", "import java.net.*;", "import java.nio.file.*;",
            "import java.util.*;", "import java.util.concurrent.*;", "import java.util.function.*;",
            "import java.util.regex.*;", "import java.util.stream.*;"
    };

    private final long timeoutMs;
    private final int memoryMb;
    public final AtomicInteger attached = new AtomicInteger();
    private volatile JShell js;
    private volatile CapStream out;
    private volatile CapStream err;
    private volatile ExecutorService exec = newExecutor();
    private volatile String stopReason;

    public ExecSession(long timeoutMs, int memoryMb) {
        this.timeoutMs = timeoutMs;
        this.memoryMb = memoryMb;
        startShell();
    }

    private static ExecutorService newExecutor() {
        return Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(r, "jshell-exec");
            t.setDaemon(true);
            return t;
        });
    }

    private synchronized void startShell() {
        out = new CapStream();
        err = new CapStream();
        js = JShell.builder()
                .out(new PrintStream(out, true, StandardCharsets.UTF_8))
                .err(new PrintStream(err, true, StandardCharsets.UTF_8))
                .remoteVMOptions("-Xmx" + memoryMb + "m", "-Djava.awt.headless=true", "-Dfile.encoding=UTF-8")
                .build();
        for (String imp : DEFAULT_IMPORTS) js.eval(imp);
    }

    /** Runs a cell. Blocks until done, the timeout fires, or the run is interrupted. */
    public Result run(String code) {
        long t0 = System.currentTimeMillis();
        stopReason = null;
        Future<Result> f = exec.submit(() -> evalAll(code));
        Result r;
        try {
            r = f.get(timeoutMs, TimeUnit.MILLISECONDS);
        } catch (TimeoutException te) {
            stopReason = "timeout";
            stopQuietly();
            try {
                r = f.get(5, TimeUnit.SECONDS);
            } catch (Exception e2) {
                r = new Result();
                restart(); // the runaway code did not yield — start from a clean runtime
                stopReason = "timeout";
            }
        } catch (Exception e) {
            r = new Result();
            r.status = "error";
            r.ename = "ExecutionFailure";
            r.evalue = String.valueOf(e.getCause() != null ? e.getCause() : e);
        }
        String reason = stopReason;
        if (reason != null) {
            r.status = reason.equals("timeout") ? "timeout" : "interrupted";
            r.ename = reason.equals("timeout") ? "TimeoutException" : "InterruptedByUser";
            r.evalue = reason.equals("timeout")
                    ? "Cell exceeded the " + (timeoutMs / 1000) + "s time limit and was stopped"
                    : "Execution interrupted";
        }
        r.durationMs = System.currentTimeMillis() - t0;
        return r;
    }

    public void interrupt() {
        stopReason = "interrupted";
        stopQuietly();
    }

    private void stopQuietly() {
        try { js.stop(); } catch (Exception ignored) { }
    }

    /** Throws away all state (variables, classes, imports) and boots a fresh JShell. */
    public synchronized void restart() {
        stopReason = "restarted";
        try { js.close(); } catch (Exception ignored) { }
        exec.shutdownNow();
        exec = newExecutor();
        startShell();
        stopReason = null;
    }

    public void close() {
        try { js.close(); } catch (Exception ignored) { }
        exec.shutdownNow();
    }

    // ------------------------------------------------------------------------------------------

    private Result evalAll(String code) {
        Result r = new Result();
        JShell shell = js;
        out.drain();
        err.drain();
        try {
            SourceCodeAnalysis sca = shell.sourceCodeAnalysis();
            String remaining = code;
            boolean failed = false;
            while (!failed && !remaining.isBlank()) {
                int consumed = code.length() - remaining.length();
                CompletionInfo info = sca.analyzeCompletion(remaining);
                if (info.completeness() == Completeness.EMPTY) break;
                String src;
                if (!info.completeness().isComplete() || info.remaining().length() >= remaining.length()) {
                    src = remaining;
                    remaining = "";
                } else {
                    src = info.source();
                    remaining = info.remaining();
                }
                int lineOffset = newlines(code, locate(code, src, consumed));
                r.value = null;
                for (SnippetEvent ev : shell.eval(src)) {
                    if (ev.causeSnippet() != null) continue; // dependent re-evaluations
                    if (handle(shell, ev, src, lineOffset, r)) failed = true;
                }
            }
        } catch (Exception e) {
            r.status = "error";
            r.ename = e.getClass().getSimpleName();
            r.evalue = e.getMessage() == null ? e.toString() : e.getMessage();
        }
        try { Thread.sleep(100); } catch (InterruptedException ignored) { Thread.currentThread().interrupt(); }
        r.stdout = out.drain();
        r.stderr = err.drain();
        return r;
    }

    private static int locate(String code, String src, int from) {
        int idx = code.indexOf(src, from);
        if (idx < 0 && src.endsWith(";")) idx = code.indexOf(src.substring(0, src.length() - 1), from);
        return idx < 0 ? from : idx;
    }

    private static int newlines(String s, int upTo) {
        int n = 0;
        for (int i = 0; i < Math.min(upTo, s.length()); i++) if (s.charAt(i) == '\n') n++;
        return n;
    }

    private boolean handle(JShell shell, SnippetEvent ev, String src, int lineOffset, Result r) {
        Snippet sn = ev.snippet();
        Snippet.Status st = ev.status();

        if (st == Snippet.Status.REJECTED) {
            List<Diag> diags = shell.diagnostics(sn).toList();
            for (Diag d : diags) addDiag(r, d, src, lineOffset);
            r.status = "error";
            r.ename = "CompilationError";
            r.evalue = diags.isEmpty() ? "Snippet was rejected" : diags.get(0).getMessage(Locale.ENGLISH).split("\n")[0];
            return true;
        }

        JShellException ex = ev.exception();
        if (ex != null) {
            r.status = "error";
            if (ex instanceof EvalException ee) {
                r.ename = ee.getExceptionClassName();
                r.evalue = ee.getMessage();
                Integer line = null;
                for (StackTraceElement el : ee.getStackTrace()) {
                    String fn = el.getFileName();
                    if (fn != null && fn.startsWith("#")) {
                        int l = lineOffset + el.getLineNumber();
                        if (line == null) line = l;
                        String mn = el.getMethodName();
                        r.traceback.add("at " + (mn == null || mn.isEmpty() || mn.startsWith("do_it$") ? "<cell>" : mn)
                                + " (cell line " + l + ")");
                    } else if (r.traceback.size() < 25) {
                        r.traceback.add("at " + el);
                    }
                }
                Map<String, Object> e = new LinkedHashMap<>();
                e.put("line", line == null ? lineOffset + 1 : line);
                e.put("message", r.ename + (r.evalue == null ? "" : ": " + r.evalue));
                r.errors.add(e);
            } else if (ex instanceof UnresolvedReferenceException) {
                r.ename = "UnresolvedReferenceException";
                r.evalue = "Used a method or variable that has unresolved references";
            } else {
                r.ename = ex.getClass().getSimpleName();
                r.evalue = ex.getMessage();
            }
            return true;
        }

        if (st == Snippet.Status.RECOVERABLE_NOT_DEFINED || st == Snippet.Status.RECOVERABLE_DEFINED) {
            for (Diag d : shell.diagnostics(sn).toList()) addDiag(r, d, src, lineOffset);
            String missing = sn instanceof DeclarationSnippet ds
                    ? String.join(", ", shell.unresolvedDependencies(ds).toList()) : "";
            if (st == Snippet.Status.RECOVERABLE_NOT_DEFINED) {
                r.status = "error";
                r.ename = "UnresolvedReference";
                r.evalue = "Cannot define this declaration yet" + (missing.isEmpty() ? "" : " — unresolved: " + missing);
                return true;
            }
            r.traceback.add("note: defined, but it can't be used until these exist: " + missing);
        }

        String v = ev.value();
        boolean isExpr = sn.kind() == Snippet.Kind.EXPRESSION
                || (sn instanceof VarSnippet vs && vs.subKind() == Snippet.SubKind.TEMP_VAR_EXPRESSION_SUBKIND);
        if (isExpr && v != null && !v.isEmpty()) r.value = v;
        return false;
    }

    private static void addDiag(Result r, Diag d, String src, int lineOffset) {
        long pos = d.getStartPosition();
        int line = lineOffset + 1 + (pos < 0 ? 0 : newlines(src, (int) pos));
        Map<String, Object> e = new LinkedHashMap<>();
        e.put("line", line);
        e.put("message", d.getMessage(Locale.ENGLISH).split("\n")[0]);
        e.put("severity", d.isError() ? "error" : "warning");
        r.errors.add(e);
    }
}
