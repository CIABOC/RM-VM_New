package lk.gov.ciaboc.vms.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import lk.gov.ciaboc.vms.domain.Visitor;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.repository.DepartmentRepository;
import lk.gov.ciaboc.vms.repository.DeviceCustodyRepository;
import lk.gov.ciaboc.vms.repository.IdCardImageRepository;
import lk.gov.ciaboc.vms.repository.PersonToMeetRepository;
import lk.gov.ciaboc.vms.repository.VisitCategoryRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;

/** The visitors list is ordered by check-in time only: checking a visitor out never moves their row. */
@ExtendWith(MockitoExtension.class)
class VisitorListOrderTest {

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

    @Test
    @SuppressWarnings("unchecked")
    void ordersByCheckInTimeNewestFirstAndIgnoresStatus() {
        Page<Visitor> empty = new PageImpl<>(List.of());
        when(visitors.findAll(any(Specification.class), any(Pageable.class))).thenReturn(empty);

        service.search(null, null, null, null, 0, 20);

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(visitors).findAll(any(Specification.class), pageable.capture());
        assertThat(pageable.getValue().getSort())
                .isEqualTo(Sort.by(Sort.Order.desc("checkInTime"), Sort.Order.desc("id")));
        assertThat(pageable.getValue().getSort().getOrderFor("status")).isNull();
    }
}
