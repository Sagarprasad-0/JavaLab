package dev.javalab.exec;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.javalab.config.JwtService;
import dev.javalab.service.AccessService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.*;

/**
 * /ws/execute/{sessionId}?token=JWT
 * Messages in : {type:"run",cellId,code} | {type:"interrupt"} | {type:"restart"}
 * Messages out: {type:"ready"} | {type:"status",cellId,state} | {type:"result",cellId,result} | {type:"restarted"} ...
 */
@Component
public class ExecuteSocketHandler extends TextWebSocketHandler {
    private static final Logger log = LoggerFactory.getLogger(ExecuteSocketHandler.class);

    private final ObjectMapper mapper = new ObjectMapper();
    private final JwtService jwt;
    private final AccessService access;
    private final long timeoutMs;
    private final int memoryMb;
    private final Map<String, ExecSession> sessions = new ConcurrentHashMap<>();
    private final ExecutorService pool = Executors.newCachedThreadPool();
    private final ScheduledExecutorService janitor = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "jshell-janitor");
        t.setDaemon(true);
        return t;
    });

    public ExecuteSocketHandler(JwtService jwt, AccessService access,
                                @Value("${javalab.exec-timeout-ms}") long timeoutMs,
                                @Value("${javalab.exec-memory-mb}") int memoryMb) {
        this.jwt = jwt;
        this.access = access;
        this.timeoutMs = timeoutMs;
        this.memoryMb = memoryMb;
    }

    private void send(WebSocketSession ws, Map<String, Object> msg) {
        try {
            String json = mapper.writeValueAsString(msg);
            synchronized (ws) {
                if (ws.isOpen()) ws.sendMessage(new TextMessage(json));
            }
        } catch (Exception e) {
            log.debug("send failed: {}", e.getMessage());
        }
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession ws) throws Exception {
        URI uri = ws.getUri();
        String path = uri.getPath();
        String sid = path.substring(path.lastIndexOf('/') + 1);
        String token = UriComponentsBuilder.fromUri(uri).build().getQueryParams().getFirst("token");
        Long uid = token == null ? null : jwt.parse(token);
        if (uid == null) {
            ws.close(CloseStatus.POLICY_VIOLATION.withReason("Not signed in"));
            return;
        }
        try {
            if (sid.startsWith("file-")) {
                var a = access.get(Long.parseLong(sid.substring(5)), uid);
                if (!a.canWrite()) {
                    ws.close(CloseStatus.POLICY_VIOLATION.withReason("View-only access cannot run code"));
                    return;
                }
            } else if (!sid.startsWith("scratch-")) {
                ws.close(CloseStatus.POLICY_VIOLATION.withReason("Unknown session"));
                return;
            }
            ExecSession s = sessions.computeIfAbsent(sid, k -> new ExecSession(timeoutMs, memoryMb));
            s.attached.incrementAndGet();
            ws.getAttributes().put("sid", sid);
            ws.getAttributes().put("exec", s);
            send(ws, Map.of("type", "ready", "sessionId", sid));
        } catch (Exception e) {
            log.warn("WS rejected: {}", e.toString());
            send(ws, Map.of("type", "fatal", "message", String.valueOf(e.getMessage())));
            ws.close(CloseStatus.POLICY_VIOLATION.withReason("Rejected"));
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession ws, TextMessage message) {
        ExecSession s = (ExecSession) ws.getAttributes().get("exec");
        if (s == null) return;
        try {
            JsonNode n = mapper.readTree(message.getPayload());
            String type = n.path("type").asText();
            switch (type) {
                case "run" -> {
                    String cellId = n.path("cellId").asText("");
                    String code = n.path("code").asText("");
                    pool.submit(() -> {
                        send(ws, Map.of("type", "status", "cellId", cellId, "state", "running"));
                        ExecSession.Result r;
                        try {
                            r = s.run(code);
                        } catch (Exception e) {
                            r = new ExecSession.Result();
                            r.status = "error";
                            r.ename = "ExecutionFailure";
                            r.evalue = String.valueOf(e.getMessage());
                        }
                        Map<String, Object> out = new LinkedHashMap<>();
                        out.put("type", "result");
                        out.put("cellId", cellId);
                        out.put("result", r);
                        send(ws, out);
                    });
                }
                case "interrupt" -> {
                    s.interrupt();
                    send(ws, Map.of("type", "interrupted"));
                }
                case "restart" -> pool.submit(() -> {
                    s.restart();
                    send(ws, Map.of("type", "restarted"));
                });
                case "ping" -> send(ws, Map.of("type", "pong"));
                default -> send(ws, Map.of("type", "error", "message", "Unknown message type"));
            }
        } catch (Exception e) {
            send(ws, Map.of("type", "error", "message", String.valueOf(e.getMessage())));
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession ws, CloseStatus status) {
        String sid = (String) ws.getAttributes().get("sid");
        ExecSession s = (ExecSession) ws.getAttributes().get("exec");
        if (sid == null || s == null) return;
        if (s.attached.decrementAndGet() <= 0) {
            // keep the kernel warm for 10 minutes so a page refresh doesn't lose notebook state
            janitor.schedule(() -> {
                if (s.attached.get() <= 0 && sessions.remove(sid, s)) s.close();
            }, 10, TimeUnit.MINUTES);
        }
    }
}
