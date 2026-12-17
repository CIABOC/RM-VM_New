package lk.gov.ciaboc.vms.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lk.gov.ciaboc.vms.domain.Role;
import lk.gov.ciaboc.vms.domain.SystemModule;

public final class AuthDtos {

    private AuthDtos() {
    }

    /**
     * {@code module}: the sign-in page used (VISITOR at /login, VEHICLE at /vehicle-login). An account
     * whose role may not use that module is refused. Optional for older clients (no module check).
     */
    public record LoginRequest(
            @NotBlank(message = "Username is required") @Size(max = 50) String username,
            @NotBlank(message = "Password is required") @Size(max = 128) String password,
            SystemModule module) {
    }

    public record UserResponse(Long id, String username, String fullName, Role role) {
    }

    /** A signed-in user changing their own password. */
    public record PasswordChangeRequest(
            @NotBlank(message = "Enter your current password") @Size(max = 128) String currentPassword,
            @NotNull(message = "Enter a new password")
            @Pattern(regexp = AdminDtos.PASSWORD_PATTERN, message = AdminDtos.PASSWORD_MESSAGE) String newPassword) {
    }
}
