package dev.javalab.service;

import dev.javalab.model.FileEntry;
import dev.javalab.model.FileShare;
import dev.javalab.repo.FileRepo;
import dev.javalab.repo.ShareRepo;
import dev.javalab.web.ApiException;
import org.springframework.stereotype.Service;

import java.util.Optional;

/** Resolves OWNER / EDITOR / VIEWER roles (shares on a folder apply to everything below it). */
@Service
public class AccessService {
    private final FileRepo files;
    private final ShareRepo shares;

    public AccessService(FileRepo files, ShareRepo shares) {
        this.files = files;
        this.shares = shares;
    }

    public record Access(FileEntry entry, String role) {
        public boolean canWrite() { return role.equals("OWNER") || role.equals("EDITOR"); }

        public Access write() {
            if (!canWrite()) throw new ApiException(403, "You have view-only access to this file");
            return this;
        }

        public Access owner() {
            if (!role.equals("OWNER")) throw new ApiException(403, "Only the owner can do that");
            return this;
        }
    }

    public String role(FileEntry e, long uid) {
        if (e.ownerId == uid) return "OWNER";
        String best = null;
        FileEntry cur = e;
        int guard = 0;
        while (cur != null && guard++ < 64) {
            Optional<FileShare> s = shares.findByFileIdAndUserId(cur.id, uid);
            if (s.isPresent()) {
                if ("EDITOR".equals(s.get().role)) return "EDITOR";
                best = "VIEWER";
            }
            cur = cur.parentId == null ? null : files.findById(cur.parentId).orElse(null);
        }
        return best;
    }

    public Access get(long fileId, long uid) {
        FileEntry e = files.findById(fileId).orElseThrow(() -> new ApiException(404, "File not found"));
        String role = role(e, uid);
        if (role == null) throw new ApiException(403, "You don't have access to this file");
        return new Access(e, role);
    }
}
