package lk.gov.ciaboc.vms.security;

import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import lk.gov.ciaboc.vms.service.TimeService;
import org.springframework.stereotype.Service;

/**
 * Brute-force protection: after {@value #MAX_FAILURES} consecutive failed sign-ins for a username,
 * further attempts are refused for {@link #LOCK_DURATION}. Kept in memory (single instance).
 */
@Service
public class LoginAttemptService {

    static final int MAX_FAILURES = 5;
    static final Duration LOCK_DURATION = Duration.ofMinutes(15);

    private final TimeService time;
    private final Map<String, Attempts> attempts = new ConcurrentHashMap<>();

    public LoginAttemptService(TimeService time) {
        this.time = time;
    }

    public boolean isLocked(String username) {
        Attempts a = attempts.get(key(username));
        return a != null && a.lockedUntil != null && a.lockedUntil.isAfter(time.now());
    }

    public void recordFailure(String username) {
        attempts.compute(key(username), (k, current) -> {
            Instant now = time.now();
            int failures = (current == null || current.expired(now)) ? 1 : current.failures + 1;
            Instant lockedUntil = failures >= MAX_FAILURES ? now.plus(LOCK_DURATION) : null;
            return new Attempts(failures, lockedUntil);
        });
    }

    public void recordSuccess(String username) {
        attempts.remove(key(username));
    }

    /** Lifts a lock, e.g. after an administrator has reset the account's password. */
    public void clear(String username) {
        attempts.remove(key(username));
    }

    private static String key(String username) {
        return username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
    }

    private record Attempts(int failures, Instant lockedUntil) {
        boolean expired(Instant now) {
            return lockedUntil != null && !lockedUntil.isAfter(now);
        }
    }
}
