package lk.gov.ciaboc.vms.service;

import jakarta.persistence.criteria.Predicate;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import lk.gov.ciaboc.vms.domain.Visitor;
import lk.gov.ciaboc.vms.domain.VisitorStatus;
import lk.gov.ciaboc.vms.util.IdentificationNumbers;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

/** Dynamic filters for the visitors table. */
final class VisitorSpecifications {

    private static final char ESCAPE = '\\';

    private VisitorSpecifications() {
    }

    /**
     * @param query        matches the visitor name (case-insensitive) or NIC / passport number (contains)
     * @param date         check-in date in the institution's time zone
     * @param status       visit status
     * @param departmentId department visited
     */
    static Specification<Visitor> matching(String query, LocalDate date, VisitorStatus status, Long departmentId,
                                           TimeService time) {
        return (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (StringUtils.hasText(query)) {
                String name = "%" + escape(query.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ")) + "%";
                Predicate byName = cb.like(cb.lower(root.get("fullName")), name, ESCAPE);
                String id = IdentificationNumbers.normalize(query);
                if (StringUtils.hasText(id)) {
                    Predicate byId = cb.like(root.get("identificationNumber"), "%" + escape(id) + "%", ESCAPE);
                    predicates.add(cb.or(byName, byId));
                } else {
                    predicates.add(byName);
                }
            }
            if (date != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("checkInTime"), time.startOf(date)));
                predicates.add(cb.lessThan(root.get("checkInTime"), time.startOf(date.plusDays(1))));
            }
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (departmentId != null) {
                predicates.add(cb.equal(root.get("department").get("id"), departmentId));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
