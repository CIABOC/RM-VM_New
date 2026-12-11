package lk.gov.ciaboc.vms.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lk.gov.ciaboc.vms.domain.Role;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record LoginRequest(
            @NotBlank(message = "Username is required") @Size(max = 50) String username,
            @NotBlank(message = "Password is required") @Size(max = 128) String password) {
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
