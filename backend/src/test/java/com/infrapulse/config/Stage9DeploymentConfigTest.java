package com.infrapulse.config;

import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.Yaml;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class Stage9DeploymentConfigTest {

    @SuppressWarnings("unchecked")
    private Map<String, Object> loadYamlResource(String resourceName) throws IOException {
        try (InputStream is = getClass().getClassLoader().getResourceAsStream(resourceName)) {
            assertNotNull(is, resourceName + " must exist on classpath");
            return new Yaml().load(is);
        }
    }

    @SuppressWarnings("unchecked")
    private static Object nav(Map<String, Object> root, String... keys) {
        Object cur = root;
        for (String key : keys) {
            assertInstanceOf(Map.class, cur, "Expected map before key " + key);
            cur = ((Map<String, Object>) cur).get(key);
        }
        return cur;
    }

    private Path resolveRepoRoot() {
        Path cwd = Path.of("").toAbsolutePath();
        if (Files.exists(cwd.resolve("frontend/nginx.conf"))) {
            return cwd;
        }
        if (cwd.getParent() != null && Files.exists(cwd.getParent().resolve("frontend/nginx.conf"))) {
            return cwd.getParent();
        }
        fail("Unable to resolve InfraPulse repository root from " + cwd);
        return cwd;
    }

    @Test
    void stagingAndProdProfilesDisableDemoSeedingAndRequireSecureSettings() throws IOException {
        for (String profileYaml : List.of("application-staging.yml", "application-prod.yml")) {
            Map<String, Object> cfg = loadYamlResource(profileYaml);
            assertEquals(Boolean.FALSE, nav(cfg, "app", "seed-demo-data"),
                    profileYaml + " must disable demo seeding");
            assertEquals("validate", nav(cfg, "spring", "jpa", "hibernate", "ddl-auto"),
                    profileYaml + " must enforce hibernate ddl-auto validate");
            assertEquals(Boolean.TRUE, nav(cfg, "spring", "flyway", "enabled"),
                    profileYaml + " must enable Flyway migrations");
            assertEquals(Boolean.TRUE, nav(cfg, "workertrust", "storage", "encrypt-at-rest"),
                    profileYaml + " must enforce WorkerTrust at-rest encryption");
            assertNotNull(nav(cfg, "smartbid", "storage", "local-dir"),
                    profileYaml + " must define smartbid storage directory");
            assertNotNull(nav(cfg, "contract", "storage", "local-dir"),
                    profileYaml + " must define contract storage directory");
            assertTrue(String.valueOf(nav(cfg, "security", "cookie", "secure")).contains("true"),
                    profileYaml + " must default refresh cookie secure flag to true");
        }
    }

    @Test
    void dockerignoreNginxSseAndLeastPrivilegePostgresAssetsAreHardened() throws IOException {
        Path repoRoot = resolveRepoRoot();

        for (String rel : List.of(".dockerignore", "backend/.dockerignore", "frontend/.dockerignore", "ai-service/.dockerignore")) {
            Path p = repoRoot.resolve(rel);
            assertTrue(Files.exists(p), "Missing " + rel);
            String body = Files.readString(p);
            assertTrue(body.contains(".env"), rel + " must exclude .env secrets from container context");
        }

        String nginxConf = Files.readString(repoRoot.resolve("frontend/nginx.conf"));
        assertTrue(nginxConf.contains("location = /api/v1/notifications/stream"),
                "nginx.conf must dedicate unbuffered SSE route for notifications");
        assertTrue(nginxConf.contains("proxy_buffering off;"),
                "nginx.conf must disable proxy buffering on SSE route");
        assertTrue(nginxConf.contains("proxy_read_timeout 3600s;"),
                "nginx.conf must extend read timeout for SSE connections");

        String backendDockerfile = Files.readString(repoRoot.resolve("backend/Dockerfile"));
        assertTrue(backendDockerfile.contains("/app/uploads/smartbid")
                        && backendDockerfile.contains("/app/uploads/workertrust")
                        && backendDockerfile.contains("/app/uploads/contracts")
                        && backendDockerfile.contains("/app/uploads/evidence"),
                "backend/Dockerfile must create non-root upload directories for all 4 upload modules");

        String leastPrivSql = Files.readString(repoRoot.resolve("scripts/postgres/init-least-privilege.sql"));
        assertTrue(leastPrivSql.contains("NOSUPERUSER") && leastPrivSql.contains("infrapulse_app"),
                "init-least-privilege.sql must enforce least-privilege infrapulse_app role");

        for (String devYaml : List.of("application.yml", "application-local.yml", "application-local-h2.yml")) {
            Map<String, Object> cfg = loadYamlResource(devYaml);
            String origins = String.valueOf(nav(cfg, "cors", "allowed-origins"));
            assertTrue(origins.contains("http://localhost:3000") && origins.contains("http://127.0.0.1:3000"),
                    devYaml + " must authorize both localhost:3000 and 127.0.0.1:3000 for CORS");
        }
    }
}
