package lk.gov.ciaboc.vms.web;

import jakarta.validation.Valid;
import java.util.List;
import lk.gov.ciaboc.vms.dto.AdminDtos.CategoryRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.CategoryResponse;
import lk.gov.ciaboc.vms.dto.AdminDtos.CustodyItemRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.CustodyItemResponse;
import lk.gov.ciaboc.vms.dto.AdminDtos.DepartmentRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.DepartmentResponse;
import lk.gov.ciaboc.vms.dto.AdminDtos.PersonRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.PersonResponse;
import lk.gov.ciaboc.vms.service.ReferenceDataAdminService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/**
 * Maintenance of the registration form's dropdown and quick-add data. Lists include inactive rows.
 * Restricted to administrators in SecurityConfig (/api/admin/**).
 */
@RestController
@RequestMapping("/api/admin")
public class AdminReferenceDataController {

    private final ReferenceDataAdminService referenceData;

    public AdminReferenceDataController(ReferenceDataAdminService referenceData) {
        this.referenceData = referenceData;
    }

    // ------------------------------------------------------------------ purposes of visit

    @GetMapping("/categories")
    public List<CategoryResponse> categories() {
        return referenceData.listCategories();
    }

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryResponse createCategory(@Valid @RequestBody CategoryRequest body) {
        return referenceData.createCategory(body);
    }

    @PutMapping("/categories/{id}")
    public CategoryResponse updateCategory(@PathVariable Long id, @Valid @RequestBody CategoryRequest body) {
        return referenceData.updateCategory(id, body);
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable Long id) {
        referenceData.deleteCategory(id);
    }

    // ------------------------------------------------------------------ departments

    @GetMapping("/departments")
    public List<DepartmentResponse> departments() {
        return referenceData.listDepartments();
    }

    @PostMapping("/departments")
    @ResponseStatus(HttpStatus.CREATED)
    public DepartmentResponse createDepartment(@Valid @RequestBody DepartmentRequest body) {
        return referenceData.createDepartment(body);
    }

    @PutMapping("/departments/{id}")
    public DepartmentResponse updateDepartment(@PathVariable Long id, @Valid @RequestBody DepartmentRequest body) {
        return referenceData.updateDepartment(id, body);
    }

    @DeleteMapping("/departments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDepartment(@PathVariable Long id) {
        referenceData.deleteDepartment(id);
    }

    // ------------------------------------------------------------------ persons to meet

    @GetMapping("/persons-to-meet")
    public List<PersonResponse> persons() {
        return referenceData.listPersons();
    }

    @PostMapping("/persons-to-meet")
    @ResponseStatus(HttpStatus.CREATED)
    public PersonResponse createPerson(@Valid @RequestBody PersonRequest body) {
        return referenceData.createPerson(body);
    }

    @PutMapping("/persons-to-meet/{id}")
    public PersonResponse updatePerson(@PathVariable Long id, @Valid @RequestBody PersonRequest body) {
        return referenceData.updatePerson(id, body);
    }

    @DeleteMapping("/persons-to-meet/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePerson(@PathVariable Long id) {
        referenceData.deletePerson(id);
    }

    // ------------------------------------------------------------------ custody quick-add items

    @GetMapping("/custody-items")
    public List<CustodyItemResponse> custodyItems() {
        return referenceData.listCustodyItems();
    }

    @PostMapping("/custody-items")
    @ResponseStatus(HttpStatus.CREATED)
    public CustodyItemResponse createCustodyItem(@Valid @RequestBody CustodyItemRequest body) {
        return referenceData.createCustodyItem(body);
    }

    @PutMapping("/custody-items/{id}")
    public CustodyItemResponse updateCustodyItem(@PathVariable Long id, @Valid @RequestBody CustodyItemRequest body) {
        return referenceData.updateCustodyItem(id, body);
    }

    @DeleteMapping("/custody-items/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCustodyItem(@PathVariable Long id) {
        referenceData.deleteCustodyItem(id);
    }
}
