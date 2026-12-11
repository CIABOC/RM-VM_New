package lk.gov.ciaboc.vms.domain;

/** Aggregate custody status of a visitor, derived from all of their custody records. */
public enum VisitorCustodyStatus {
    NOT_REQUIRED,
    PENDING_RELEASE,
    RELEASED;

    public static VisitorCustodyStatus of(long totalItems, long pendingItems) {
        if (totalItems == 0) {
            return NOT_REQUIRED;
        }
        return pendingItems > 0 ? PENDING_RELEASE : RELEASED;
    }
}
