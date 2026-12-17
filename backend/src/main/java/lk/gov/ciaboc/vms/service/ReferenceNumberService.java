package lk.gov.ciaboc.vms.service;

import java.time.format.DateTimeFormatter;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Generates unique, human-friendly references such as VIS-20261204-0007, CUS-20261204-0003 and VEH-20261216-0001.
 * The daily counter is incremented with a single atomic UPSERT, so concurrent registrations can
 * never receive the same number; uniqueness is additionally enforced by a database constraint.
 */
@Service
public class ReferenceNumberService {

    public static final String VISITOR_PREFIX = "VIS";
    public static final String CUSTODY_PREFIX = "CUS";
    /** Vehicle gate entries, e.g. VEH-20261216-0001. */
    public static final String VEHICLE_ENTRY_PREFIX = "VEH";

    private static final String NEXT_VALUE_SQL = """
            INSERT INTO reference_counter (counter_name, counter_date, last_value)
            VALUES (?, ?, 1)
            ON CONFLICT (counter_name, counter_date)
            DO UPDATE SET last_value = reference_counter.last_value + 1
            RETURNING last_value
            """;

    private final JdbcTemplate jdbc;
    private final TimeService time;

    public ReferenceNumberService(JdbcTemplate jdbc, TimeService time) {
        this.jdbc = jdbc;
        this.time = time;
    }

    /** Must run inside the transaction that stores the referenced record. */
    @Transactional(propagation = Propagation.MANDATORY)
    public String next(String prefix) {
        var today = time.today();
        Integer value = jdbc.queryForObject(NEXT_VALUE_SQL, Integer.class, prefix, java.sql.Date.valueOf(today));
        return "%s-%s-%04d".formatted(prefix, today.format(DateTimeFormatter.BASIC_ISO_DATE), value);
    }
}
