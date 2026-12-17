package lk.gov.ciaboc.vms.exception;

/**
 * A request that is well-formed but violates a business rule (HTTP 409). The {@code code} is a
 * stable machine-readable identifier the frontend can react to; {@code details} is optional
 * structured context (for example the custody items that block a checkout).
 */
public class BusinessRuleException extends RuntimeException {

    public static final String ACTIVE_VISIT_EXISTS = "ACTIVE_VISIT_EXISTS";
    public static final String ALREADY_CHECKED_OUT = "ALREADY_CHECKED_OUT";
    public static final String CUSTODY_PENDING_RELEASE = "CUSTODY_PENDING_RELEASE";
    public static final String CUSTODY_ALREADY_RELEASED = "CUSTODY_ALREADY_RELEASED";
    public static final String VISITOR_NOT_INSIDE = "VISITOR_NOT_INSIDE";
    public static final String LAST_ADMINISTRATOR = "LAST_ADMINISTRATOR";
    public static final String OWN_ACCOUNT = "OWN_ACCOUNT";
    public static final String IN_USE = "IN_USE";
    // Vehicle gate log
    /** Check-in of a vehicle that is already inside (it must be checked out first). */
    public static final String VEHICLE_ALREADY_INSIDE = "VEHICLE_ALREADY_INSIDE";
    /** Check-out of a vehicle that has already left. */
    public static final String VEHICLE_ALREADY_CHECKED_OUT = "VEHICLE_ALREADY_CHECKED_OUT";

    private final String code;
    private final transient Object details;

    public BusinessRuleException(String code, String message) {
        this(code, message, null);
    }

    public BusinessRuleException(String code, String message, Object details) {
        super(message);
        this.code = code;
        this.details = details;
    }

    public String getCode() {
        return code;
    }

    public Object getDetails() {
        return details;
    }
}
