package dev.javalab.model;

import jakarta.persistence.*;

@Entity
@Table(name = "file_entries")
public class FileEntry {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public long ownerId;
    public Long parentId;
    public String name;
    public boolean folder;
    /** folder | ijnb | java */
    public String type;
    public long createdAt = System.currentTimeMillis();
    public long updatedAt = System.currentTimeMillis();
}
