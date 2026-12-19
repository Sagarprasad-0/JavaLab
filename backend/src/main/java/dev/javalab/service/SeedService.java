package dev.javalab.service;

import dev.javalab.model.FileEntry;
import dev.javalab.model.Friendship;
import dev.javalab.model.UserAccount;
import dev.javalab.repo.FriendRepo;
import dev.javalab.repo.UserRepo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

@Service
public class SeedService {
    private static final Logger log = LoggerFactory.getLogger(SeedService.class);
    public static final String DEMO_PASSWORD = "demo1234";

    private final FileService files;
    private final UserService users;
    private final UserRepo userRepo;
    private final FriendRepo friends;

    public SeedService(FileService files, UserService users, UserRepo userRepo, FriendRepo friends) {
        this.files = files;
        this.users = users;
        this.userRepo = userRepo;
        this.friends = friends;
    }

    /** Creates the pre-seeded "Getting Started" sample workspace for a user. */
    public void seedWorkspace(UserAccount u) {
        FileEntry folder = files.create(u.id, null, "Getting Started", "folder", null);
        files.create(u.id, folder.id, "WelcomeToJavaLab.ijnb", "ijnb", Templates.welcomeNotebook());
        files.create(u.id, folder.id, "HelloWorld.java", "java", Templates.helloWorld());
    }

    public UserAccount ensureDemoUser(String username, String color, String emoji) {
        return userRepo.findByUsernameIgnoreCase(username).orElseGet(() -> {
            UserAccount u = users.create(username, username + "@javalab.dev", DEMO_PASSWORD, color, emoji);
            seedWorkspace(u);
            return u;
        });
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        try {
            UserAccount demo = ensureDemoUser("demo", "#FF6B4A", "🦊");
            UserAccount alex = ensureDemoUser("alex", "#3B82F6", "🐬");
            if (friends.findByRequesterIdAndAddresseeId(demo.id, alex.id).isEmpty()
                    && friends.findByRequesterIdAndAddresseeId(alex.id, demo.id).isEmpty()) {
                Friendship f = new Friendship();
                f.requesterId = demo.id;
                f.addresseeId = alex.id;
                f.status = "ACCEPTED";
                friends.save(f);
            }
            log.info("Demo accounts ready: demo / alex (password {})", DEMO_PASSWORD);
        } catch (Exception e) {
            log.warn("Seeding failed: {}", e.toString());
        }
    }
}
