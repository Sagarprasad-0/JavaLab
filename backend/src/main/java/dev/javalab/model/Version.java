package dev.javalab.model;

import jakarta.persistence.*;

@Entity
@Table(name = "versions")
public class Version {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public long fileId;
    public int number;
    public String hash;
    public long authorId;
    public Long parentId;
    @Column(length = 2000)
    public String message;
    public String tag;
    @Column(columnDefinition = "TEXT")
    public String content;
    public long createdAt = System.currentTimeMillis();
}
