package dev.javalab.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** OpenAI-compatible chat client (Ollama, Gemini's OpenAI endpoint, OpenAI, ...). */
@Service
public class AiService {
    private static final Pattern FENCE = Pattern.compile("```(?:java|Java)?\\s*\\n(.*?)```", Pattern.DOTALL);
    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    private final String baseUrl;
    private final String apiKey;
    private final String model;

    public AiService(@Value("${AI_BASE_URL:}") String baseUrl, @Value("${AI_API_KEY:}") String apiKey,
                     @Value("${AI_MODEL:}") String model) {
        this.baseUrl = baseUrl.trim();
        this.apiKey = apiKey.trim();
        this.model = model.trim();
    }

    private static final String SETUP_HINT = "The AI assistant isn't configured yet. Set AI_BASE_URL, AI_API_KEY and AI_MODEL in backend/.env (local) or docker.env (Docker) — "
            + "for example Ollama: AI_BASE_URL=http://localhost:11434/v1 AI_MODEL=qwen2.5-coder (no key needed), "
            + "Gemini: AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai, or OpenAI: AI_BASE_URL=https://api.openai.com/v1. "
            + "Then restart the backend.";

    public Map<String, Object> assist(String mode, String kind, String code, String context, String error, String instruction) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("mode", mode);
        boolean local = baseUrl.contains("localhost") || baseUrl.contains("127.0.0.1") || baseUrl.contains("host.docker.internal");
        if (baseUrl.isEmpty() || model.isEmpty() || (apiKey.isEmpty() && !local)) {
            out.put("ok", false);
            out.put("hint", SETUP_HINT);
            return out;
        }
        boolean file = "file".equals(kind);
        String system = "You are JavaLab AI, a friendly senior Java engineer embedded in a notebook IDE. "
                + (file
                ? "The user edits a standalone .java file (compiled with javac, run via main). When you return code, return the COMPLETE file."
                : "The user edits notebook cells executed by JShell: variables, methods, classes and imports persist between cells, "
                + "top-level statements are allowed (no class/main needed), and a trailing expression without ';' prints its value. "
                + "Do not redeclare things already defined in earlier cells unless you intend to change them.")
                + " Keep explanations short and concrete. When you provide code, put the full replacement in exactly ONE ```java fenced block.";

        StringBuilder user = new StringBuilder();
        switch (mode) {
            case "fix" -> user.append("Fix the error in this Java code.\n");
            case "debug" -> user.append("Debug this code step by step: find logic bugs, explain what each problem causes, "
                    + "and give a corrected version.\n");
            default -> user.append("Write Java code for the request below.\n");
        }
        if (instruction != null && !instruction.isBlank()) user.append("\nRequest: ").append(instruction).append("\n");
        if (context != null && !context.isBlank()) user.append("\nEarlier cells (context, already executed):\n```java\n").append(trim(context, 6000)).append("\n```\n");
        if (code != null && !code.isBlank()) user.append("\nCurrent code:\n```java\n").append(trim(code, 8000)).append("\n```\n");
        if (error != null && !error.isBlank()) user.append("\nError / stack trace:\n```\n").append(trim(error, 3000)).append("\n```\n");

        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", model);
            body.put("temperature", 0.2);
            body.put("messages", List.of(Map.of("role", "system", "content", system), Map.of("role", "user", "content", user.toString())));
            String url = baseUrl.replaceAll("/+$", "") + "/chat/completions";
            HttpRequest.Builder rb = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(90))
                    .header("Content-Type", "application/json");
            if (!apiKey.isEmpty()) rb.header("Authorization", "Bearer " + apiKey);
            HttpResponse<String> resp = http.send(rb.POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body))).build(),
                    HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() / 100 != 2) {
                out.put("ok", false);
                out.put("hint", "The AI provider answered HTTP " + resp.statusCode() + ": " + trim(resp.body(), 400)
                        + "\nCheck AI_BASE_URL, AI_API_KEY and AI_MODEL in backend/.env (local) or docker.env (Docker).");
                return out;
            }
            JsonNode root = mapper.readTree(resp.body());
            String text = root.path("choices").path(0).path("message").path("content").asText("");
            out.put("ok", true);
            out.put("message", text);
            Matcher m = FENCE.matcher(text);
            out.put("code", m.find() ? m.group(1).stripTrailing() : null);
            return out;
        } catch (Exception e) {
            out.put("ok", false);
            out.put("hint", "Could not reach the AI provider at " + baseUrl + " (" + e.getMessage() + "). "
                    + "If you use Ollama make sure it is running (`ollama serve`) and the model is pulled (`ollama pull " + model + "`).");
            return out;
        }
    }

    private static String trim(String s, int max) {
        return s.length() <= max ? s : s.substring(s.length() - max);
    }
}
