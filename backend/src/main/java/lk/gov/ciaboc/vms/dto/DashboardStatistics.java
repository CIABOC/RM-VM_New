package lk.gov.ciaboc.vms.dto;

import java.time.Instant;
import java.time.LocalDate;

public record DashboardStatistics(
        LocalDate date,
        Instant serverTime,
        long checkedInToday,
        long currentlyInside,
        long checkedOutToday,
        long itemsInCustody) {
}
