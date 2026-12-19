package dev.javalab.repo;

import dev.javalab.model.FileEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FileRepo extends JpaRepository<FileEntry, Long> {
    List<FileEntry> findByOwnerId(long ownerId);
    List<FileEntry> findByOwnerIdAndParentIdIsNull(long ownerId);
    List<FileEntry> findByParentId(Long parentId);
}
