package lk.gov.ciaboc.vms.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import lk.gov.ciaboc.vms.domain.Role;

/** Requests and responses of the administration screens (/api/admin/**). */
public final class AdminDtos {

    private AdminDtos() {
    }

    static final String USERNAME_PATTERN = "^[A-Za-z0-9._-]{3,50}$";
    static final String USERNAME_MESSAGE = "3–50 characters: letters, digits, dots, hyphens and underscores only";
    /** At least 8 characters with at least one letter and one digit. */
    static final String PASSWORD_PATTERN = "^(?=.*[A-Za-z])(?=.*\\d).{8,128}$";
    static final String PASSWORD_MESSAGE = "At least 8 characters, including a letter and a number";

    // ------------------------------------------------------------------ user accounts

    public record UserCreateRequest(
            @NotBlank(message = "Username is required") @Pattern(regexp = USERNAME_PATTERN, message = USERNAME_MESSAGE) String username,
            @NotBlank(message = "Full name is required") @Size(max = 150, message = "At most 150 characters") String fullName,
            @NotNull(message = "Select a role") Role role,
            @NotNull(message = "Password is required") @Pattern(regexp = PASSWORD_PATTERN, message = PASSWORD_MESSAGE) String password,
            Boolean enabled) {
    }

    public record UserUpdateRequest(
            @NotBlank(message = "Username is required") @Pattern(regexp = USERNAME_PATTERN, message = USERNAME_MESSAGE) String username,
            @NotBlank(message = "Full name is required") @Size(max = 150, message = "At most 150 characters") String fullName,
            @NotNull(message = "Select a role") Role role,
            @NotNull(message = "Select the account status") Boolean enabled) {
    }

    public record PasswordResetRequest(
            @NotNull(message = "Password is required") @Pattern(regexp = PASSWORD_PATTERN, message = PASSWORD_MESSAGE) String password) {
    }

    public record UserResponse(Long id, String username, String fullName, Role role, boolean enabled,
                               Instant createdAt, Instant updatedAt) {
    }

    // ------------------------------------------------------------------ visitor records

    /** Deleting a visit record is permanent, so the administrator must say why (kept in the audit log). */
    public record VisitorDeleteRequest(
            @NotBlank(message = "Give the reason for deleting this record")
            @Size(max = 300, message = "At most 300 characters") String reason) {
    }

    // ------------------------------------------------------------------ reference data

    public record DepartmentRequest(
            @NotBlank(message = "Department name is required") @Size(max = 120, message = "At most 120 characters") String departmentName,
            Boolean active) {
    }

    public record DepartmentResponse(Long id, String departmentName, boolean active) {
    }

    public record CategoryRequest(
            @NotBlank(message = "Purpose is required") @Size(max = 120, message = "At most 120 characters") String categoryName,
            boolean requiresDetails,
            Boolean active) {
    }

    public record CategoryResponse(Long id, String categoryName, boolean requiresDetails, boolean active) {
    }

    public record PersonRequest(
            @NotBlank(message = "Name is required") @Size(max = 150, message = "At most 150 characters") String fullName,
            @Size(max = 120, message = "At most 120 characters") String designation,
            @NotNull(message = "Select a department") Long departmentId,
            Boolean active) {
    }

    public record PersonResponse(Long id, String fullName, String designation, Long departmentId,
                                 String departmentName, boolean departmentActive, boolean active) {
    }

    public record CustodyItemRequest(
            @NotBlank(message = "Item name is required") @Size(max = 100, message = "At most 100 characters") String itemName,
            Boolean active) {
    }

    public record CustodyItemResponse(Long id, String itemName, boolean active) {
    }
}
