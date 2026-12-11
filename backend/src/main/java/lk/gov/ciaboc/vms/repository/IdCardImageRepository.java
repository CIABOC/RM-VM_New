package lk.gov.ciaboc.vms.repository;

import java.util.List;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.IdCardImage;
import lk.gov.ciaboc.vms.domain.IdCardSide;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface IdCardImageRepository extends JpaRepository<IdCardImage, Long> {

    /** Which sides exist, without loading the image bytes. */
    @Query("select i.side from IdCardImage i where i.visitor.id = :visitorId")
    List<IdCardSide> findSidesByVisitorId(@Param("visitorId") Long visitorId);

    Optional<IdCardImage> findByVisitorIdAndSide(Long visitorId, IdCardSide side);

    /** Used only when an administrator deletes a visit record (bulk delete, image bytes are never loaded). */
    @Modifying
    @Query("delete from IdCardImage i where i.visitor.id = :visitorId")
    int deleteAllByVisitorId(@Param("visitorId") Long visitorId);
}
