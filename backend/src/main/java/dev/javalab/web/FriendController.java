package dev.javalab.web;

import dev.javalab.model.Friendship;
import dev.javalab.model.UserAccount;
import dev.javalab.repo.FriendRepo;
import dev.javalab.repo.UserRepo;
import dev.javalab.service.PresenceService;
import dev.javalab.service.UserService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api")
public class FriendController {
    record RequestBodyDto(Long userId, String target) {}

    private final FriendRepo repo;
    private final UserRepo userRepo;
    private final UserService users;
    private final PresenceService presence;

    public FriendController(FriendRepo repo, UserRepo userRepo, UserService users, PresenceService presence) {
        this.repo = repo;
        this.userRepo = userRepo;
        this.users = users;
        this.presence = presence;
    }

    @PostMapping("/presence/ping")
    public Map<String, Object> ping() {
        presence.touch(Auth.uid());
        return Map.of("ok", true);
    }

    @GetMapping("/friends")
    public Map<String, Object> list() {
        long uid = Auth.uid();
        List<Map<String, Object>> friends = new ArrayList<>(), incoming = new ArrayList<>(), outgoing = new ArrayList<>();
        for (Friendship f : repo.findByRequesterIdOrAddresseeId(uid, uid)) {
            long other = f.requesterId == uid ? f.addresseeId : f.requesterId;
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", f.id);
            row.put("user", users.dto(other));
            if ("ACCEPTED".equals(f.status)) friends.add(row);
            else if (f.addresseeId == uid) incoming.add(row);
            else outgoing.add(row);
        }
        friends.sort(Comparator.comparing((Map<String, Object> m) -> !Boolean.TRUE.equals(((Map<?, ?>) m.get("user")).get("online")))
                .thenComparing(m -> String.valueOf(((Map<?, ?>) m.get("user")).get("username")).toLowerCase()));
        return Map.of("friends", friends, "incoming", incoming, "outgoing", outgoing);
    }

    @GetMapping("/users/search")
    public List<Map<String, Object>> search(@RequestParam("q") String q) {
        long uid = Auth.uid();
        String term = q == null ? "" : q.trim();
        if (term.length() < 2) return List.of();
        Map<Long, UserAccount> found = new LinkedHashMap<>();
        userRepo.findByFriendCodeIgnoreCase(term.replaceAll("[^A-Za-z0-9]", "")).ifPresent(u -> found.put(u.id, u));
        for (UserAccount u : userRepo.findTop10ByUsernameContainingIgnoreCase(term)) found.putIfAbsent(u.id, u);
        List<Friendship> mine = repo.findByRequesterIdOrAddresseeId(uid, uid);
        List<Map<String, Object>> out = new ArrayList<>();
        for (UserAccount u : found.values()) {
            String relation = u.id == uid ? "self" : "none";
            for (Friendship f : mine) {
                if (f.requesterId == u.id || f.addresseeId == u.id) {
                    relation = "ACCEPTED".equals(f.status) ? "friend" : (f.requesterId == uid ? "outgoing" : "incoming");
                }
            }
            Map<String, Object> m = new LinkedHashMap<>(users.dto(u));
            m.put("relation", relation);
            out.add(m);
        }
        return out;
    }

    @Transactional
    @PostMapping("/friends/request")
    public Map<String, Object> request(@RequestBody RequestBodyDto r) {
        long uid = Auth.uid();
        UserAccount target;
        if (r.userId() != null) {
            target = users.get(r.userId());
        } else {
            String t = r.target() == null ? "" : r.target().trim();
            target = userRepo.findByFriendCodeIgnoreCase(t.replaceAll("[^A-Za-z0-9]", ""))
                    .or(() -> userRepo.findByUsernameIgnoreCase(t))
                    .orElseThrow(() -> new ApiException(404, "No user found with that username or friend code"));
        }
        if (target.id == uid) throw new ApiException(400, "That's you! Share your friend code with a friend instead.");
        Optional<Friendship> reverse = repo.findByRequesterIdAndAddresseeId(target.id, uid);
        if (reverse.isPresent()) {
            Friendship f = reverse.get();
            f.status = "ACCEPTED";
            repo.save(f);
            return Map.of("status", "accepted", "message", "You and " + target.username + " are now friends!");
        }
        if (repo.findByRequesterIdAndAddresseeId(uid, target.id).isPresent())
            throw new ApiException(409, "Request already sent or you're already friends");
        Friendship f = new Friendship();
        f.requesterId = uid;
        f.addresseeId = target.id;
        repo.save(f);
        return Map.of("status", "pending", "message", "Friend request sent to " + target.username);
    }

    @PostMapping("/friends/{id}/accept")
    public Map<String, Object> accept(@PathVariable long id) {
        long uid = Auth.uid();
        Friendship f = repo.findById(id).orElseThrow(() -> new ApiException(404, "Request not found"));
        if (f.addresseeId != uid) throw new ApiException(403, "This request isn't addressed to you");
        f.status = "ACCEPTED";
        repo.save(f);
        return Map.of("ok", true);
    }

    @PostMapping("/friends/{id}/decline")
    public Map<String, Object> decline(@PathVariable long id) {
        long uid = Auth.uid();
        Friendship f = repo.findById(id).orElseThrow(() -> new ApiException(404, "Request not found"));
        if (f.addresseeId != uid && f.requesterId != uid) throw new ApiException(403, "Not your request");
        repo.delete(f);
        return Map.of("ok", true);
    }

    @Transactional
    @DeleteMapping("/friends/{userId}")
    public Map<String, Object> remove(@PathVariable long userId) {
        long uid = Auth.uid();
        repo.findByRequesterIdAndAddresseeId(uid, userId).ifPresent(repo::delete);
        repo.findByRequesterIdAndAddresseeId(userId, uid).ifPresent(repo::delete);
        return Map.of("ok", true);
    }
}
