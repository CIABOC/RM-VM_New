package lk.gov.ciaboc.vms.exception;

/**
 * Correct credentials, but the account's role may not use the module it is signing in to
 * (HTTP 403, code MODULE_NOT_PERMITTED). No session is created.
 */
public class ModuleAccessDeniedException extends RuntimeException {

    public ModuleAccessDeniedException(String message) {
        super(message);
    }
}
