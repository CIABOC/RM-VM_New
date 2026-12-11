package lk.gov.ciaboc.vms.service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import lk.gov.ciaboc.vms.config.AppProperties;
import org.springframework.stereotype.Service;

/**
 * Single source of time for the application. All business timestamps are generated here on the
 * server; the client never supplies them. "Today" is evaluated in the institution's time zone.
 */
@Service
public class TimeService {

    private final Clock clock;
    private final ZoneId zone;

    public TimeService(Clock clock, AppProperties properties) {
        this.clock = clock;
        this.zone = ZoneId.of(properties.timeZone());
    }

    public Instant now() {
        return clock.instant();
    }

    public ZoneId zone() {
        return zone;
    }

    public LocalDate today() {
        return LocalDate.now(clock.withZone(zone));
    }

    public Instant startOf(LocalDate date) {
        return date.atStartOfDay(zone).toInstant();
    }

    /** Human-readable local time for messages shown to receptionists, e.g. "04 Dec 2026, 10:15 AM". */
    public String format(Instant instant) {
        return instant == null ? "" : DISPLAY.format(instant.atZone(zone));
    }

    private static final DateTimeFormatter DISPLAY = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH);
}
