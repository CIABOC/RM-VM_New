package lk.gov.ciaboc.vms.exception;

import jakarta.validation.ConstraintViolationException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import lk.gov.ciaboc.vms.dto.ApiError;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** Maps every failure to a consistent {@link ApiError} body with an appropriate HTTP status. */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiError> invalidBody(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(error -> fieldErrors.putIfAbsent(error.getField(), error.getDefaultMessage()));
        return validation(fieldErrors);
    }

    @ExceptionHandler(FieldValidationException.class)
    ResponseEntity<ApiError> invalidFields(FieldValidationException ex) {
        return validation(ex.getFieldErrors());
    }

    @ExceptionHandler(ConstraintViolationException.class)
    ResponseEntity<ApiError> constraintViolation(ConstraintViolationException ex) {
        return error(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "The request contains invalid values.", null);
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class})
    ResponseEntity<ApiError> malformed(Exception ex) {
        return error(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "The request could not be read. Check the values entered.", null);
    }

    @ExceptionHandler(NotFoundException.class)
    ResponseEntity<ApiError> notFound(NotFoundException ex) {
        return error(HttpStatus.NOT_FOUND, "NOT_FOUND", ex.getMessage(), null);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    ResponseEntity<ApiError> noResource(NoResourceFoundException ex) {
        return error(HttpStatus.NOT_FOUND, "NOT_FOUND", "Resource not found.", null);
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    ResponseEntity<ApiError> methodNotAllowed(HttpRequestMethodNotSupportedException ex) {
        return error(HttpStatus.METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED", "Method not allowed.", null);
    }

    @ExceptionHandler(BusinessRuleException.class)
    ResponseEntity<ApiError> businessRule(BusinessRuleException ex) {
        log.info("Business rule rejected request: code={} message={}", ex.getCode(), ex.getMessage());
        return error(HttpStatus.CONFLICT, ex.getCode(), ex.getMessage(), ex.getDetails());
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    ResponseEntity<ApiError> concurrentUpdate(ObjectOptimisticLockingFailureException ex) {
        return error(HttpStatus.CONFLICT, "CONCURRENT_UPDATE",
                "This record was changed by another user at the same time. Refresh and try again.", null);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<ApiError> integrity(DataIntegrityViolationException ex) {
        String detail = String.valueOf(ex.getMostSpecificCause().getMessage());
        if (detail.contains("ux_visitor_one_active_visit")) {
            return error(HttpStatus.CONFLICT, BusinessRuleException.ACTIVE_VISIT_EXISTS,
                    "This person is already inside the premises. Check them out before checking them in again.", null);
        }
        if (detail.contains("ux_gate_entry_one_inside")) {
            return error(HttpStatus.CONFLICT, BusinessRuleException.VEHICLE_ALREADY_INSIDE,
                    "This vehicle has just been checked in at the gate. Check it out before checking it in again.", null);
        }
        if (detail.contains("ux_company_vehicle_registration")) {
            return validation(Map.of("registrationNumber", "This company vehicle is already in the list"));
        }
        // Unique names, when two administrators save the same value at the same moment.
        Map<String, String[]> uniqueNames = Map.of(
                "ux_app_user_username", new String[] {"username", "This username is already taken"},
                "ux_departments_name", new String[] {"departmentName", "This department already exists"},
                "ux_purposes_of_visit_name", new String[] {"categoryName", "This purpose already exists"},
                "ux_custody_items_name", new String[] {"itemName", "This item already exists"});
        for (Map.Entry<String, String[]> entry : uniqueNames.entrySet()) {
            if (detail.contains(entry.getKey())) {
                return validation(Map.of(entry.getValue()[0], entry.getValue()[1]));
            }
        }
        log.warn("Data integrity violation: {}", detail);
        return error(HttpStatus.CONFLICT, "DATA_CONFLICT",
                "The record conflicts with existing data. Refresh and try again.", null);
    }

    @ExceptionHandler(ModuleAccessDeniedException.class)
    ResponseEntity<ApiError> moduleDenied(ModuleAccessDeniedException ex) {
        return error(HttpStatus.FORBIDDEN, "MODULE_NOT_PERMITTED", ex.getMessage(), null);
    }

    @ExceptionHandler(LockedException.class)
    ResponseEntity<ApiError> locked(LockedException ex) {
        return error(HttpStatus.TOO_MANY_REQUESTS, "LOGIN_LOCKED", ex.getMessage(), null);
    }

    @ExceptionHandler({BadCredentialsException.class, AuthenticationException.class})
    ResponseEntity<ApiError> badCredentials(AuthenticationException ex) {
        return error(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid username or password.", null);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiError> unexpected(Exception ex) {
        log.error("Unexpected error", ex);
        return error(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR",
                "An unexpected error occurred. Please try again or contact the system administrator.", null);
    }

    private static ResponseEntity<ApiError> validation(Map<String, String> fieldErrors) {
        return ResponseEntity.badRequest().body(new ApiError(Instant.now(), 400, "VALIDATION_FAILED",
                "Please correct the highlighted fields.", fieldErrors, null));
    }

    private static ResponseEntity<ApiError> error(HttpStatus status, String code, String message, Object details) {
        return ResponseEntity.status(status).body(new ApiError(Instant.now(), status.value(), code, message, null, details));
    }
}
