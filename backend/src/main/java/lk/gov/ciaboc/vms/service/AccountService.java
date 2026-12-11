package lk.gov.ciaboc.vms.service;

import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.exception.NotFoundException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.security.LoginAttemptService;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Self-service account actions for any signed-in user.
 * <p>
 * Changing the password requires the current password. Wrong attempts count towards the same
 * lock as failed sign-ins, so an unattended open session cannot be used to guess the password.
 */
@Service
public class AccountService {

    private final AppUserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptService loginAttempts;
    private final AuditService audit;
    private final TimeService time;

    public AccountService(AppUserRepository users, PasswordEncoder passwordEncoder, LoginAttemptService loginAttempts,
                          AuditService audit, TimeService time) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.loginAttempts = loginAttempts;
        this.audit = audit;
        this.time = time;
    }

    @Transactional
    public void changeOwnPassword(Long userId, String currentPassword, String newPassword) {
        AppUser user = users.findById(userId).orElseThrow(() -> new NotFoundException("User account not found."));
        String username = user.getUsername();
        if (loginAttempts.isLocked(username)) {
            throw new LockedException("Too many wrong passwords. Try again in 15 minutes.");
        }
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            loginAttempts.recordFailure(username);
            audit.recordIndependently(username, AuditService.PASSWORD_CHANGE_FAILED, "USER", String.valueOf(userId),
                    "wrong current password");
            throw new FieldValidationException("currentPassword", "The current password is not correct");
        }
        if (passwordEncoder.matches(newPassword, user.getPasswordHash())) {
            throw new FieldValidationException("newPassword", "Choose a password different from the current one");
        }
        loginAttempts.recordSuccess(username);
        user.changePasswordHash(passwordEncoder.encode(newPassword));
        user.touch(time.now());
        audit.record(AuditService.PASSWORD_CHANGED, "USER", String.valueOf(userId), "username=" + username);
    }
}
