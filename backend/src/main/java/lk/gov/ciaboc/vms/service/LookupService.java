package lk.gov.ciaboc.vms.service;

import java.util.List;
import lk.gov.ciaboc.vms.domain.PersonToMeet;
import lk.gov.ciaboc.vms.dto.LookupDtos.CategoryResponse;
import lk.gov.ciaboc.vms.dto.LookupDtos.CustodyItemPresetResponse;
import lk.gov.ciaboc.vms.dto.LookupDtos.DepartmentResponse;
import lk.gov.ciaboc.vms.dto.LookupDtos.PersonToMeetResponse;
import lk.gov.ciaboc.vms.repository.CustodyItemPresetRepository;
import lk.gov.ciaboc.vms.repository.DepartmentRepository;
import lk.gov.ciaboc.vms.repository.PersonToMeetRepository;
import lk.gov.ciaboc.vms.repository.VisitCategoryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Active reference data for the registration dropdowns and the list filters. */
@Service
@Transactional(readOnly = true)
public class LookupService {

    private final DepartmentRepository departments;
    private final VisitCategoryRepository categories;
    private final PersonToMeetRepository persons;
    private final CustodyItemPresetRepository custodyItems;

    public LookupService(DepartmentRepository departments, VisitCategoryRepository categories,
                         PersonToMeetRepository persons, CustodyItemPresetRepository custodyItems) {
        this.departments = departments;
        this.categories = categories;
        this.persons = persons;
        this.custodyItems = custodyItems;
    }

    public List<CustodyItemPresetResponse> custodyItemPresets() {
        return custodyItems.findByActiveTrueOrderByIdAsc().stream()
                .map(i -> new CustodyItemPresetResponse(i.getId(), i.getItemName()))
                .toList();
    }

    public List<DepartmentResponse> departments() {
        return departments.findByActiveTrueOrderByDepartmentNameAsc().stream()
                .map(d -> new DepartmentResponse(d.getId(), d.getDepartmentName()))
                .toList();
    }

    public List<CategoryResponse> categories() {
        return categories.findByActiveTrueOrderByRequiresDetailsAscIdAsc().stream()
                .map(c -> new CategoryResponse(c.getId(), c.getCategoryName(), c.isRequiresDetails()))
                .toList();
    }

    public List<PersonToMeetResponse> personsToMeet(Long departmentId) {
        List<PersonToMeet> result = departmentId == null
                ? persons.findByActiveTrueOrderByFullNameAsc()
                : persons.findByDepartmentIdAndActiveTrueOrderByFullNameAsc(departmentId);
        return result.stream()
                .map(p -> new PersonToMeetResponse(p.getId(), p.getFullName(), p.getDesignation(), p.getDepartment().getId()))
                .toList();
    }
}
