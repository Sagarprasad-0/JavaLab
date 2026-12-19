package dev.javalab.service;

import dev.javalab.model.FileEntry;
import dev.javalab.repo.FileRepo;
import dev.javalab.repo.JoinRepo;
import dev.javalab.repo.ShareRepo;
import dev.javalab.repo.VersionRepo;
import dev.javalab.web.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Deque;
import java.util.List;
import java.util.stream.Stream;

/** Keeps the file tree in SQLite and the real .ijnb / .java files on disk under ./workspaces/u{ownerId}/... */
@Service
public class FileService {
    private final FileRepo repo;
    private final ShareRepo shares;
    private final JoinRepo joins;
    private final VersionRepo versions;
    private final VersionService versionService;
    private final Path root;

    public FileService(FileRepo repo, ShareRepo shares, JoinRepo joins, VersionRepo versions,
                       VersionService versionService, @Value("${javalab.workspace-dir}") String dir) {
        this.repo = repo;
        this.shares = shares;
        this.joins = joins;
        this.versions = versions;
        this.versionService = versionService;
        this.root = Path.of(dir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot create workspace dir " + root, e);
        }
    }

    public Path pathOf(FileEntry e) {
        Deque<String> parts = new ArrayDeque<>();
        FileEntry cur = e;
        int guard = 0;
        while (cur != null && guard++ < 64) {
            parts.addFirst(cur.name);
            cur = cur.parentId == null ? null : repo.findById(cur.parentId).orElse(null);
        }
        Path p = root.resolve("u" + e.ownerId);
        for (String s : parts) p = p.resolve(s);
        return p.normalize();
    }

    public List<FileEntry> tree(long uid) {
        return repo.findByOwnerId(uid);
    }

    public FileEntry find(long id) {
        return repo.findById(id).orElseThrow(() -> new ApiException(404, "File not found"));
    }

    private static void validateName(String name) {
        if (name == null || name.isBlank() || name.length() > 100 || name.equals(".") || name.equals("..")
                || !name.matches("^[^/\\\\:*?\"<>|\\p{Cntrl}]+$")) {
            throw new ApiException(400, "Please use a valid name (no / \\ : * ? \" < > |)");
        }
    }

    private void ensureUnique(long ownerId, Long parentId, String name, Long exceptId) {
        List<FileEntry> siblings = parentId == null ? repo.findByOwnerIdAndParentIdIsNull(ownerId) : repo.findByParentId(parentId);
        for (FileEntry s : siblings) {
            if (s.name.equalsIgnoreCase(name) && !s.id.equals(exceptId))
                throw new ApiException(409, "\"" + name + "\" already exists in this folder");
        }
    }

    private FileEntry ownedFolder(long ownerId, Long parentId) {
        if (parentId == null) return null;
        FileEntry p = find(parentId);
        if (p.ownerId != ownerId || !p.folder) throw new ApiException(400, "Target must be one of your folders");
        return p;
    }

    @Transactional
    public FileEntry create(long ownerId, Long parentId, String rawName, String type, String content) {
        String name = rawName == null ? "" : rawName.trim();
        boolean folder = "folder".equals(type);
        if (!folder) {
            if (!"ijnb".equals(type) && !"java".equals(type)) throw new ApiException(400, "Unknown file type");
            if (!name.toLowerCase().endsWith("." + type)) name = name + "." + type;
        }
        validateName(name);
        ownedFolder(ownerId, parentId);
        ensureUnique(ownerId, parentId, name, null);

        FileEntry e = new FileEntry();
        e.ownerId = ownerId;
        e.parentId = parentId;
        e.name = name;
        e.folder = folder;
        e.type = type;
        repo.save(e);

        Path path = pathOf(e);
        try {
            if (folder) {
                Files.createDirectories(path);
            } else {
                String text = content != null ? content
                        : ("ijnb".equals(type) ? Templates.emptyNotebook() : Templates.javaTemplate(name));
                Files.createDirectories(path.getParent());
                Files.writeString(path, text, StandardCharsets.UTF_8);
                versionService.snapshot(e.id, ownerId, "Initial version", null, text);
            }
        } catch (IOException ex) {
            throw new ApiException(500, "Could not write to the workspace: " + ex.getMessage());
        }
        return e;
    }

    public String read(FileEntry e) {
        try {
            return Files.readString(pathOf(e), StandardCharsets.UTF_8);
        } catch (IOException ex) {
            return versions.findFirstByFileIdOrderByNumberDesc(e.id).map(v -> v.content)
                    .orElse("ijnb".equals(e.type) ? Templates.emptyNotebook() : "");
        }
    }

    @Transactional
    public void write(FileEntry e, String content) {
        if (e.folder) throw new ApiException(400, "Folders have no content");
        try {
            Path p = pathOf(e);
            Files.createDirectories(p.getParent());
            Files.writeString(p, content == null ? "" : content, StandardCharsets.UTF_8);
        } catch (IOException ex) {
            throw new ApiException(500, "Could not save file: " + ex.getMessage());
        }
        e.updatedAt = System.currentTimeMillis();
        repo.save(e);
    }

    @Transactional
    public FileEntry rename(FileEntry e, String rawName) {
        String name = rawName == null ? "" : rawName.trim();
        if (!e.folder) {
            if (!name.toLowerCase().endsWith("." + e.type)) name = name + "." + e.type;
        }
        validateName(name);
        ensureUnique(e.ownerId, e.parentId, name, e.id);
        Path from = pathOf(e);
        e.name = name;
        e.updatedAt = System.currentTimeMillis();
        Path to = pathOf(e);
        moveOnDisk(from, to);
        return repo.save(e);
    }

    @Transactional
    public FileEntry move(FileEntry e, Long newParentId) {
        ownedFolder(e.ownerId, newParentId);
        Long cur = newParentId;
        int guard = 0;
        while (cur != null && guard++ < 64) {
            if (cur.equals(e.id)) throw new ApiException(400, "You can't move a folder into itself");
            cur = find(cur).parentId;
        }
        ensureUnique(e.ownerId, newParentId, e.name, e.id);
        Path from = pathOf(e);
        e.parentId = newParentId;
        e.updatedAt = System.currentTimeMillis();
        Path to = pathOf(e);
        moveOnDisk(from, to);
        return repo.save(e);
    }

    private void moveOnDisk(Path from, Path to) {
        try {
            Files.createDirectories(to.getParent());
            if (Files.exists(from)) Files.move(from, to);
        } catch (IOException ex) {
            throw new ApiException(500, "Could not move: " + ex.getMessage());
        }
    }

    @Transactional
    public void delete(FileEntry e) {
        Path path = pathOf(e);
        List<FileEntry> all = new ArrayList<>();
        collect(e, all);
        for (FileEntry f : all) {
            shares.deleteByFileId(f.id);
            joins.deleteByFileId(f.id);
            versions.deleteByFileId(f.id);
            repo.delete(f);
        }
        try {
            if (Files.exists(path)) {
                try (Stream<Path> s = Files.walk(path)) {
                    s.sorted(Comparator.reverseOrder()).forEach(p -> p.toFile().delete());
                }
            }
        } catch (IOException ex) {
            throw new ApiException(500, "Could not delete: " + ex.getMessage());
        }
    }

    private void collect(FileEntry e, List<FileEntry> out) {
        out.add(e);
        if (e.folder) for (FileEntry c : repo.findByParentId(e.id)) collect(c, out);
    }
}
