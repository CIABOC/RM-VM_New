package lk.gov.ciaboc.vms.service;

import jakarta.servlet.http.HttpServletRequest;
import lk.gov.ciaboc.vms.domain.AuditLog;
import lk.gov.ciaboc.vms.repository.AuditLogRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Writes the audit trail to the database and to the dedicated AUDIT log category.
 * <ul>
 *   <li>{@link #record} joins the caller's transaction, so the audit entry commits or rolls back
 *       together with the business change it describes.</li>
 *   <li>{@link #recordIndependently} commits on its own, for events whose surrounding transaction
 *       fails on purpose (rejected sign-in, blocked checkout).</li>
 * </ul>
 */
@Service
public class AuditService {

    public static final String LOGIN_SUCCESS = "LOGIN_SUCCESS";
    public static final String LOGIN_FAILURE = "LOGIN_FAILURE";
    public static final String LOGIN_LOCKED = "LOGIN_LOCKED";
    public static final String LOGOUT = "LOGOUT";
    public static final String VISITOR_REGISTERED = "VISITOR_REGISTERED";
    public static final String VISITOR_VIEWED = "VISITOR_VIEWED";
    public static final String VISITOR_UPDATED = "VISITOR_UPDATED";
    public static final String VISITOR_LOOKUP = "VISITOR_LOOKUP";
    public static final String ID_CARD_VIEWED = "ID_CARD_VIEWED";
    public static final String VISITOR_CHECKED_OUT = "VISITOR_CHECKED_OUT";
    public static final String CHECKOUT_BLOCKED = "CHECKOUT_BLOCKED";
    public static final String CUSTODY_COLLECTED = "CUSTODY_COLLECTED";
    public static final String CUSTODY_RELEASED = "CUSTODY_RELEASED";
    public static final String USER_CREATED = "USER_CREATED";
    public static final String USER_UPDATED = "USER_UPDATED";
    public static final String USER_PASSWORD_RESET = "USER_PASSWORD_RESET";
    public static final String PASSWORD_CHANGED = "PASSWORD_CHANGED";
    public static final String VISITOR_DELETED = "VISITOR_DELETED";
    public static final String PASSWORD_CHANGE_FAILED = "PASSWORD_CHANGE_FAILED";
    public static final String REFERENCE_DATA_CREATED = "REFERENCE_DATA_CREATED";
    public static final String REFERENCE_DATA_UPDATED = "REFERENCE_DATA_UPDATED";
    public static final String REFERENCE_DATA_DELETED = "REFERENCE_DATA_DELETED";
    /** Correct password, but the account's role may not use the module it signed in to. */
    public static final String LOGIN_DENIED_MODULE = "LOGIN_DENIED_MODULE";
    // Vehicle gate log (company vehicle list changes use REFERENCE_DATA_* with entity COMPANY_VEHICLE)
    public static final String VEHICLE_CHECKED_IN = "VEHICLE_CHECKED_IN";
    public static final String VEHICLE_CHECKED_OUT = "VEHICLE_CHECKED_OUT";
    /** A refused gate check-in (already inside) or check-out (already left). */
    public static final String VEHICLE_GATE_BLOCKED = "VEHICLE_GATE_BLOCKED";

    private static final Logger auditLog = LoggerFactory.getLogger("AUDIT");

    private final AuditLogRepository repository;
    private final TimeService time;

    public AuditService(AuditLogRepository repository, TimeService time) {
        this.repository = repository;
        this.time = time;
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public void record(String action, String entityType, String entityId, String details) {
        write(currentUsername(), action, entityType, entityId, details);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordIndependently(String username, String action, String entityType, String entityId, String details) {
        write(username != null ? username : currentUsername(), action, entityType, entityId, details);
    }

    private void write(String username, String action, String entityType, String entityId, String details) {
        String ip = currentIp();
        String safeDetails = details != null && details.length() > 1000 ? details.substring(0, 1000) : details;
        String safeUser = username != null && username.length() > 50 ? username.substring(0, 50) : username;
        repository.save(new AuditLog(time.now(), safeUser, action, entityType, entityId, safeDetails, ip));
        auditLog.info("action={} user={} entity={}:{} ip={} details={}", action, safeUser, entityType, entityId, ip, safeDetails);
    }

    private static String currentUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.isAuthenticated() ? auth.getName() : null;
    }

    private static String currentIp() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            HttpServletRequest request = attributes.getRequest();
            return request.getRemoteAddr();
        }
        return null;
    }
}
