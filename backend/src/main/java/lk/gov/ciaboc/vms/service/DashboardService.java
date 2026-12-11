package lk.gov.ciaboc.vms.service;

import java.time.Instant;
import java.time.LocalDate;
import lk.gov.ciaboc.vms.domain.CustodyStatus;
import lk.gov.ciaboc.vms.domain.VisitorStatus;
import lk.gov.ciaboc.vms.dto.DashboardStatistics;
import lk.gov.ciaboc.vms.repository.DeviceCustodyRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {

    private final VisitorRepository visitors;
    private final DeviceCustodyRepository custody;
    private final TimeService time;

    public DashboardService(VisitorRepository visitors, DeviceCustodyRepository custody, TimeService time) {
        this.visitors = visitors;
        this.custody = custody;
        this.time = time;
    }

    /** "Today" starts at local midnight in the institution's time zone. */
    @Transactional(readOnly = true)
    public DashboardStatistics statistics() {
        LocalDate today = time.today();
        Instant startOfToday = time.startOf(today);
        return new DashboardStatistics(
                today,
                time.now(),
                visitors.countByCheckInTimeGreaterThanEqual(startOfToday),
                visitors.countByStatus(VisitorStatus.INSIDE),
                visitors.countByCheckOutTimeGreaterThanEqual(startOfToday),
                custody.countByStatus(CustodyStatus.PENDING_RELEASE));
    }
}
