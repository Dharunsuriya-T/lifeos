package com.lifeos.backend.support;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.containers.PostgreSQLContainer;

import java.io.IOException;

@SpringBootTest
@ActiveProfiles("test")
public abstract class AbstractPostgresIntegrationTest {

    private static final String JDBC_URL;
    private static final String USERNAME;
    private static final String PASSWORD;
    private static final String BACKEND_MODE;

    private static PostgreSQLContainer<?> testcontainersPostgres;
    private static EmbeddedPostgres embeddedPostgres;

    static {
        boolean dockerAvailable;
        try {
            dockerAvailable = DockerClientFactory.instance().isDockerAvailable();
        } catch (Throwable t) {
            dockerAvailable = false;
        }

        if (dockerAvailable) {
            testcontainersPostgres = new PostgreSQLContainer<>("postgres:17-alpine")
                    .withDatabaseName("lifeos_test")
                    .withUsername("lifeos_test")
                    .withPassword("lifeos_test");
            testcontainersPostgres.start();
            JDBC_URL = testcontainersPostgres.getJdbcUrl();
            USERNAME = testcontainersPostgres.getUsername();
            PASSWORD = testcontainersPostgres.getPassword();
            BACKEND_MODE = "testcontainers-postgres";
        } else {
            try {
                embeddedPostgres = EmbeddedPostgres.builder().start();
                JDBC_URL = embeddedPostgres.getJdbcUrl("postgres", "postgres");
                USERNAME = "postgres";
                PASSWORD = "postgres";
                BACKEND_MODE = "embedded-postgres";
                Runtime.getRuntime().addShutdownHook(new Thread(() -> {
                    try {
                        embeddedPostgres.close();
                    } catch (IOException ignored) {
                    }
                }));
            } catch (IOException e) {
                throw new IllegalStateException("Failed to start PostgreSQL test database", e);
            }
        }
    }

    protected static String getPostgresBackendMode() {
        return BACKEND_MODE;
    }

    @DynamicPropertySource
    static void registerPostgresProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> JDBC_URL);
        registry.add("spring.datasource.username", () -> USERNAME);
        registry.add("spring.datasource.password", () -> PASSWORD);
    }
}
