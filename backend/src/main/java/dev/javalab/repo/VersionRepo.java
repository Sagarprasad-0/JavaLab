package dev.javalab.repo;

import dev.javalab.model.Version;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VersionRepo extends JpaRepository<Version, Long> {
    List<Version> findByFileIdOrderByNumberDesc(long fileId);
    Optional<Version> findFirstByFileIdOrderByNumberDesc(long fileId);
    void deleteByFileId(long fileId);
}
