package com.infrapulse.modules.workersupport.security;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;

/**
 * Isolated Spring Security principal for verified workers using the mobile-first
 * InfraPulse Worker Support experience. Distinct from {@code UserPrincipal} so workers
 * never obtain enterprise operator authorities or access internal management endpoints.
 */
public class WorkerSupportPrincipal implements UserDetails {

    private final String workerId;
    private final String workerCode;
    private final String fullName;
    private final Collection<? extends GrantedAuthority> authorities;

    public WorkerSupportPrincipal(String workerId, String workerCode, String fullName) {
        this.workerId = workerId;
        this.workerCode = workerCode;
        this.fullName = fullName;
        this.authorities = List.of(
            new SimpleGrantedAuthority("ROLE_WORKER_SUPPORT"),
            new SimpleGrantedAuthority("WORKER_SUPPORT_SELF_SERVICE")
        );
    }

    public String getWorkerId() {
        return workerId;
    }

    public String getWorkerCode() {
        return workerCode;
    }

    public String getFullName() {
        return fullName;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getPassword() {
        return null;
    }

    @Override
    public String getUsername() {
        return workerCode;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return true;
    }
}
