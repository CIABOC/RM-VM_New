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
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.Department;
import lk.gov.ciaboc.vms.domain.Gender;
import lk.gov.ciaboc.vms.domain.PersonToMeet;
import lk.gov.ciaboc.vms.domain.Role;
import lk.gov.ciaboc.vms.domain.VisitCategory;
import lk.gov.ciaboc.vms.domain.Visitor;
import lk.gov.ciaboc.vms.domain.VisitorStatus;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorDetailResponse;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorUpdateRequest;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.repository.DepartmentRepository;
import lk.gov.ciaboc.vms.repository.DeviceCustodyRepository;
import lk.gov.ciaboc.vms.repository.IdCardImageRepository;
import lk.gov.ciaboc.vms.repository.PersonToMeetRepository;
import lk.gov.ciaboc.vms.repository.VisitCategoryRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

/** Correcting a visit's details: validated like registration, audited, and never breaks one-active-visit. */
@ExtendWith(MockitoExtension.class)
class VisitorEditRulesTest {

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
    @Mock IdCardImageRepository idCardImageRepository;

    @InjectMocks VisitorService service;

    VisitCategory meeting;
    Department legal;
    PersonToMeet officer;
    Visitor visitor;

    @BeforeEach
    void setUp() {
        AppUser receptionist = new AppUser("reception", "hash", "Front Desk", Role.RECEPTIONIST, CHECK_IN);
        meeting = withId(new VisitCategory("Official Meeting", false, true), 1L);
        legal = withId(new Department("Legal Division", true), 2L);
        officer = withId(new PersonToMeet("Duty Legal Officer", legal, null, true), 3L);

        visitor = withId(new Visitor("VIS-20261204-0001", "Kamal Perera", "199012345678", "Colombo",
                LocalDate.of(1990, 1, 1), "0771234567", null, Gender.MALE, meeting, null, legal, null, officer, null,
                receptionist, CHECK_IN), 10L);

        when(visitors.findByIdForUpdate(10L)).thenReturn(Optional.of(visitor));
        lenient().when(categories.findById(1L)).thenReturn(Optional.of(meeting));
        lenient().when(departments.findById(2L)).thenReturn(Optional.of(legal));
        lenient().when(persons.findById(3L)).thenReturn(Optional.of(officer));
        lenient().when(time.now()).thenReturn(NOW);
        lenient().when(time.today()).thenReturn(LocalDate.of(2026, 12, 4));
        lenient().when(custody.findByVisitorIdOrderByCollectionTimeAscIdAsc(10L)).thenReturn(List.of());
        lenient().when(idCardImageRepository.findSidesByVisitorId(10L)).thenReturn(List.of());
    }

    private static <T> T withId(T entity, Long id) {
        ReflectionTestUtils.setField(entity, "id", id);
        return entity;
    }

    private static VisitorUpdateRequest request(String name, String id, String phone, Long departmentId,
                                                String departmentOther, Long personId) {
        return new VisitorUpdateRequest(name, id, "Colombo", phone, null, Gender.MALE, 1L, null,
                departmentId, departmentOther, personId, null);
    }

    @Test
    void correctsDetailsAndAuditsOnlyTheChangedFieldNames() {
        VisitorDetailResponse result = service.update(10L,
                request("  Kamal   Perera Silva ", "199012345678", "077 123 9999", 2L, null, 3L));

        assertThat(result.fullName()).isEqualTo("Kamal Perera Silva");
        assertThat(result.phoneNumber()).isEqualTo("0771239999");
        assertThat(result.visitorReference()).isEqualTo("VIS-20261204-0001");
        assertThat(result.checkInTime()).isEqualTo(CHECK_IN);
        assertThat(visitor.getUpdatedAt()).isEqualTo(NOW);
        verify(audit).record(AuditService.VISITOR_UPDATED, "VISITOR", "VIS-20261204-0001",
                "changed=fullName,phoneNumber");
    }

    @Test
    void savingWithoutChangesIsNotAudited() {
        service.update(10L, request("Kamal Perera", "199012345678", "0771234567", 2L, null, 3L));

        verify(audit, never()).record(eq(AuditService.VISITOR_UPDATED), anyString(), anyString(), anyString());
        assertThat(visitor.getUpdatedAt()).isEqualTo(CHECK_IN);
    }

    @Test
    void switchingToATypedDepartmentClearsTheListedOne() {
        service.update(10L, request("Kamal Perera", "199012345678", "0771234567", null, "Finance Unit", null));

        assertThat(visitor.getDepartment()).isNull();
        assertThat(visitor.getDepartmentDisplay()).isEqualTo("Finance Unit");
        assertThat(visitor.getPersonToMeet()).isNull();
        verify(audit).record(AuditService.VISITOR_UPDATED, "VISITOR", "VIS-20261204-0001",
                "changed=department,personToMeet");
    }

    @Test
    void keepsADepartmentDeactivatedSinceTheVisit() {
        legal.update("Legal Division", false);

        service.update(10L, request("Kamal Perera", "199012345678", "0771230000", 2L, null, 3L));

        assertThat(visitor.getDepartment()).isSameAs(legal);
        assertThat(visitor.getPhoneNumber()).isEqualTo("0771230000");
    }

    @Test
    void refusesInvalidValues() {
        assertThatThrownBy(() -> service.update(10L, request("Kamal Perera", "12", "abc", 2L, null, 3L)))
                .isInstanceOf(FieldValidationException.class);
        assertThat(visitor.getIdentificationNumber()).isEqualTo("199012345678");
        verify(audit, never()).record(eq(AuditService.VISITOR_UPDATED), anyString(), anyString(), anyString());
    }

    @Test
    void cannotTakeTheNumberOfAnotherVisitorWhoIsInside() {
        Visitor other = withId(new Visitor("VIS-20261204-0002", "Nimal Silva", "198512345678", "Kandy",
                null, "0711111111", null, Gender.MALE, meeting, null, null, null, null, null,
                new AppUser("r", "h", "R", Role.RECEPTIONIST, CHECK_IN), CHECK_IN), 11L);
        when(visitors.findFirstByIdentificationNumberAndStatus("198512345678", VisitorStatus.INSIDE))
                .thenReturn(Optional.of(other));

        assertThatThrownBy(() -> service.update(10L, request("Kamal Perera", "198512345678", "0771234567", 2L, null, 3L)))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.ACTIVE_VISIT_EXISTS);
        assertThat(visitor.getIdentificationNumber()).isEqualTo("199012345678");
    }

    @Test
    void changingTheNicRedecodesTheDateOfBirth() {
        service.update(10L, request("Kamal Perera", "198512345678", "0771234567", 2L, null, 3L));

        assertThat(visitor.getIdentificationNumber()).isEqualTo("198512345678");
        assertThat(visitor.getDateOfBirth()).isEqualTo(LocalDate.of(1985, 5, 2));
    }
}
