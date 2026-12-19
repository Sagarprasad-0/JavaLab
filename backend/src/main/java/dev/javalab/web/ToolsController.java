package dev.javalab.web;

import dev.javalab.service.AiService;
import dev.javalab.service.JavaRunnerService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class ToolsController {
    record RunReq(String code) {}
    record AiReq(String mode, String kind, String code, String context, String error, String instruction) {}

    private final JavaRunnerService runner;
    private final AiService ai;

    public ToolsController(JavaRunnerService runner, AiService ai) {
        this.runner = runner;
        this.ai = ai;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("ok", true, "service", "javalab-backend");
    }

    @PostMapping("/run/java")
    public Map<String, Object> runJava(@RequestBody RunReq r) {
        Auth.uid();
        if (r.code() == null || r.code().isBlank()) throw new ApiException(400, "Nothing to run");
        if (r.code().length() > 200_000) throw new ApiException(413, "Source is too large");
        return runner.run(r.code());
    }

    @PostMapping("/ai/assist")
    public Map<String, Object> assist(@RequestBody AiReq r) {
        Auth.uid();
        String mode = r.mode() == null ? "generate" : r.mode();
        if (!mode.equals("generate") && !mode.equals("fix") && !mode.equals("debug"))
            throw new ApiException(400, "mode must be generate, fix or debug");
        return ai.assist(mode, r.kind(), r.code(), r.context(), r.error(), r.instruction());
    }
}
