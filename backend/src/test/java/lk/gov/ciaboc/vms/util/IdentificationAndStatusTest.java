package lk.gov.ciaboc.vms.util;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import lk.gov.ciaboc.vms.config.AppProperties;
import lk.gov.ciaboc.vms.domain.VisitorCustodyStatus;
import lk.gov.ciaboc.vms.security.LoginAttemptService;
import lk.gov.ciaboc.vms.service.TimeService;
import org.junit.jupiter.api.Test;

class IdentificationAndStatusTest {

    @Test
    void identificationNumbersAreNormalisedAndValidated() {
        assertThat(IdentificationNumbers.normalize(" 901234567v ")).isEqualTo("901234567V");
        assertThat(IdentificationNumbers.normalize("1990 1234-5678")).isEqualTo("199012345678");
        assertThat(IdentificationNumbers.isValid("901234567V")).isTrue();
        assertThat(IdentificationNumbers.isValid("199012345678")).isTrue();
        assertThat(IdentificationNumbers.isValid("N1234567")).isTrue();
        assertThat(IdentificationNumbers.isValid("12")).isFalse();
        assertThat(IdentificationNumbers.isValid("ABC#123")).isFalse();
    }

    @Test
    void dateOfBirthIsDecodedFromNic() {
        java.time.LocalDate today = java.time.LocalDate.of(2026, 12, 7);
        // New NIC: 1990, day 45 -> 14 February.
        assertThat(IdentificationNumbers.dateOfBirthFromNic("199004512345", today))
                .contains(java.time.LocalDate.of(1990, 2, 14));
        // Female numbers add 500: 1985, day 532 -> day 32 -> 1 February.
        assertThat(IdentificationNumbers.dateOfBirthFromNic("198553212345", today))
                .contains(java.time.LocalDate.of(1985, 2, 1));
        // Old NIC: 1990, day 366 -> 31 December.
        assertThat(IdentificationNumbers.dateOfBirthFromNic("903661234V", today))
                .contains(java.time.LocalDate.of(1990, 12, 31));
        // Day 60 is 29 February, which does not exist in 1990.
        assertThat(IdentificationNumbers.dateOfBirthFromNic("199006012345", today)).isEmpty();
        // Passports and impossible day codes are not decoded.
        assertThat(IdentificationNumbers.dateOfBirthFromNic("N1234567", today)).isEmpty();
        assertThat(IdentificationNumbers.dateOfBirthFromNic("199000012345", today)).isEmpty();
        assertThat(IdentificationNumbers.dateOfBirthFromNic("199040012345", today)).isEmpty();
    }

    @Test
    void identificationNumbersAreMaskedForListViews() {
        assertThat(IdentificationNumbers.mask("199012345678")).isEqualTo("19*******678");
        assertThat(IdentificationNumbers.mask("901234567V")).isEqualTo("90*****67V");
        assertThat(IdentificationNumbers.mask("N12")).isEqualTo("***");
    }

    @Test
    void phoneNumbersAcceptLocalAndInternationalFormats() {
        assertThat(PhoneNumbers.isValid(PhoneNumbers.normalize("077 123 4567"))).isTrue();
        assertThat(PhoneNumbers.isValid(PhoneNumbers.normalize("+94-77-123-4567"))).isTrue();
        assertThat(PhoneNumbers.isValid(PhoneNumbers.normalize("12345"))).isFalse();
        assertThat(PhoneNumbers.isValid(PhoneNumbers.normalize("07712abc67"))).isFalse();
    }

    @Test
    void aggregateCustodyStatusIsDerivedFromItems() {
        assertThat(VisitorCustodyStatus.of(0, 0)).isEqualTo(VisitorCustodyStatus.NOT_REQUIRED);
        assertThat(VisitorCustodyStatus.of(2, 1)).isEqualTo(VisitorCustodyStatus.PENDING_RELEASE);
        assertThat(VisitorCustodyStatus.of(2, 0)).isEqualTo(VisitorCustodyStatus.RELEASED);
    }

    @Test
    void loginIsLockedAfterRepeatedFailures() {
        TimeService time = new TimeService(Clock.fixed(Instant.parse("2026-12-04T03:00:00Z"), ZoneOffset.UTC),
                new AppProperties("Asia/Colombo", new AppProperties.Cors(List.of()), null));
        LoginAttemptService attempts = new LoginAttemptService(time);
        for (int i = 0; i < 4; i++) {
            attempts.recordFailure("Admin");
        }
        assertThat(attempts.isLocked("admin")).isFalse();
        attempts.recordFailure("ADMIN");
        assertThat(attempts.isLocked("Admin")).isTrue();
    }
}
