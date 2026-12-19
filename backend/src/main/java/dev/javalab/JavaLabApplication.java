package dev.javalab;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;

import java.nio.file.Files;
import java.nio.file.Path;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class JavaLabApplication {
    public static void main(String[] args) throws Exception {
        String db = System.getenv().getOrDefault("DB_PATH", "./data/javalab.db");
        Path parent = Path.of(db).toAbsolutePath().getParent();
        if (parent != null) Files.createDirectories(parent);
        SpringApplication.run(JavaLabApplication.class, args);
    }
}
