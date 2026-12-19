package dev.javalab.repo;

import dev.javalab.model.JoinCode;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface JoinRepo extends JpaRepository<JoinCode, Long> {
    Optional<JoinCode> findByCode(String code);
    Optional<JoinCode> findFirstByFileIdAndRole(long fileId, String role);
    void deleteByFileId(long fileId);
}
