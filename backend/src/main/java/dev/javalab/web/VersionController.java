package dev.javalab.web;

import dev.javalab.model.Version;
import dev.javalab.repo.VersionRepo;
import dev.javalab.service.AccessService;
import dev.javalab.service.AccessService.Access;
import dev.javalab.service.FileService;
import dev.javalab.service.VersionService;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/files/{fileId}/versions")
public class VersionController {
    record CommitReq(String message, String tag, String content) {}

    private final VersionRepo repo;
    private final VersionService service;
    private final AccessService access;
    private final FileService files;
    private final Dtos dtos;

    public VersionController(VersionRepo repo, VersionService service, AccessService access, FileService files, Dtos dtos) {
        this.repo = repo;
        this.service = service;
        this.access = access;
        this.files = files;
        this.dtos = dtos;
    }

    private Map<String, Object> dto(Version v, boolean withContent) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", v.id);
        m.put("number", v.number);
        m.put("hash", v.hash);
        m.put("message", v.message);
        m.put("tag", v.tag);
        m.put("parentId", v.parentId);
        m.put("createdAt", v.createdAt);
        m.put("author", dtos.user(v.authorId));
        if (withContent) m.put("content", v.content);
        return m;
    }

    private Version load(long fileId, long vid) {
        Version v = repo.findById(vid).orElseThrow(() -> new ApiException(404, "Version not found"));
        if (v.fileId != fileId) throw new ApiException(404, "Version not found");
        return v;
    }

    @GetMapping
    public List<Map<String, Object>> list(@PathVariable long fileId) {
        access.get(fileId, Auth.uid());
        return repo.findByFileIdOrderByNumberDesc(fileId).stream().map(v -> dto(v, false)).toList();
    }

    @GetMapping("/{vid}")
    public Map<String, Object> get(@PathVariable long fileId, @PathVariable long vid) {
        access.get(fileId, Auth.uid());
        return dto(load(fileId, vid), true);
    }

    @PostMapping
    public Map<String, Object> commit(@PathVariable long fileId, @RequestBody CommitReq r) {
        long uid = Auth.uid();
        Access a = access.get(fileId, uid).write();
        if (r.message() == null || r.message().isBlank()) throw new ApiException(400, "A commit message is required");
        String content = r.content() != null ? r.content() : files.read(a.entry());
        files.write(a.entry(), content);
        return dto(service.snapshot(fileId, uid, r.message().trim(), r.tag(), content), false);
    }

    @PostMapping("/{vid}/rollback")
    public Map<String, Object> rollback(@PathVariable long fileId, @PathVariable long vid) {
        long uid = Auth.uid();
        Access a = access.get(fileId, uid).write();
        Version target = load(fileId, vid);
        files.write(a.entry(), target.content);
        Version nv = service.snapshot(fileId, uid, "Rolled back to v" + target.number + ": " + target.message, null, target.content);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("content", target.content);
        out.put("version", dto(nv, false));
        return out;
    }
}
