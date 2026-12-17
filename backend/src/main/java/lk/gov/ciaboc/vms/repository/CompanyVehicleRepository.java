package lk.gov.ciaboc.vms.repository;

import java.util.List;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.CompanyVehicle;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CompanyVehicleRepository extends JpaRepository<CompanyVehicle, Long> {

    List<CompanyVehicle> findAllByOrderByRegistrationNumberAsc();

    /** The check-in dropdown. */
    List<CompanyVehicle> findByActiveTrueOrderByRegistrationNumberAsc();

    Optional<CompanyVehicle> findByRegistrationKey(String registrationKey);

    boolean existsByRegistrationKey(String registrationKey);

    boolean existsByRegistrationKeyAndIdNot(String registrationKey, Long id);
}
