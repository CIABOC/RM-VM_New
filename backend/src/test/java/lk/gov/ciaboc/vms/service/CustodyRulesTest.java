package lk.gov.ciaboc.vms.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.LocalDate;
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
import lk.gov.ciaboc.vms.dto.CustodyDtos.CustodyCreateRequest;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.repository.DeviceCustodyRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class CustodyRulesTest {

    private static final Instant T0 = Instant.parse("2026-12-04T03:00:00Z");
    private static final Instant NOW = Instant.parse("2026-12-04T04:00:00Z");

    @Mock DeviceCustodyRepository custody;
    @Mock VisitorRepository visitors;
    @Mock AppUserRepository users;
    @Mock ReferenceNumberService references;
    @Mock AuditService audit;
    @Mock TimeService time;

    @InjectMocks CustodyService service;

    AppUser receptionist;
    AppUserPrincipal principal;
    Visitor visitor;

    @BeforeEach
    void setUp() {
        receptionist = new AppUser("Admin", "hash", "System Administrator", Role.ADMIN, T0);
        ReflectionTestUtils.setField(receptionist, "id", 1L);
        principal = new AppUserPrincipal(receptionist);
        visitor = new Visitor("VIS-20261204-0001", "Kamal Perera", "199012345678", "Colombo",
                LocalDate.of(1990, 1, 1), "0771234567", null, Gender.MALE, mock(VisitCategory.class), null,
                mock(Department.class), null, mock(PersonToMeet.class), null, receptionist, T0);
        ReflectionTestUtils.setField(visitor, "id", 10L);
        lenient().when(time.now()).thenReturn(NOW);
        lenient().when(time.format(any())).thenReturn("formatted");
        lenient().when(users.getReferenceById(1L)).thenReturn(receptionist);
    }

    @Test
    void releaseRecordsTimeAndResponsibleReceptionist() {
        DeviceCustody item = new DeviceCustody("CUS-20261204-0001", visitor, "Laptop", "Grey", "17", 1, receptionist, T0);
        when(custody.findByIdForUpdate(5L)).thenReturn(Optional.of(item));

        var response = service.release(5L, principal);

        assertThat(response.status()).isEqualTo(CustodyStatus.RELEASED);
        assertThat(response.releaseTime()).isEqualTo(NOW);
        assertThat(response.releasedBy()).isEqualTo("System Administrator");
    }

    @Test
    void anItemCannotBeReleasedTwice() {
        DeviceCustody item = new DeviceCustody("CUS-20261204-0001", visitor, "Laptop", null, null, 1, receptionist, T0);
        item.release(T0.plusSeconds(60), receptionist);
        when(custody.findByIdForUpdate(5L)).thenReturn(Optional.of(item));

        assertThatThrownBy(() -> service.release(5L, principal))
                .isInstanceOf(BusinessRuleException.class)
                .extracting(ex -> ((BusinessRuleException) ex).getCode())
                .isEqualTo(BusinessRuleException.CUSTODY_ALREADY_RELEASED);
        assertThat(item.getReleaseTime()).isEqualTo(T0.plusSeconds(60));
    }

    @Test
    void itemsCannotBeCollectedFromACheckedOutVisitor() {
        visitor.checkOut(T0.plusSeconds(600), receptionist);
        when(visitors.findByIdForUpdate(10L)).thenReturn(Optional.of(visitor));

        assertThatThrownBy(() -> service.add(new CustodyCreateRequest(10L, "Phone", null, null, 1), principal))
                .isInstanceOf(BusinessRuleException.class)
                .extracting(ex -> ((BusinessRuleException) ex).getCode())
                .isEqualTo(BusinessRuleException.VISITOR_NOT_INSIDE);
    }
}
