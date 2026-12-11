package lk.gov.ciaboc.vms.repository;

import java.util.List;
import lk.gov.ciaboc.vms.domain.CustodyItemPreset;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustodyItemPresetRepository extends JpaRepository<CustodyItemPreset, Long> {

    List<CustodyItemPreset> findByActiveTrueOrderByIdAsc();

    List<CustodyItemPreset> findAllByOrderByIdAsc();

    boolean existsByItemNameIgnoreCase(String itemName);

    boolean existsByItemNameIgnoreCaseAndIdNot(String itemName, Long id);
}
