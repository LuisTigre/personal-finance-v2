package com.tigtech.persfinance.support;

import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.util.List;

/**
 * Empties every table of the in-memory H2 test database.
 * All test classes share that database, so a class whose setup deletes only
 * some tables fails on foreign keys when another class left rows behind.
 */
public final class TestDatabase {

    private TestDatabase() {
    }

    public static void wipe(DataSource dataSource) {
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        // Guard: this empties every table, so it only ever runs on the in-memory test database,
        // even if spring.datasource.* points somewhere else (for example a real PostgreSQL).
        String url = jdbc.execute((java.sql.Connection c) -> c.getMetaData().getURL());
        if (url == null || !url.startsWith("jdbc:h2:mem:")) {
            throw new IllegalStateException("TestDatabase.wipe only runs on the in-memory H2 test database, not " + url);
        }
        List<String> tables = jdbc.queryForList(
                "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = 'PUBLIC' AND TABLE_TYPE = 'BASE TABLE'",
                String.class);
        jdbc.execute("SET REFERENTIAL_INTEGRITY FALSE");
        try {
            for (String table : tables) {
                jdbc.execute("TRUNCATE TABLE \"" + table + "\"");
            }
        } finally {
            jdbc.execute("SET REFERENTIAL_INTEGRITY TRUE");
        }
    }
}
