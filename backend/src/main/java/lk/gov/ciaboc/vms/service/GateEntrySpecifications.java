package lk.gov.ciaboc.vms.service;

import jakarta.persistence.criteria.Predicate;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import lk.gov.ciaboc.vms.domain.GateEntry;
import lk.gov.ciaboc.vms.domain.GateEntryStatus;
import lk.gov.ciaboc.vms.util.RegistrationNumbers;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.util.StringUtils;

/** Filters of the gate history. */
public final class GateEntrySpecifications {

    private static final char ESCAPE = '\\';

    private GateEntrySpecifications() {
    }

    /** Which vehicles: company vehicles (from the dropdown) or any other vehicle. */
    public enum VehicleType { COMPANY, OTHER }

    /**
     * @param query  number plate (spacing and hyphens ignored), entry reference or note (contains)
     * @param from   first check-in date (institution's time zone), inclusive
     * @param to     last check-in date, inclusive
     * @param status inside now / checked out
     * @param type   company or other vehicles
     */
    public record Filter(String query, LocalDate from, LocalDate to, GateEntryStatus status, VehicleType type) {
    }

    static Specification<GateEntry> matching(Filter f, TimeService time) {
        return (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (StringUtils.hasText(f.query())) {
                String text = "%" + escape(f.query().trim().toLowerCase(Locale.ROOT)) + "%";
                List<Predicate> any = new ArrayList<>(List.of(
                        cb.like(cb.lower(root.get("entryReference")), text, ESCAPE),
                        cb.like(cb.lower(root.get("note")), text, ESCAPE)));
                String key = RegistrationNumbers.key(f.query());
                if (!key.isEmpty()) {
                    any.add(cb.like(root.get("registrationKey"), "%" + escape(key) + "%", ESCAPE));
                }
                predicates.add(cb.or(any.toArray(Predicate[]::new)));
            }
            if (f.from() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("checkInTime"), time.startOf(f.from())));
            }
            if (f.to() != null) {
                predicates.add(cb.lessThan(root.get("checkInTime"), time.startOf(f.to().plusDays(1))));
            }
            if (f.status() != null) {
                predicates.add(cb.equal(root.get("status"), f.status()));
            }
            if (f.type() == VehicleType.COMPANY) {
                predicates.add(cb.isNotNull(root.get("companyVehicle")));
            } else if (f.type() == VehicleType.OTHER) {
                predicates.add(cb.isNull(root.get("companyVehicle")));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static String escape(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
