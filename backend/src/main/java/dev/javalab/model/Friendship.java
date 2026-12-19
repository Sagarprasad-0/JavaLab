package dev.javalab.model;

import jakarta.persistence.*;

@Entity
@Table(name = "friendships")
public class Friendship {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public long requesterId;
    public long addresseeId;
    /** PENDING or ACCEPTED */
    public String status = "PENDING";
    public long createdAt = System.currentTimeMillis();
}
