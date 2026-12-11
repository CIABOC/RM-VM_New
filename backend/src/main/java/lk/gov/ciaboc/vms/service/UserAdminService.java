package lk.gov.ciaboc.vms.service;

import java.util.List;
import java.util.Objects;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.Role;
import lk.gov.ciaboc.vms.dto.AdminDtos.UserCreateRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.UserResponse;
import lk.gov.ciaboc.vms.dto.AdminDtos.UserUpdateRequest;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.exception.NotFoundException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.security.LoginAttemptService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Account management for administrators. Accounts are never deleted (visits and custody records
 * reference them); an account that should no longer sign in is disabled instead.
 * <p>
 * Safety rules: an administrator cannot disable their own account or remove their own
 * administrator role, and the last enabled administrator can be neither disabled nor demoted.
 */
@Service
@Transactional
public class UserAdminService {

    private static final String ENTITY = "USER";

    private final AppUserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptService loginAttempts;
    private final AuditService audit;
    private final TimeService time;

    public UserAdminService(AppUserRepository users, PasswordEncoder passwordEncoder,
                            LoginAttemptService loginAttempts, AuditService audit, TimeService time) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.loginAttempts = loginAttempts;
        this.audit = audit;
        this.time = time;
    }

    @Transactional(readOnly = true)
    public List<UserResponse> list() {
        return users.findAllByOrderByFullNameAsc().stream().map(UserAdminService::toResponse).toList();
    }

    public UserResponse create(UserCreateRequest request) {
        String username = request.username().trim();
        if (users.existsByUsernameIgnoreCase(username)) {
            throw new FieldValidationException("username", "This username is already taken");
        }
        String fullName = normalize(request.fullName());
        AppUser user = new AppUser(username, passwordEncoder.encode(request.password()), fullName, request.role(), time.now());
        if (Boolean.FALSE.equals(request.enabled())) {
            user.update(username, fullName, request.role(), false, time.now());
        }
        users.save(user);
        audit.record(AuditService.USER_CREATED, ENTITY, String.valueOf(user.getId()),
                "username=%s role=%s enabled=%s".formatted(user.getUsername(), user.getRole(), user.isEnabled()));
        return toResponse(user);
    }

    public UserResponse update(Long id, UserUpdateRequest request, Long actingUserId) {
        AppUser user = find(id);
        String username = request.username().trim();
        if (users.existsByUsernameIgnoreCaseAndIdNot(username, id)) {
            throw new FieldValidationException("username", "This username is already taken");
        }
        boolean enabled = request.enabled();
        Role role = request.role();

        if (Objects.equals(id, actingUserId)) {
            if (!enabled) {
                throw new BusinessRuleException(BusinessRuleException.OWN_ACCOUNT, "You cannot disable your own account.");
            }
            if (role != Role.ADMIN) {
                throw new BusinessRuleException(BusinessRuleException.OWN_ACCOUNT,
                        "You cannot remove the administrator role from your own account.");
            }
        }
        boolean losesAdministrator = user.getRole() == Role.ADMIN && user.isEnabled() && (role != Role.ADMIN || !enabled);
        if (losesAdministrator && users.countByRoleAndEnabledTrue(Role.ADMIN) <= 1) {
            throw new BusinessRuleException(BusinessRuleException.LAST_ADMINISTRATOR,
                    "This is the only active administrator. Create or enable another administrator first.");
        }

        String before = describe(user);
        user.update(username, normalize(request.fullName()), role, enabled, time.now());
        audit.record(AuditService.USER_UPDATED, ENTITY, String.valueOf(id), "before[%s] after[%s]".formatted(before, describe(user)));
        return toResponse(user);
    }

    public UserResponse resetPassword(Long id, String password) {
        AppUser user = find(id);
        user.changePasswordHash(passwordEncoder.encode(password));
        user.touch(time.now());
        loginAttempts.clear(user.getUsername());
        audit.record(AuditService.USER_PASSWORD_RESET, ENTITY, String.valueOf(id), "username=" + user.getUsername());
        return toResponse(user);
    }

    private AppUser find(Long id) {
        return users.findById(id).orElseThrow(() -> new NotFoundException("User account not found."));
    }

    private static String describe(AppUser u) {
        return "username=%s name=%s role=%s enabled=%s".formatted(u.getUsername(), u.getFullName(), u.getRole(), u.isEnabled());
    }

    private static String normalize(String value) {
        return value.trim().replaceAll("\\s+", " ");
    }

    static UserResponse toResponse(AppUser u) {
        return new UserResponse(u.getId(), u.getUsername(), u.getFullName(), u.getRole(), u.isEnabled(),
                u.getCreatedAt(), u.getUpdatedAt());
    }
}
