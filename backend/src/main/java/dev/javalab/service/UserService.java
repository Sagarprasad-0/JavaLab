package dev.javalab.service;

import dev.javalab.model.UserAccount;
import dev.javalab.repo.UserRepo;
import dev.javalab.web.ApiException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class UserService {
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RND = new SecureRandom();

    private final UserRepo users;
    private final PasswordEncoder encoder;
    private final PresenceService presence;

    public UserService(UserRepo users, PasswordEncoder encoder, PresenceService presence) {
        this.users = users;
        this.encoder = encoder;
        this.presence = presence;
    }

    public static String randomCode(int len) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < len; i++) sb.append(ALPHABET.charAt(RND.nextInt(ALPHABET.length())));
        return sb.toString();
    }

    public UserAccount create(String username, String email, String password, String color, String emoji) {
        UserAccount u = new UserAccount();
        u.username = username;
        u.email = email.toLowerCase();
        u.passwordHash = encoder.encode(password);
        u.avatarColor = color == null || color.isBlank() ? "#FF6B4A" : color;
        u.avatarEmoji = emoji == null || emoji.isBlank() ? "😀" : emoji;
        String code;
        do { code = randomCode(6); } while (users.findByFriendCodeIgnoreCase(code).isPresent());
        u.friendCode = code;
        return users.save(u);
    }

    public boolean matches(UserAccount u, String raw) {
        return encoder.matches(raw, u.passwordHash);
    }

    public UserAccount get(long id) {
        return users.findById(id).orElseThrow(() -> new ApiException(404, "User not found"));
    }

    /** Public view of a user (never includes password hash). */
    public Map<String, Object> dto(UserAccount u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.id);
        m.put("username", u.username);
        m.put("avatarColor", u.avatarColor);
        m.put("avatarEmoji", u.avatarEmoji);
        m.put("friendCode", u.friendCode);
        m.put("online", presence.isOnline(u.id));
        return m;
    }

    public Map<String, Object> dto(long id) {
        return users.findById(id).map(this::dto).orElse(Map.of("id", id, "username", "unknown"));
    }
}
