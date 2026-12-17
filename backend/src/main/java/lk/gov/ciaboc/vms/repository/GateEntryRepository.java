package lk.gov.ciaboc.vms.repository;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.GateEntry;
import lk.gov.ciaboc.vms.domain.GateEntryStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GateEntryRepository extends JpaRepository<GateEntry, Long>, JpaSpecificationExecutor<GateEntry> {

    /** Row lock for check-out, so the same vehicle cannot be checked out twice at once. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from GateEntry e where e.id = :id")
    Optional<GateEntry> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"companyVehicle", "checkedInBy", "checkedOutBy"})
    @Query("select e from GateEntry e where e.id = :id")
    Optional<GateEntry> findDetailedById(@Param("id") Long id);

    @Override
    @EntityGraph(attributePaths = {"companyVehicle", "checkedInBy", "checkedOutBy"})
    Page<GateEntry> findAll(Specification<GateEntry> spec, Pageable pageable);

    Optional<GateEntry> findFirstByRegistrationKeyAndStatus(String registrationKey, GateEntryStatus status);

    @EntityGraph(attributePaths = {"companyVehicle", "checkedInBy"})
    List<GateEntry> findByStatusOrderByCheckInTimeDescIdDesc(GateEntryStatus status);

    @EntityGraph(attributePaths = {"companyVehicle", "checkedInBy", "checkedOutBy"})
    List<GateEntry> findTop8ByOrderByCheckInTimeDescIdDesc();

    @EntityGraph(attributePaths = {"companyVehicle", "checkedInBy", "checkedOutBy"})
    List<GateEntry> findTop8ByStatusOrderByCheckOutTimeDescIdDesc(GateEntryStatus status);

    long countByStatus(GateEntryStatus status);

    long countByStatusAndCompanyVehicleIsNotNull(GateEntryStatus status);

    long countByCheckInTimeGreaterThanEqual(Instant from);

    long countByCheckOutTimeGreaterThanEqual(Instant from);

    boolean existsByCompanyVehicleId(Long companyVehicleId);
}
