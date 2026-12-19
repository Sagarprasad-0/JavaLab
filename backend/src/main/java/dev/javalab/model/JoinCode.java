package dev.javalab.model;

import jakarta.persistence.*;

@Entity
@Table(name = "join_codes")
public class JoinCode {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @Column(unique = true, nullable = false)
    public String code;
    public long fileId;
    public String role;
    public long createdBy;
    public long createdAt = System.currentTimeMillis();
}
