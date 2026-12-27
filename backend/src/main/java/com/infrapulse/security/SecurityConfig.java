package com.infrapulse.security;

import com.infrapulse.modules.publicvision.filter.PublicRateLimitFilter;
import com.infrapulse.modules.workersupport.security.WorkerSupportJwtFilter;
import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final WorkerSupportJwtFilter workerSupportJwtFilter;
    private final PublicRateLimitFilter publicRateLimitFilter;
    private final AuthRateLimitFilter authRateLimitFilter;
    private final CorrelationIdFilter correlationIdFilter;
    private final RestAuthenticationEntryPoint authenticationEntryPoint;
    private final RestAccessDeniedHandler accessDeniedHandler;

    public SecurityConfig(
        JwtAuthenticationFilter jwtAuthenticationFilter,
        WorkerSupportJwtFilter workerSupportJwtFilter,
        PublicRateLimitFilter publicRateLimitFilter,
        AuthRateLimitFilter authRateLimitFilter,
        CorrelationIdFilter correlationIdFilter,
        RestAuthenticationEntryPoint authenticationEntryPoint,
        RestAccessDeniedHandler accessDeniedHandler
    ) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.workerSupportJwtFilter = workerSupportJwtFilter;
        this.publicRateLimitFilter = publicRateLimitFilter;
        this.authRateLimitFilter = authRateLimitFilter;
        this.correlationIdFilter = correlationIdFilter;
        this.authenticationEntryPoint = authenticationEntryPoint;
        this.accessDeniedHandler = accessDeniedHandler;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authConfig) throws Exception {
        return authConfig.getAuthenticationManager();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .cors(cors -> {})
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint(authenticationEntryPoint)
                .accessDeniedHandler(accessDeniedHandler)
            )
            .authorizeHttpRequests(auth -> auth
                // Allow container async/error dispatches (e.g., completed/timed-out SSE streams) without re-triggering AccessDeniedException
                .dispatcherTypeMatchers(DispatcherType.ASYNC, DispatcherType.ERROR).permitAll()
                // Public health & minimal actuator probes; privileged actuator views require PLATFORM_ADMIN
                .requestMatchers("/api/health", "/api/health/**").permitAll()
                .requestMatchers("/actuator/health", "/actuator/health/**", "/actuator/info").permitAll()
                .requestMatchers("/actuator", "/actuator/**").hasRole("PLATFORM_ADMIN")
                .requestMatchers("/error").permitAll()

                // Public authentication endpoints
                .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/register").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/refresh").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/logout").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/worker-support/auth/session").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/worker-support/auth/qr-session").permitAll()

                // Worker Support operator/admin routes enforced at HTTP filter layer before body validation
                .requestMatchers(HttpMethod.POST, "/api/v1/worker-support/schemes").hasRole("PLATFORM_ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/v1/worker-support/schemes/*").hasRole("PLATFORM_ADMIN")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/worker-support/schemes/*/status").hasRole("PLATFORM_ADMIN")
                .requestMatchers(HttpMethod.POST, "/api/v1/worker-support/facilities").hasAnyRole("PLATFORM_ADMIN", "PROJECT_MANAGER", "VENDOR", "FIELD_ENGINEER")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/worker-support/facilities/*/verify").hasAnyRole("PLATFORM_ADMIN", "PROJECT_MANAGER", "FIELD_ENGINEER")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/worker-support/issues/*/resolve").hasAnyRole("PLATFORM_ADMIN", "PROJECT_MANAGER", "FIELD_ENGINEER")
                .requestMatchers(HttpMethod.GET, "/api/v1/worker-support/issues").hasAnyRole("PLATFORM_ADMIN", "PROJECT_MANAGER", "VENDOR", "FIELD_ENGINEER", "FINANCE_OFFICER")
                .requestMatchers(HttpMethod.GET, "/api/v1/worker-support/workers/eligible").hasAnyRole("PLATFORM_ADMIN", "PROJECT_MANAGER", "VENDOR", "FIELD_ENGINEER", "FINANCE_OFFICER")
                .requestMatchers(HttpMethod.POST, "/api/v1/worker-support/checklists").hasAnyRole("PLATFORM_ADMIN", "PROJECT_MANAGER", "VENDOR", "FIELD_ENGINEER")
                .requestMatchers(HttpMethod.GET, "/api/v1/worker-support/checklists").hasAnyRole("PLATFORM_ADMIN", "PROJECT_MANAGER", "VENDOR", "FIELD_ENGINEER", "FINANCE_OFFICER")

                // InfraPulse Public Vision & Citizen Connect public API endpoints (strictly rate-limited)
                .requestMatchers(HttpMethod.GET, "/api/public/v1/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/public/v1/citizen-reports").permitAll()

                // Admin-only user management endpoints
                .requestMatchers("/api/users/**").hasAuthority("MANAGE_USERS")

                // Authenticated user endpoints
                .requestMatchers("/api/auth/me").authenticated()

                // All other API and non-public routes require authentication
                .requestMatchers("/api/**").authenticated()
                .anyRequest().authenticated()
            )
            .addFilterBefore(correlationIdFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(publicRateLimitFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(authRateLimitFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
            .addFilterBefore(workerSupportJwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
