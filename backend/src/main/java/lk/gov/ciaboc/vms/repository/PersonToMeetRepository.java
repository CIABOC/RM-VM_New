package lk.gov.ciaboc.vms.repository;

import java.util.List;
import lk.gov.ciaboc.vms.domain.PersonToMeet;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PersonToMeetRepository extends JpaRepository<PersonToMeet, Long> {

    List<PersonToMeet> findByActiveTrueOrderByFullNameAsc();

    List<PersonToMeet> findByDepartmentIdAndActiveTrueOrderByFullNameAsc(Long departmentId);

    @EntityGraph(attributePaths = "department")
    List<PersonToMeet> findAllByOrderByFullNameAsc();

    boolean existsByDepartmentId(Long departmentId);
}
