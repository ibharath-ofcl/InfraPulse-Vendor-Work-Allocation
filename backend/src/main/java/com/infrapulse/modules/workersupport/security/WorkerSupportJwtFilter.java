package com.infrapulse.modules.workersupport.security;

import com.infrapulse.modules.workertrust.entity.Worker;
import com.infrapulse.modules.workertrust.enums.SuspensionStatus;
import com.infrapulse.modules.workertrust.enums.WorkerStatus;
import com.infrapulse.modules.workertrust.repository.WorkerAccessSuspensionRepository;
import com.infrapulse.modules.workertrust.repository.WorkerRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Optional;
import java.util.Set;

/**
 * Authenticates scoped Worker Support self-service bearer tokens against live WorkerTrust eligibility.
 */
@Component
public class WorkerSupportJwtFilter extends OncePerRequestFilter {

    public static final Set<WorkerStatus> ELIGIBLE_WORKER_STATUSES = Set.of(
        WorkerStatus.APPROVED,
        WorkerStatus.ASSIGNED,
        WorkerStatus.ACTIVE_ON_SITE
    );

    private final WorkerSupportTokenProvider tokenProvider;
    private final WorkerRepository workerRepository;
    private final WorkerAccessSuspensionRepository suspensionRepository;

    public WorkerSupportJwtFilter(
        WorkerSupportTokenProvider tokenProvider,
        WorkerRepository workerRepository,
        WorkerAccessSuspensionRepository suspensionRepository
    ) {
        this.tokenProvider = tokenProvider;
        this.workerRepository = workerRepository;
        this.suspensionRepository = suspensionRepository;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        if (SecurityContextHolder.getContext().getAuthentication() == null) {
            String token = resolveToken(request);
            Optional<Claims> parsed = tokenProvider.parseAndValidateWorkerToken(token);
            if (parsed.isPresent()) {
                Claims claims = parsed.get();
                String workerId = claims.getSubject();
                workerRepository.findById(workerId)
                    .filter(this::isWorkerEligible)
                    .ifPresent(worker -> {
                        WorkerSupportPrincipal principal = new WorkerSupportPrincipal(
                            worker.getId(),
                            worker.getWorkerCode(),
                            worker.getFullName()
                        );
                        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                            principal,
                            null,
                            principal.getAuthorities()
                        );
                        auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                        SecurityContextHolder.getContext().setAuthentication(auth);
                    });
            }
        }
        filterChain.doFilter(request, response);
    }

    private boolean isWorkerEligible(Worker worker) {
        if (worker.isArchived() || worker.getCurrentStatus() == null) {
            return false;
        }
        if (!ELIGIBLE_WORKER_STATUSES.contains(worker.getCurrentStatus())) {
            return false;
        }
        return !suspensionRepository.existsByWorkerIdAndSuspensionStatus(worker.getId(), SuspensionStatus.ACTIVE);
    }

    private String resolveToken(HttpServletRequest request) {
        String bearer = request.getHeader("Authorization");
        if (StringUtils.hasText(bearer) && bearer.startsWith("Bearer ")) {
            return bearer.substring(7);
        }
        return null;
    }
}
