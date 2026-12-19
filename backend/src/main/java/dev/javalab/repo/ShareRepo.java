package dev.javalab.repo;

import dev.javalab.model.FileShare;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ShareRepo extends JpaRepository<FileShare, Long> {
    List<FileShare> findByFileId(long fileId);
    List<FileShare> findByUserId(long userId);
    Optional<FileShare> findByFileIdAndUserId(long fileId, long userId);
    void deleteByFileId(long fileId);
}
