package lk.gov.ciaboc.vms.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.CustodyStatus;
import lk.gov.ciaboc.vms.domain.Department;
import lk.gov.ciaboc.vms.domain.DeviceCustody;
import lk.gov.ciaboc.vms.domain.Gender;
import lk.gov.ciaboc.vms.domain.PersonToMeet;
import lk.gov.ciaboc.vms.domain.Role;
import lk.gov.ciaboc.vms.domain.VisitCategory;
import lk.gov.ciaboc.vms.domain.Visitor;
import lk.gov.ciaboc.vms.domain.VisitorStatus;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.repository.DepartmentRepository;
import lk.gov.ciaboc.vms.repository.DeviceCustodyRepository;
import lk.gov.ciaboc.vms.repository.PersonToMeetRepository;
import lk.gov.ciaboc.vms.repository.VisitCategoryRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

/** Mandatory rule: a visitor is never checked out while custody items are pending release. */
@ExtendWith(MockitoExtension.class)
class CheckoutRulesTest {

    private static final Instant CHECK_IN = Instant.parse("2026-12-04T03:00:00Z");
    private static final Instant NOW = Instant.parse("2026-12-04T05:30:00Z");

    @Mock VisitorRepository visitors;
    @Mock DeviceCustodyRepository custody;
    @Mock VisitCategoryRepository categories;
    @Mock DepartmentRepository departments;
    @Mock PersonToMeetRepository persons;
    @Mock AppUserRepository users;
    @Mock CustodyService custodyService;
    @Mock ReferenceNumberService references;
    @Mock AuditService audit;
    @Mock TimeService time;

    @Mock IdCardImageService idCardImages;
    @Mock lk.gov.ciaboc.vms.repository.IdCardImageRepository idCardImageRepository;

    @InjectMocks VisitorService service;

    AppUser receptionist;
    AppUserPrincipal principal;
    Visitor visitor;

    @BeforeEach
    void setUp() {
        receptionist = new AppUser("Admin", "hash", "System Administrator", Role.ADMIN, CHECK_IN);
        ReflectionTestUtils.setField(receptionist, "id", 1L);
        principal = new AppUserPrincipal(receptionist);

        VisitCategory category = mock(VisitCategory.class);
        Department department = mock(Department.class);
        PersonToMeet person = mock(PersonToMeet.class);
        lenient().when(category.getCategoryName()).thenReturn("Official Meeting");
        lenient().when(department.getDepartmentName()).thenReturn("Legal Division");
        lenient().when(person.getFullName()).thenReturn("Duty Legal Officer");

        visitor = new Visitor("VIS-20261204-0001", "Kamal Perera", "199012345678", "Colombo",
                LocalDate.of(1990, 1, 1), "0771234567", null, Gender.MALE, category, null, department, null, person, null,
                receptionist, CHECK_IN);
        ReflectionTestUtils.setField(visitor, "id", 10L);

        lenient().when(time.now()).thenReturn(NOW);
        lenient().when(time.format(any())).thenReturn("formatted");
        lenient().when(users.getReferenceById(1L)).thenReturn(receptionist);
    }

    @Test
    void checkoutIsBlockedWhileAnyItemIsPendingRelease() {
        DeviceCustody phone = new DeviceCustody("CUS-20261204-0001", visitor, "Mobile phone", null, null, 1, receptionist, CHECK_IN);
        when(visitors.findByIdForUpdate(10L)).thenReturn(Optional.of(visitor));
        when(custody.findByVisitorIdAndStatusOrderByIdAsc(10L, CustodyStatus.PENDING_RELEASE)).thenReturn(List.of(phone));

        assertThatThrownBy(() -> service.checkout(10L, principal))
                .isInstanceOf(BusinessRuleException.class)
                .satisfies(ex -> {
                    BusinessRuleException rule = (BusinessRuleException) ex;
                    assertThat(rule.getCode()).isEqualTo(BusinessRuleException.CUSTODY_PENDING_RELEASE);
                    assertThat(rule.getMessage()).contains("Mobile phone");
                    assertThat((List<?>) rule.getDetails()).hasSize(1);
                });

        assertThat(visitor.getStatus()).isEqualTo(VisitorStatus.INSIDE);
        assertThat(visitor.getCheckOutTime()).isNull();
        verify(audit).recordIndependently(eq("Admin"), eq(AuditService.CHECKOUT_BLOCKED), anyString(), anyString(), anyString());
        verify(audit, never()).record(eq(AuditService.VISITOR_CHECKED_OUT), any(), any(), any());
    }

    @Test
    void checkoutSucceedsOnceAllItemsAreReleased() {
        DeviceCustody phone = new DeviceCustody("CUS-20261204-0001", visitor, "Mobile phone", null, null, 1, receptionist, CHECK_IN);
        phone.release(NOW.minusSeconds(60), receptionist);
        when(visitors.findByIdForUpdate(10L)).thenReturn(Optional.of(visitor));
        when(custody.findByVisitorIdAndStatusOrderByIdAsc(10L, CustodyStatus.PENDING_RELEASE)).thenReturn(List.of());
        when(custody.findByVisitorIdOrderByCollectionTimeAscIdAsc(10L)).thenReturn(List.of(phone));

        var result = service.checkout(10L, principal);

        assertThat(result.status()).isEqualTo(VisitorStatus.CHECKED_OUT);
        assertThat(result.checkOutTime()).isEqualTo(NOW);   // server-generated timestamp
        assertThat(result.checkedOutBy()).isEqualTo("System Administrator");
        assertThat(result.custodyStatus().name()).isEqualTo("RELEASED");
        verify(audit).record(eq(AuditService.VISITOR_CHECKED_OUT), eq("VISITOR"), eq("VIS-20261204-0001"), any());
    }

    @Test
    void checkoutSucceedsWhenNoCustodyWasRequired() {
        when(visitors.findByIdForUpdate(10L)).thenReturn(Optional.of(visitor));
        when(custody.findByVisitorIdAndStatusOrderByIdAsc(10L, CustodyStatus.PENDING_RELEASE)).thenReturn(List.of());
        when(custody.findByVisitorIdOrderByCollectionTimeAscIdAsc(10L)).thenReturn(List.of());

        var result = service.checkout(10L, principal);

        assertThat(result.status()).isEqualTo(VisitorStatus.CHECKED_OUT);
        assertThat(result.custodyStatus().name()).isEqualTo("NOT_REQUIRED");
    }

    @Test
    void aVisitorCannotBeCheckedOutTwice() {
        visitor.checkOut(NOW.minusSeconds(600), receptionist);
        when(visitors.findByIdForUpdate(10L)).thenReturn(Optional.of(visitor));

        assertThatThrownBy(() -> service.checkout(10L, principal))
                .isInstanceOf(BusinessRuleException.class)
                .extracting(ex -> ((BusinessRuleException) ex).getCode())
                .isEqualTo(BusinessRuleException.ALREADY_CHECKED_OUT);
        assertThat(visitor.getCheckOutTime()).isEqualTo(NOW.minusSeconds(600));
    }
}
