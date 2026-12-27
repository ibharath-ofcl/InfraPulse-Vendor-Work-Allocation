package com.infrapulse.persistence;

import com.infrapulse.bootstrap.IntelligenceSuiteDemoSeedRunner;
import com.infrapulse.bootstrap.ProjectVendorDemoSeedRunner;
import com.infrapulse.bootstrap.PublicVisionDemoSeedRunner;
import com.infrapulse.bootstrap.WorkerSupportDemoSeedRunner;
import com.infrapulse.bootstrap.WorkerTrustDemoSeedRunner;
import com.infrapulse.modules.auth.model.User;
import com.infrapulse.modules.auth.model.UserRole;
import com.infrapulse.modules.auth.repository.UserRepository;
import com.infrapulse.modules.smartbid.service.SmartBidDemoSeedRunner;
import com.infrapulse.security.AdminBootstrapRunner;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.nio.charset.StandardCharsets;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class FlywaySqlMigrationIntegrityTest {

    @Test
    void allFlywaySqlFilesFromV1ToV25ExistSequentiallyWithValidSchema() throws Exception {
        Resource[] resources = new PathMatchingResourcePatternResolver()
            .getResources("classpath:db/migration/V*.sql");

        Map<Integer, Resource> byVersion = new TreeMap<>();
        for (Resource res : resources) {
            String name = Objects.requireNonNull(res.getFilename());
            int underscore = name.indexOf("__");
            assertThat(underscore).isGreaterThan(1);
            int version = Integer.parseInt(name.substring(1, underscore));
            assertThat(byVersion).doesNotContainKey(version);
            byVersion.put(version, res);
        }

        assertThat(byVersion.keySet()).containsAll(
            java.util.stream.IntStream.rangeClosed(1, 25).boxed().toList()
        );

        String v22 = byVersion.get(22).getContentAsString(StandardCharsets.UTF_8);
        assertThat(v22).contains("CREATE TABLE IF NOT EXISTS citizen_reports");
        assertThat(v22).contains("CREATE TABLE IF NOT EXISTS stored_file_objects");
        assertThat(v22).contains("CREATE SEQUENCE IF NOT EXISTS citizen_report_seq");
        assertThat(v22).contains("CREATE SEQUENCE IF NOT EXISTS file_object_seq");

        String v24 = byVersion.get(24).getContentAsString(StandardCharsets.UTF_8);
        assertThat(v24).contains("CREATE TABLE IF NOT EXISTS platform_notifications");
        assertThat(v24).contains("idx_platform_notif_recipient_created");

        String v25 = byVersion.get(25).getContentAsString(StandardCharsets.UTF_8);
        assertThat(v25).contains("CREATE SEQUENCE IF NOT EXISTS facility_seq");
        assertThat(v25).contains("CREATE SEQUENCE IF NOT EXISTS facility_issue_seq");
        assertThat(v25).contains("CREATE SEQUENCE IF NOT EXISTS scheme_seq");
        assertThat(v25).contains("CREATE SEQUENCE IF NOT EXISTS checklist_seq");
        assertThat(v25).contains("CREATE SEQUENCE IF NOT EXISTS welfare_notif_seq");
        assertThat(v25).contains("CREATE TABLE IF NOT EXISTS essential_facilities");
        assertThat(v25).contains("CREATE TABLE IF NOT EXISTS government_schemes");
        assertThat(v25).contains("CREATE TABLE IF NOT EXISTS worker_support_profiles");
        assertThat(v25).contains("CREATE TABLE IF NOT EXISTS worksite_welfare_checklists");
        assertThat(v25).contains("CREATE TABLE IF NOT EXISTS worker_welfare_notifications");
    }

    @Test
    void allDemoSeedRunnersExcludeProdAndStagingProfiles() {
        List<Class<?>> runners = List.of(
            ProjectVendorDemoSeedRunner.class,
            WorkerTrustDemoSeedRunner.class,
            IntelligenceSuiteDemoSeedRunner.class,
            PublicVisionDemoSeedRunner.class,
            SmartBidDemoSeedRunner.class,
            WorkerSupportDemoSeedRunner.class
        );
        for (Class<?> clazz : runners) {
            Profile profile = clazz.getAnnotation(Profile.class);
            assertThat(profile).isNotNull();
            String joined = String.join(",", profile.value());
            assertThat(joined).contains("!prod");
            assertThat(joined).contains("!staging");
            assertThat(joined).contains("!test");
        }
    }

    @Test
    void adminBootstrapRunnerSkipsDemoAccountsInProdAndRefusesDefaultPasswordInProd() throws Exception {
        UserRepository mockRepo = Mockito.mock(UserRepository.class);
        when(mockRepo.countByRole(UserRole.PLATFORM_ADMIN)).thenReturn(0L);

        MockEnvironment prodEnv = new MockEnvironment().withProperty("app.seed-demo-data", "true");
        prodEnv.setActiveProfiles("prod");

        AdminBootstrapRunner runner = new AdminBootstrapRunner(mockRepo, new BCryptPasswordEncoder(), prodEnv);
        setField(runner, "bootstrapEnabled", true);
        setField(runner, "seedDemoData", true);
        setField(runner, "adminPassword", "Admin@InfraPulse2025!");
        setField(runner, "adminEmail", "admin@infrapulse.gov.in");
        setField(runner, "adminName", "Platform Administrator");

        runner.run(new DefaultApplicationArguments());

        // Never seeds default password or Password123! demo accounts in prod
        verify(mockRepo, never()).save(any(User.class));
    }

    private void setField(Object target, String name, Object value) throws Exception {
        var f = target.getClass().getDeclaredField(name);
        f.setAccessible(true);
        f.set(target, value);
    }
}
