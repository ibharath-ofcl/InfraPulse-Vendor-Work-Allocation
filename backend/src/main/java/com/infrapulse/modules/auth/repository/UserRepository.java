package com.infrapulse.modules.auth.repository;

import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.model.UserStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, String> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    long countByRoleAndStatus(UserRole role, UserStatus status);
    long countByRole(UserRole role);
    List<User> findByRole(UserRole role);
    List<User> findByRoleIn(List<UserRole> roles);
    List<User> findAllByOrderByCreatedAtDesc();
}
