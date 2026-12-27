package com.infrapulse.persistence;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifies every Flyway migration (V1 through V25) executes cleanly against real PostgreSQL + PostGIS
 * and Hibernate ddl-auto=validate passes against the migrated schema.
 */
@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class FlywayPostgresMigrationIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(
        DockerImageName.parse("postgis/postgis:16-3.4-alpine")
            .asCompatibleSubstituteFor("postgres")
    )
        .withDatabaseName("infrapulse_verify")
        .withUsername("infrapulse_test")
        .withPassword("infrapulse_test_pwd");

    @DynamicPropertySource
    static void registerPostgresProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
        registry.add("spring.flyway.enabled", () -> "true");
        registry.add("app.seed-demo-data", () -> "false");
    }

    @Autowired
    private Flyway flyway;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void allFlywayMigrationsThroughV25ApplyCleanlyOnPostgisPostgres() {
        var applied = flyway.info().applied();
        assertThat(applied.length).isGreaterThanOrEqualTo(25);

        String currentVersion = flyway.info().current() != null
            ? flyway.info().current().getVersion().getVersion()
            : null;
        assertThat(currentVersion).isEqualTo("25");

        Integer postgisCount = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM pg_extension WHERE extname = 'postgis'",
            Integer.class
        );
        assertThat(postgisCount).isEqualTo(1);

        for (String table : java.util.List.of(
            "citizen_reports",
            "stored_file_objects",
            "ai_async_jobs",
            "platform_notifications",
            "essential_facilities",
            "facility_issue_reports",
            "worker_saved_facilities",
            "government_schemes",
            "government_scheme_versions",
            "government_scheme_translations",
            "worker_support_profiles",
            "worker_scheme_recommendations",
            "worker_scheme_interactions",
            "worker_welfare_assistant_logs",
            "worksite_welfare_checklists",
            "worker_welfare_notifications"
        )) {
            Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.tables WHERE table_name = ?",
                Integer.class,
                table
            );
            assertThat(count).as("Expected migrated PostgreSQL table %s", table).isEqualTo(1);
        }
    }
}
