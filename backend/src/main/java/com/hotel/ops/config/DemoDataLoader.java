package com.hotel.ops.config;

import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;

/** Loads sample-data.sql once, and only when the whole database is empty. */
@Component
public class DemoDataLoader implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoDataLoader.class);
    private static final String COUNT_ALL =
            "SELECT (SELECT COUNT(*) FROM room_type) + (SELECT COUNT(*) FROM room) + (SELECT COUNT(*) FROM guest)"
          + " + (SELECT COUNT(*) FROM reservation) + (SELECT COUNT(*) FROM housekeeping_task)";

    private final DataSource dataSource;
    private final JdbcTemplate jdbc;
    private final boolean enabled;

    public DemoDataLoader(DataSource dataSource, JdbcTemplate jdbc,
                          @Value("${app.seed-demo-data:true}") boolean enabled) {
        this.dataSource = dataSource;
        this.jdbc = jdbc;
        this.enabled = enabled;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) {
            return;
        }
        Long rows = jdbc.queryForObject(COUNT_ALL, Long.class);
        if (rows != null && rows == 0L) {
            new ResourceDatabasePopulator(new ClassPathResource("sample-data.sql")).execute(dataSource);
            log.info("Empty database detected - sample data loaded");
        }
    }
}
