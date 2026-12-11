package lk.gov.ciaboc.vms.repository;

import java.util.List;
import lk.gov.ciaboc.vms.domain.Department;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DepartmentRepository extends JpaRepository<Department, Long> {

    List<Department> findByActiveTrueOrderByDepartmentNameAsc();

    List<Department> findAllByOrderByDepartmentNameAsc();

    boolean existsByDepartmentNameIgnoreCase(String departmentName);

    boolean existsByDepartmentNameIgnoreCaseAndIdNot(String departmentName, Long id);
}
