package dev.javalab.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Builders for nbformat-v4 compatible .ijnb notebooks and starter .java files. */
public final class Templates {
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private Templates() {}

    private static List<String> lines(String src) {
        List<String> out = new ArrayList<>();
        String[] parts = src.split("\n", -1);
        for (int i = 0; i < parts.length; i++) out.add(i < parts.length - 1 ? parts[i] + "\n" : parts[i]);
        return out;
    }

    private static Map<String, Object> cell(String type, String src) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("cell_type", type);
        c.put("id", UUID.randomUUID().toString().replace("-", "").substring(0, 8));
        c.put("metadata", new LinkedHashMap<>());
        c.put("source", lines(src));
        if (type.equals("code")) {
            c.put("execution_count", null);
            c.put("outputs", new ArrayList<>());
        }
        return c;
    }

    private static String notebook(List<Map<String, Object>> cells) {
        Map<String, Object> nb = new LinkedHashMap<>();
        nb.put("cells", cells);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("kernelspec", Map.of("display_name", "Java (JShell)", "language", "java", "name", "java"));
        meta.put("language_info", Map.of("name", "java", "file_extension", ".java", "mimetype", "text/x-java-source"));
        nb.put("metadata", meta);
        nb.put("nbformat", 4);
        nb.put("nbformat_minor", 5);
        try {
            return MAPPER.writerWithDefaultPrettyPrinter().writeValueAsString(nb);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    public static String emptyNotebook() {
        List<Map<String, Object>> cells = new ArrayList<>();
        cells.add(cell("code", "System.out.println(\"Hello, JavaLab!\");"));
        return notebook(cells);
    }

    public static String welcomeNotebook() {
        List<Map<String, Object>> cells = new ArrayList<>();
        cells.add(cell("markdown", """
                # Welcome to JavaLab Studio ☀️

                This notebook runs on a **real, stateful JShell kernel**. Anything you declare in one cell
                — variables, methods, imports and classes — is still there in the next cell.

                1. Press **Shift+Enter** (or the ▶ button) to run a cell.
                2. Share this file with the **Share** button and edit together, live.
                3. Hit **Commit** to save a version, and **History** to roll back any time.

                > Tip: if a cell fails, click **Fix with AI** on the error card."""));
        cells.add(cell("code", """
                // Cell 1: variables and methods persist across cells
                int base = 21;
                String greeting = "Hello from JavaLab!";
                int doubleIt(int n) { return n * 2; }

                System.out.println(greeting);
                doubleIt(base)"""));
        cells.add(cell("code", """
                // Cell 2: collections — and we can still use `base` and `doubleIt` from Cell 1
                List<String> languages = new ArrayList<>(List.of("Java", "Kotlin", "Scala"));
                languages.add("Groovy");

                Map<String, Integer> lengths = new TreeMap<>();
                for (String l : languages) lengths.put(l, l.length());

                System.out.println("Languages: " + languages);
                System.out.println("Doubled base: " + doubleIt(base));
                lengths"""));
        cells.add(cell("code", """
                // Cell 3: declare a record + use streams on the state we built above
                record Language(String name, int letters) {}

                var ranked = languages.stream()
                    .map(n -> new Language(n, n.length()))
                    .sorted(Comparator.comparingInt(Language::letters).reversed())
                    .toList();

                ranked.forEach(System.out::println);
                ranked.get(0)"""));
        return notebook(cells);
    }

    public static String javaTemplate(String fileName) {
        String cls = fileName.replaceAll("\\.java$", "").replaceAll("[^A-Za-z0-9_$]", "_");
        if (cls.isEmpty() || Character.isDigit(cls.charAt(0))) cls = "_" + cls;
        return "public class " + cls + " {\n    public static void main(String[] args) {\n"
                + "        System.out.println(\"Hello, JavaLab!\");\n    }\n}\n";
    }

    public static String helloWorld() {
        return """
                import java.util.List;

                public class HelloWorld {
                    public static void main(String[] args) {
                        List<String> friends = List.of("Ada", "Linus", "Grace");
                        for (String f : friends) {
                            System.out.println("Hello, " + f + "! ☀️");
                        }
                        System.out.println("Sum of 1..10 = " + java.util.stream.IntStream.rangeClosed(1, 10).sum());
                    }
                }
                """;
    }
}
