package dev.javalab.web;

import dev.javalab.model.FileEntry;
import dev.javalab.model.FileShare;
import dev.javalab.model.JoinCode;
import dev.javalab.repo.FriendRepo;
import dev.javalab.repo.FileRepo;
import dev.javalab.repo.JoinRepo;
import dev.javalab.repo.ShareRepo;
import dev.javalab.service.AccessService;
import dev.javalab.service.AccessService.Access;
import dev.javalab.service.UserService;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api")
public class ShareController {
    record ShareReq(Long userId, String role) {}
    record RoleReq(String role) {}

    private final AccessService access;
    private final ShareRepo shares;
    private final JoinRepo joins;
    private final FriendRepo friends;
    private final FileRepo files;
    private final Dtos dtos;

    public ShareController(AccessService access, ShareRepo shares, JoinRepo joins, FriendRepo friends, FileRepo files, Dtos dtos) {
        this.access = access;
        this.shares = shares;
        this.joins = joins;
        this.friends = friends;
        this.files = files;
        this.dtos = dtos;
    }

    private static String role(String r) {
        String v = r == null ? "" : r.toUpperCase();
        if (!v.equals("EDITOR") && !v.equals("VIEWER")) throw new ApiException(400, "Role must be EDITOR or VIEWER");
        return v;
    }

    private static String display(String code) {
        return code.substring(0, 3) + "-" + code.substring(3);
    }

    @GetMapping("/files/{id}/access")
    public Map<String, Object> list(@PathVariable long id) {
        Access a = access.get(id, Auth.uid());
        List<Map<String, Object>> members = new ArrayList<>();
        for (FileShare s : shares.findByFileId(id)) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("userId", s.userId);
            m.put("user", dtos.user(s.userId));
            m.put("role", s.role);
            members.add(m);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("owner", dtos.user(a.entry().ownerId));
        out.put("role", a.role());
        out.put("members", members);
        return out;
    }

    @PostMapping("/files/{id}/shares")
    public Map<String, Object> share(@PathVariable long id, @RequestBody ShareReq r) {
        long uid = Auth.uid();
        Access a = access.get(id, uid).owner();
        String role = role(r.role());
        if (r.userId() == null) throw new ApiException(400, "Pick a friend");
        if (r.userId() == a.entry().ownerId) throw new ApiException(400, "The owner already has full access");
        boolean friend = friends.findByRequesterIdAndAddresseeId(uid, r.userId()).filter(f -> "ACCEPTED".equals(f.status)).isPresent()
                || friends.findByRequesterIdAndAddresseeId(r.userId(), uid).filter(f -> "ACCEPTED".equals(f.status)).isPresent();
        if (!friend) throw new ApiException(403, "You can only invite friends. Add them from the Friends tab first.");
        FileShare s = shares.findByFileIdAndUserId(id, r.userId()).orElseGet(FileShare::new);
        s.fileId = id;
        s.userId = r.userId();
        s.role = role;
        shares.save(s);
        return Map.of("ok", true);
    }

    @PutMapping("/files/{id}/shares/{userId}")
    public Map<String, Object> changeRole(@PathVariable long id, @PathVariable long userId, @RequestBody RoleReq r) {
        access.get(id, Auth.uid()).owner();
        FileShare s = shares.findByFileIdAndUserId(id, userId).orElseThrow(() -> new ApiException(404, "Not a member"));
        s.role = role(r.role());
        shares.save(s);
        return Map.of("ok", true);
    }

    @Transactional
    @DeleteMapping("/files/{id}/shares/{userId}")
    public Map<String, Object> revoke(@PathVariable long id, @PathVariable long userId) {
        long uid = Auth.uid();
        Access a = access.get(id, uid);
        if (!a.role().equals("OWNER") && uid != userId) throw new ApiException(403, "Only the owner can remove other members");
        shares.findByFileIdAndUserId(id, userId).ifPresent(shares::delete);
        return Map.of("ok", true);
    }

    @Transactional
    @GetMapping("/files/{id}/join-code")
    public Map<String, Object> joinCode(@PathVariable long id, @RequestParam(defaultValue = "EDITOR") String role) {
        long uid = Auth.uid();
        access.get(id, uid).owner();
        String r = role(role);
        JoinCode jc = joins.findFirstByFileIdAndRole(id, r).orElseGet(() -> {
            JoinCode n = new JoinCode();
            do { n.code = UserService.randomCode(6); } while (joins.findByCode(n.code).isPresent());
            n.fileId = id;
            n.role = r;
            n.createdBy = uid;
            return joins.save(n);
        });
        return Map.of("code", jc.code, "display", display(jc.code), "role", jc.role);
    }

    @PostMapping("/join/{code}")
    public Map<String, Object> join(@PathVariable String code) {
        long uid = Auth.uid();
        String norm = code.replaceAll("[^A-Za-z0-9]", "").toUpperCase();
        JoinCode jc = joins.findByCode(norm).orElseThrow(() -> new ApiException(404, "That join code doesn't exist or was removed"));
        FileEntry e = files.findById(jc.fileId).orElseThrow(() -> new ApiException(404, "The shared file no longer exists"));
        if (e.ownerId == uid) return Map.of("fileId", e.id, "role", "OWNER", "name", e.name);
        FileShare s = shares.findByFileIdAndUserId(e.id, uid).orElse(null);
        if (s == null) {
            s = new FileShare();
            s.fileId = e.id;
            s.userId = uid;
            s.role = jc.role;
        } else if (s.role.equals("VIEWER") && jc.role.equals("EDITOR")) {
            s.role = "EDITOR";
        }
        shares.save(s);
        return Map.of("fileId", e.id, "role", s.role, "name", e.name);
    }
}
