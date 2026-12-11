package lk.gov.ciaboc.vms.exception;

import java.util.Map;

/** Server-side validation failure of specific request fields (HTTP 400). */
public class FieldValidationException extends RuntimeException {

    private final Map<String, String> fieldErrors;

    public FieldValidationException(Map<String, String> fieldErrors) {
        super("Please correct the highlighted fields.");
        this.fieldErrors = Map.copyOf(fieldErrors);
    }

    public FieldValidationException(String field, String message) {
        this(Map.of(field, message));
    }

    public Map<String, String> getFieldErrors() {
        return fieldErrors;
    }
}
