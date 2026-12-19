package dev.javalab.web;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.javalab.model.FileEntry;
import dev.javalab.model.FileShare;
import dev.javalab.repo.FileRepo;
import dev.javalab.repo.ShareRepo;
import dev.javalab.service.AccessService;
import dev.javalab.service.AccessService.Access;
import dev.javalab.service.FileService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.*;

@RestController
@RequestMapping("/api/files")
public class FileController {
    record CreateReq(Long parentId, String name, String type) {}
    record ContentReq(String content) {}
    record RenameReq(String name) {}
    record MoveReq(Long parentId) {}

    private final FileService files;
    private final AccessService access;
    private final FileRepo fileRepo;
    private final ShareRepo shareRepo;
    private final Dtos dtos;
    private final ObjectMapper mapper = new ObjectMapper();

    public FileController(FileService files, AccessService access, FileRepo fileRepo, ShareRepo shareRepo, Dtos dtos) {
        this.files = files;
        this.access = access;
        this.fileRepo = fileRepo;
        this.shareRepo = shareRepo;
        this.dtos = dtos;
    }

    @GetMapping
    public Map<String, Object> list() {
        return Map.of("entries", files.tree(Auth.uid()).stream().map(dtos::entry).toList());
    }

    @GetMapping("/shared")
    public List<Map<String, Object>> shared() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (FileShare s : shareRepo.findByUserId(Auth.uid())) {
            Optional<FileEntry> e = fileRepo.findById(s.fileId);
            if (e.isEmpty()) continue;
            Map<String, Object> m = new LinkedHashMap<>(dtos.entry(e.get()));
            m.put("role", s.role);
            m.put("owner", dtos.user(e.get().ownerId));
            m.put("sharedAt", s.createdAt);
            out.add(m);
        }
        out.sort((a, b) -> Long.compare((Long) b.get("updatedAt"), (Long) a.get("updatedAt")));
        return out;
    }

    @PostMapping
    public Map<String, Object> create(@RequestBody CreateReq r) {
        return dtos.entry(files.create(Auth.uid(), r.parentId(), r.name(), r.type(), null));
    }

    @GetMapping("/{id}")
    public Map<String, Object> get(@PathVariable long id) {
        Access a = access.get(id, Auth.uid());
        if (a.entry().folder) throw new ApiException(400, "That's a folder");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("entry", dtos.entry(a.entry()));
        m.put("content", files.read(a.entry()));
        m.put("role", a.role());
        m.put("owner", dtos.user(a.entry().ownerId));
        return m;
    }

    @PutMapping("/{id}/content")
    public Map<String, Object> save(@PathVariable long id, @RequestBody ContentReq r) {
        Access a = access.get(id, Auth.uid()).write();
        if (r.content() != null && r.content().length() > 5_000_000) throw new ApiException(413, "File is too large");
        files.write(a.entry(), r.content());
        return Map.of("ok", true, "updatedAt", a.entry().updatedAt);
    }

    @PutMapping("/{id}/rename")
    public Map<String, Object> rename(@PathVariable long id, @RequestBody RenameReq r) {
        Access a = access.get(id, Auth.uid()).owner();
        return dtos.entry(files.rename(a.entry(), r.name()));
    }

    @PutMapping("/{id}/move")
    public Map<String, Object> move(@PathVariable long id, @RequestBody MoveReq r) {
        Access a = access.get(id, Auth.uid()).owner();
        return dtos.entry(files.move(a.entry(), r.parentId()));
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> delete(@PathVariable long id) {
        Access a = access.get(id, Auth.uid()).owner();
        files.delete(a.entry());
        return Map.of("ok", true);
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<byte[]> download(@PathVariable long id) {
        Access a = access.get(id, Auth.uid());
        if (a.entry().folder) throw new ApiException(400, "Folders can't be downloaded");
        byte[] data = files.read(a.entry()).getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + a.entry().name.replace("\"", "") + "\"")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(data);
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, Object> upload(@RequestParam("file") MultipartFile file,
                                      @RequestParam(value = "parentId", required = false) Long parentId) throws Exception {
        long uid = Auth.uid();
        String original = Optional.ofNullable(file.getOriginalFilename()).orElse("upload");
        String base = original.substring(Math.max(original.lastIndexOf('/'), original.lastIndexOf('\\')) + 1);
        String lower = base.toLowerCase();
        String type = lower.endsWith(".ijnb") ? "ijnb" : lower.endsWith(".java") ? "java" : null;
        if (type == null) throw new ApiException(400, "Only .ijnb and .java files can be imported");
        String content = new String(file.getBytes(), StandardCharsets.UTF_8);
        if (type.equals("ijnb")) {
            try {
                JsonNode n = mapper.readTree(content);
                if (!n.has("cells") || !n.get("cells").isArray()) throw new IllegalArgumentException();
            } catch (Exception e) {
                throw new ApiException(400, "That doesn't look like a valid .ijnb notebook (expected nbformat JSON with a \"cells\" array)");
            }
        }
        String stem = base.substring(0, base.length() - type.length() - 1);
        for (int i = 0; i < 30; i++) {
            String name = (i == 0 ? stem : stem + " (" + i + ")") + "." + type;
            try {
                return dtos.entry(files.create(uid, parentId, name, type, content));
            } catch (ApiException e) {
                if (e.status != 409) throw e;
            }
        }
        throw new ApiException(409, "Could not find a free file name");
    }
}
