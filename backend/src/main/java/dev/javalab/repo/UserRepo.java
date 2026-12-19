package dev.javalab.repo;

import dev.javalab.model.UserAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepo extends JpaRepository<UserAccount, Long> {
    Optional<UserAccount> findByUsernameIgnoreCase(String username);
    Optional<UserAccount> findByEmailIgnoreCase(String email);
    Optional<UserAccount> findByFriendCodeIgnoreCase(String code);
    List<UserAccount> findTop10ByUsernameContainingIgnoreCase(String q);
}
