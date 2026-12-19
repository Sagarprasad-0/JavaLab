package dev.javalab.service;

import dev.javalab.model.Version;
import dev.javalab.repo.VersionRepo;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Optional;

@Service
public class VersionService {
    private final VersionRepo repo;

    public VersionService(VersionRepo repo) {
        this.repo = repo;
    }

    /** Stores an immutable snapshot of a file's full content. */
    @Transactional
    public Version snapshot(long fileId, long authorId, String message, String tag, String content) {
        Optional<Version> last = repo.findFirstByFileIdOrderByNumberDesc(fileId);
        Version v = new Version();
        v.fileId = fileId;
        v.number = last.map(l -> l.number + 1).orElse(1);
        v.parentId = last.map(l -> l.id).orElse(null);
        v.authorId = authorId;
        v.message = message;
        v.tag = tag == null || tag.isBlank() ? null : tag.trim();
        v.content = content;
        v.createdAt = System.currentTimeMillis();
        v.hash = sha1(fileId + ":" + v.number + ":" + v.createdAt + ":" + content).substring(0, 7);
        return repo.save(v);
    }

    private static String sha1(String s) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-1").digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : d) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
