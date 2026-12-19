package dev.javalab.repo;

import dev.javalab.model.Friendship;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FriendRepo extends JpaRepository<Friendship, Long> {
    List<Friendship> findByRequesterIdOrAddresseeId(long a, long b);
    Optional<Friendship> findByRequesterIdAndAddresseeId(long requester, long addressee);
}
