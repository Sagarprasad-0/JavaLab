package dev.javalab.web;

import dev.javalab.config.JwtService;
import dev.javalab.model.UserAccount;
import dev.javalab.repo.UserRepo;
import dev.javalab.service.SeedService;
import dev.javalab.service.UserService;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    record SignupReq(String username, String email, String password, String avatarColor, String avatarEmoji) {}
    record LoginReq(String identifier, String password) {}
    record DemoReq(String user) {}

    private final UserRepo repo;
    private final UserService users;
    private final JwtService jwt;
    private final SeedService seed;

    public AuthController(UserRepo repo, UserService users, JwtService jwt, SeedService seed) {
        this.repo = repo;
        this.users = users;
        this.jwt = jwt;
        this.seed = seed;
    }

    private Map<String, Object> session(UserAccount u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("token", jwt.create(u.id));
        Map<String, Object> d = users.dto(u);
        d.put("email", u.email);
        m.put("user", d);
        return m;
    }

    @PostMapping("/signup")
    public Map<String, Object> signup(@RequestBody SignupReq r) {
        String username = r.username() == null ? "" : r.username().trim();
        String email = r.email() == null ? "" : r.email().trim();
        if (!username.matches("[A-Za-z0-9_.-]{3,24}"))
            throw new ApiException(400, "Username must be 3-24 characters: letters, numbers, _ . -");
        if (!email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) throw new ApiException(400, "Please enter a valid email");
        if (r.password() == null || r.password().length() < 6) throw new ApiException(400, "Password must be at least 6 characters");
        if (repo.findByUsernameIgnoreCase(username).isPresent()) throw new ApiException(409, "That username is taken");
        if (repo.findByEmailIgnoreCase(email).isPresent()) throw new ApiException(409, "That email is already registered");
        UserAccount u = users.create(username, email, r.password(), r.avatarColor(), r.avatarEmoji());
        seed.seedWorkspace(u);
        return session(u);
    }

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody LoginReq r) {
        String id = r.identifier() == null ? "" : r.identifier().trim();
        UserAccount u = repo.findByUsernameIgnoreCase(id).or(() -> repo.findByEmailIgnoreCase(id))
                .orElseThrow(() -> new ApiException(401, "Wrong username/email or password"));
        if (r.password() == null || !users.matches(u, r.password())) throw new ApiException(401, "Wrong username/email or password");
        return session(u);
    }

    @PostMapping("/demo")
    public Map<String, Object> demo(@RequestBody(required = false) DemoReq r) {
        boolean alex = r != null && "alex".equalsIgnoreCase(r.user());
        UserAccount u = alex ? seed.ensureDemoUser("alex", "#3B82F6", "🐬") : seed.ensureDemoUser("demo", "#FF6B4A", "🦊");
        return session(u);
    }

    @GetMapping("/me")
    public Map<String, Object> me() {
        UserAccount u = users.get(Auth.uid());
        Map<String, Object> d = users.dto(u);
        d.put("email", u.email);
        return Map.of("user", d);
    }
}
