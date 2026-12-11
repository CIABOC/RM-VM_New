package lk.gov.ciaboc.vms.repository;

import java.util.List;
import lk.gov.ciaboc.vms.domain.VisitCategory;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VisitCategoryRepository extends JpaRepository<VisitCategory, Long> {

    /** "Other"-style categories (typed manually) are listed last, after any newly added ones. */
    List<VisitCategory> findByActiveTrueOrderByRequiresDetailsAscIdAsc();

    List<VisitCategory> findAllByOrderByRequiresDetailsAscIdAsc();

    boolean existsByCategoryNameIgnoreCase(String categoryName);

    boolean existsByCategoryNameIgnoreCaseAndIdNot(String categoryName, Long id);
}
