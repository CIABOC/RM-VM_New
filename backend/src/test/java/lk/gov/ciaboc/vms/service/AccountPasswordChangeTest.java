package lk.gov.ciaboc.vms.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.Role;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.security.LoginAttemptService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

/** Self-service password change: needs the current password, and wrong guesses count towards the sign-in lock. */
@ExtendWith(MockitoExtension.class)
class AccountPasswordChangeTest {

    private static final Instant NOW = Instant.parse("2026-12-07T05:00:00Z");

    @Mock AppUserRepository users;
    @Mock PasswordEncoder passwordEncoder;
    @Mock LoginAttemptService loginAttempts;
    @Mock AuditService audit;
    @Mock TimeService time;
    @InjectMocks AccountService service;

    private AppUser user;

    @BeforeEach
    void setUp() {
        user = new AppUser("reception1", "hash:OldSecret1", "Front Desk", Role.RECEPTIONIST, NOW);
        ReflectionTestUtils.setField(user, "id", 2L);
        when(users.findById(2L)).thenReturn(Optional.of(user));
        lenient().when(time.now()).thenReturn(NOW);
        lenient().when(passwordEncoder.encode(anyString())).thenAnswer(inv -> "hash:" + inv.getArgument(0));
        lenient().when(passwordEncoder.matches(anyString(), anyString()))
                .thenAnswer(inv -> ("hash:" + inv.getArgument(0)).equals(inv.getArgument(1)));
    }

    @Test
    void changesPasswordAndSignsOutOtherSessions() {
        long stampBefore = user.getSecurityStamp();
        service.changeOwnPassword(2L, "OldSecret1", "NewSecret2");
        assertThat(user.getPasswordHash()).isEqualTo("hash:NewSecret2");
        assertThat(user.getSecurityStamp()).isGreaterThan(stampBefore);
        verify(audit).record(eq(AuditService.PASSWORD_CHANGED), eq("USER"), eq("2"), anyString());
    }

    @Test
    void wrongCurrentPasswordIsRejectedAndCounted() {
        assertThatThrownBy(() -> service.changeOwnPassword(2L, "guess", "NewSecret2"))
                .isInstanceOf(FieldValidationException.class);
        assertThat(user.getPasswordHash()).isEqualTo("hash:OldSecret1");
        verify(loginAttempts).recordFailure("reception1");
    }

    @Test
    void lockedAccountCannotTryAgain() {
        when(loginAttempts.isLocked("reception1")).thenReturn(true);
        assertThatThrownBy(() -> service.changeOwnPassword(2L, "OldSecret1", "NewSecret2"))
                .isInstanceOf(LockedException.class);
        assertThat(user.getPasswordHash()).isEqualTo("hash:OldSecret1");
    }

    @Test
    void newPasswordMustDiffer() {
        assertThatThrownBy(() -> service.changeOwnPassword(2L, "OldSecret1", "OldSecret1"))
                .isInstanceOf(FieldValidationException.class);
        verify(loginAttempts, never()).recordFailure(anyString());
    }
}
