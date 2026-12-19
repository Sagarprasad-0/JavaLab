package dev.javalab.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/** Compiles & runs a standalone .java file in a throw-away directory with a hard timeout and heap cap. */
@Service
public class JavaRunnerService {
    private static final Pattern PUBLIC_TYPE = Pattern.compile("public\\s+(?:final\\s+|abstract\\s+|sealed\\s+)*(?:class|interface|enum|record)\\s+(\\w+)");
    private static final Pattern ANY_CLASS = Pattern.compile("\\b(?:class|record|enum)\\s+(\\w+)");
    private static final Pattern DIAG = Pattern.compile("^.*?\\.java:(\\d+): (error|warning): (.*)$", Pattern.MULTILINE);
    private static final Pattern TRACE_LINE = Pattern.compile("\\(([\\w$]+)\\.java:(\\d+)\\)");
    private static final int CAP = 500_000;

    private final long timeoutMs;
    private final int memoryMb;

    public JavaRunnerService(@Value("${javalab.exec-timeout-ms}") long timeoutMs,
                             @Value("${javalab.exec-memory-mb}") int memoryMb) {
        this.timeoutMs = timeoutMs;
        this.memoryMb = memoryMb;
    }

    private record Proc(String out, String err, int exit, boolean timedOut) {}

    private static String bin(String tool) {
        return Path.of(System.getProperty("java.home"), "bin", tool).toString();
    }

    private static String mainClassOf(String code) {
        Matcher pub = PUBLIC_TYPE.matcher(code);
        if (pub.find()) return pub.group(1);
        int mainIdx = code.indexOf("void main(");
        String last = null;
        Matcher m = ANY_CLASS.matcher(code);
        while (m.find() && (mainIdx < 0 || m.start() < mainIdx)) last = m.group(1);
        return last == null ? "Main" : last;
    }

    public Map<String, Object> run(String code) {
        long t0 = System.currentTimeMillis();
        Map<String, Object> res = new LinkedHashMap<>();
        Path dir = null;
        try {
            dir = Files.createTempDirectory("javalab-run-");
            String cls = mainClassOf(code);
            String fileName = PUBLIC_TYPE.matcher(code).find() ? cls + ".java" : "Main.java";
            Path src = dir.resolve(fileName);
            Files.writeString(src, code, StandardCharsets.UTF_8);
            Path classes = Files.createDirectories(dir.resolve("out"));

            Proc c = exec(List.of(bin("javac"), "-encoding", "UTF-8", "-Xlint:none", "-d", classes.toString(), src.toString()), dir, 30_000);
            if (c.exit != 0 || c.timedOut) {
                res.put("status", "compile_error");
                res.put("stdout", "");
                res.put("stderr", c.err.replace(dir.toString() + "/", "").replace(dir + "\\", ""));
                res.put("exitCode", c.exit);
                res.put("errors", diagnostics(c.err));
                res.put("durationMs", System.currentTimeMillis() - t0);
                return res;
            }

            Proc r = exec(List.of(bin("java"), "-Xmx" + memoryMb + "m", "-Xss2m", "-XX:+UseSerialGC",
                    "-Dfile.encoding=UTF-8", "-Djava.awt.headless=true", "-cp", classes.toString(), cls), dir, timeoutMs);
            String status = r.timedOut ? "timeout" : (r.exit == 0 ? "ok" : "runtime_error");
            res.put("status", status);
            res.put("stdout", r.out);
            res.put("stderr", r.timedOut ? r.err + "\nProcess killed after " + (timeoutMs / 1000) + "s (time limit)" : r.err);
            res.put("exitCode", r.exit);
            List<Map<String, Object>> errs = new ArrayList<>();
            Matcher tm = TRACE_LINE.matcher(r.err);
            if (!r.timedOut && r.exit != 0 && tm.find()) {
                errs.add(Map.of("line", Integer.parseInt(tm.group(2)), "message", firstLine(r.err), "severity", "error"));
            }
            res.put("errors", errs);
        } catch (Exception e) {
            res.put("status", "runtime_error");
            res.put("stdout", "");
            res.put("stderr", "Runner failed: " + e.getMessage());
            res.put("exitCode", -1);
            res.put("errors", List.of());
        } finally {
            res.put("durationMs", System.currentTimeMillis() - t0);
            if (dir != null) deleteQuietly(dir);
        }
        return res;
    }

    private static String firstLine(String s) {
        for (String l : s.split("\n")) if (!l.isBlank()) return l.trim();
        return "Runtime error";
    }

    private static List<Map<String, Object>> diagnostics(String stderr) {
        List<Map<String, Object>> list = new ArrayList<>();
        Matcher m = DIAG.matcher(stderr);
        while (m.find()) {
            list.add(Map.of("line", Integer.parseInt(m.group(1)), "severity", m.group(2), "message", m.group(3).trim()));
        }
        return list;
    }

    private Proc exec(List<String> cmd, Path dir, long timeout) throws IOException, InterruptedException {
        Process p = new ProcessBuilder(cmd).directory(dir.toFile()).start();
        p.getOutputStream().close(); // no stdin
        ByteArrayOutputStream o = new ByteArrayOutputStream(), e = new ByteArrayOutputStream();
        Thread to = pump(p.getInputStream(), o), te = pump(p.getErrorStream(), e);
        boolean done = p.waitFor(timeout, TimeUnit.MILLISECONDS);
        if (!done) {
            p.descendants().forEach(ProcessHandle::destroyForcibly);
            p.destroyForcibly();
            p.waitFor(2, TimeUnit.SECONDS);
        }
        to.join(1000);
        te.join(1000);
        return new Proc(o.toString(StandardCharsets.UTF_8), e.toString(StandardCharsets.UTF_8), done ? p.exitValue() : -1, !done);
    }

    private static Thread pump(InputStream in, ByteArrayOutputStream sink) {
        Thread t = new Thread(() -> {
            byte[] buf = new byte[4096];
            try (in) {
                int n;
                while ((n = in.read(buf)) >= 0) {
                    synchronized (sink) {
                        if (sink.size() < CAP) sink.write(buf, 0, n);
                    }
                }
            } catch (IOException ignored) { }
        });
        t.setDaemon(true);
        t.start();
        return t;
    }

    private static void deleteQuietly(Path dir) {
        try (Stream<Path> s = Files.walk(dir)) {
            s.sorted(Comparator.reverseOrder()).forEach(p -> p.toFile().delete());
        } catch (IOException ignored) { }
    }
}
