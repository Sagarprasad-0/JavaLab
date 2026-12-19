package dev.javalab.model;

import jakarta.persistence.*;

@Entity
@Table(name = "file_shares")
public class FileShare {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public long fileId;
    public long userId;
    /** EDITOR or VIEWER */
    public String role;
    public long createdAt = System.currentTimeMillis();
}
