package lk.gov.ciaboc.vms.repository;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.Visitor;
import lk.gov.ciaboc.vms.domain.VisitorStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VisitorRepository extends JpaRepository<Visitor, Long>, JpaSpecificationExecutor<Visitor> {

    /** Row lock that serialises checkout and custody changes for one visitor. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from Visitor v where v.id = :id")
    Optional<Visitor> findByIdForUpdate(@Param("id") Long id);

    @Override
    @EntityGraph(attributePaths = {"department", "personToMeet"})
    Page<Visitor> findAll(Specification<Visitor> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"category", "department", "personToMeet", "createdBy", "checkedOutBy"})
    @Query("select v from Visitor v where v.id = :id")
    Optional<Visitor> findDetailedById(@Param("id") Long id);

    Optional<Visitor> findFirstByIdentificationNumberAndStatus(String identificationNumber, VisitorStatus status);

    Optional<Visitor> findFirstByIdentificationNumberOrderByCheckInTimeDesc(String identificationNumber);

    long countByCheckInTimeGreaterThanEqual(Instant from);

    long countByStatus(VisitorStatus status);

    // Reference data that past visits point to can only be deactivated, never deleted.
    boolean existsByCategoryId(Long categoryId);

    boolean existsByDepartmentId(Long departmentId);

    boolean existsByPersonToMeetId(Long personToMeetId);

    long countByCheckOutTimeGreaterThanEqual(Instant from);
}
