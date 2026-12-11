package lk.gov.ciaboc.vms.web;

import lk.gov.ciaboc.vms.dto.DashboardStatistics;
import lk.gov.ciaboc.vms.service.DashboardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboard;

    public DashboardController(DashboardService dashboard) {
        this.dashboard = dashboard;
    }

    @GetMapping("/statistics")
    public DashboardStatistics statistics() {
        return dashboard.statistics();
    }
}
