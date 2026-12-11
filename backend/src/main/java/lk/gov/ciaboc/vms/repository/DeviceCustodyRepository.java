package lk.gov.ciaboc.vms.repository;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.CustodyStatus;
import lk.gov.ciaboc.vms.domain.DeviceCustody;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DeviceCustodyRepository extends JpaRepository<DeviceCustody, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from DeviceCustody d where d.id = :id")
    Optional<DeviceCustody> findByIdForUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"collectedBy", "releasedBy"})
    List<DeviceCustody> findByVisitorIdOrderByCollectionTimeAscIdAsc(Long visitorId);

    @EntityGraph(attributePaths = {"collectedBy"})
    List<DeviceCustody> findByVisitorIdAndStatusOrderByIdAsc(Long visitorId, CustodyStatus status);

    long countByStatus(CustodyStatus status);

    long countByVisitorId(Long visitorId);

    long countByVisitorIdAndStatus(Long visitorId, CustodyStatus status);

    /** Used only when an administrator deletes a visit record. */
    @Modifying
    @Query("delete from DeviceCustody d where d.visitor.id = :visitorId")
    int deleteAllByVisitorId(@Param("visitorId") Long visitorId);

    /** Per-visitor totals used to derive each visitor's aggregate custody status in one query. */
    @Query("""
            select d.visitor.id as visitorId,
                   count(d) as total,
                   sum(case when d.status = lk.gov.ciaboc.vms.domain.CustodyStatus.PENDING_RELEASE then 1 else 0 end) as pending
            from DeviceCustody d
            where d.visitor.id in :visitorIds
            group by d.visitor.id
            """)
    List<CustodyCounts> countByVisitorIds(@Param("visitorIds") Collection<Long> visitorIds);

    interface CustodyCounts {
        Long getVisitorId();
        Long getTotal();
        Long getPending();
    }
}
