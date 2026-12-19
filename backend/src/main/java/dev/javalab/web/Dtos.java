package dev.javalab.web;

import dev.javalab.model.FileEntry;
import dev.javalab.service.UserService;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class Dtos {
    private final UserService users;

    public Dtos(UserService users) {
        this.users = users;
    }

    public Map<String, Object> entry(FileEntry e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.id);
        m.put("parentId", e.parentId);
        m.put("ownerId", e.ownerId);
        m.put("name", e.name);
        m.put("folder", e.folder);
        m.put("type", e.type);
        m.put("createdAt", e.createdAt);
        m.put("updatedAt", e.updatedAt);
        return m;
    }

    public Map<String, Object> user(long id) {
        return users.dto(id);
    }
}
