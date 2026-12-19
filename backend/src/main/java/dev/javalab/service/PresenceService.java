package dev.javalab.service;

import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Tracks "online" users: anyone who made an authenticated call in the last 45 seconds. */
@Service
public class PresenceService {
    private final Map<Long, Long> lastSeen = new ConcurrentHashMap<>();

    public void touch(long userId) {
        lastSeen.put(userId, System.currentTimeMillis());
    }

    public boolean isOnline(long userId) {
        Long t = lastSeen.get(userId);
        return t != null && System.currentTimeMillis() - t < 45_000;
    }
}
