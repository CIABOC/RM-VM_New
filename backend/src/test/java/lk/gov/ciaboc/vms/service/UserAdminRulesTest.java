package lk.gov.ciaboc.vms.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.Role;
import lk.gov.ciaboc.vms.dto.AdminDtos.UserCreateRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.UserUpdateRequest;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.security.LoginAttemptService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

/** Account management safety rules: administrators cannot lock themselves or everyone out. */
@ExtendWith(MockitoExtension.class)
class UserAdminRulesTest {

    private static final Instant NOW = Instant.parse("2026-12-07T05:00:00Z");

    @Mock AppUserRepository users;
    @Mock PasswordEncoder passwordEncoder;
    @Mock LoginAttemptService loginAttempts;
    @Mock AuditService audit;
    @Mock TimeService time;
    @InjectMocks UserAdminService service;

    private AppUser admin;
    private AppUser receptionist;

    @BeforeEach
    void setUp() {
        lenient().when(time.now()).thenReturn(NOW);
        lenient().when(passwordEncoder.encode(anyString())).thenAnswer(inv -> "hash:" + inv.getArgument(0));
        admin = user(1L, "Admin", Role.ADMIN);
        receptionist = user(2L, "reception1", Role.RECEPTIONIST);
        lenient().when(users.findById(1L)).thenReturn(Optional.of(admin));
        lenient().when(users.findById(2L)).thenReturn(Optional.of(receptionist));
    }

    @Test
    void cannotDisableOwnAccount() {
        assertThatThrownBy(() -> service.update(1L, new UserUpdateRequest("Admin", "System Administrator", Role.ADMIN, false), 1L))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.OWN_ACCOUNT);
        assertThat(admin.isEnabled()).isTrue();
    }

    @Test
    void cannotRemoveOwnAdministratorRole() {
        assertThatThrownBy(() -> service.update(1L, new UserUpdateRequest("Admin", "System Administrator", Role.RECEPTIONIST, true), 1L))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.OWN_ACCOUNT);
        assertThat(admin.getRole()).isEqualTo(Role.ADMIN);
    }

    @Test
    void lastActiveAdministratorCannotBeDisabledByAnotherAdministrator() {
        when(users.countByRoleAndEnabledTrue(Role.ADMIN)).thenReturn(1L);
        assertThatThrownBy(() -> service.update(1L, new UserUpdateRequest("Admin", "System Administrator", Role.ADMIN, false), 99L))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.LAST_ADMINISTRATOR);
    }

    @Test
    void administratorCanBeDemotedWhenAnotherOneRemains() {
        when(users.countByRoleAndEnabledTrue(Role.ADMIN)).thenReturn(2L);
        long stampBefore = admin.getSecurityStamp();
        service.update(1L, new UserUpdateRequest("Admin", "System Administrator", Role.RECEPTIONIST, true), 99L);
        assertThat(admin.getRole()).isEqualTo(Role.RECEPTIONIST);
        assertThat(admin.getSecurityStamp()).as("existing sessions are signed out").isGreaterThan(stampBefore);
    }

    @Test
    void disablingAnAccountSignsOutItsSessions() {
        long stampBefore = receptionist.getSecurityStamp();
        service.update(2L, new UserUpdateRequest("reception1", "Front Desk", Role.RECEPTIONIST, false), 1L);
        assertThat(receptionist.isEnabled()).isFalse();
        assertThat(receptionist.getSecurityStamp()).isGreaterThan(stampBefore);
    }

    @Test
    void renamingTheDisplayNameKeepsSessions() {
        long stampBefore = receptionist.getSecurityStamp();
        service.update(2L, new UserUpdateRequest("reception1", "Front Desk Officer", Role.RECEPTIONIST, true), 1L);
        assertThat(receptionist.getFullName()).isEqualTo("Front Desk Officer");
        assertThat(receptionist.getSecurityStamp()).isEqualTo(stampBefore);
    }

    @Test
    void usernamesAreUniqueIgnoringCase() {
        when(users.existsByUsernameIgnoreCase("ADMIN")).thenReturn(true);
        assertThatThrownBy(() -> service.create(new UserCreateRequest("ADMIN", "Someone", Role.RECEPTIONIST, "secret123", true)))
                .isInstanceOf(FieldValidationException.class);
    }

    @Test
    void createdAccountStoresOnlyTheHash() {
        when(users.save(any(AppUser.class))).thenAnswer(inv -> inv.getArgument(0));
        var created = service.create(new UserCreateRequest(" reception2 ", "Front  Desk", Role.RECEPTIONIST, "secret123", null));
        assertThat(created.username()).isEqualTo("reception2");
        assertThat(created.fullName()).isEqualTo("Front Desk");
        assertThat(created.enabled()).isTrue();
        verify(passwordEncoder).encode("secret123");
    }

    @Test
    void passwordResetSignsOutAndLiftsLock() {
        long stampBefore = receptionist.getSecurityStamp();
        service.resetPassword(2L, "newSecret9");
        assertThat(receptionist.getPasswordHash()).isEqualTo("hash:newSecret9");
        assertThat(receptionist.getSecurityStamp()).isGreaterThan(stampBefore);
        verify(loginAttempts).clear("reception1");
        verify(audit).record(eq(AuditService.USER_PASSWORD_RESET), eq("USER"), eq("2"), anyString());
    }

    private static AppUser user(Long id, String username, Role role) {
        AppUser u = new AppUser(username, "hash", username + " name", role, NOW);
        ReflectionTestUtils.setField(u, "id", id);
        return u;
    }
}
