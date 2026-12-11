package lk.gov.ciaboc.vms.service;

import java.util.List;
import lk.gov.ciaboc.vms.domain.CustodyItemPreset;
import lk.gov.ciaboc.vms.domain.Department;
import lk.gov.ciaboc.vms.domain.PersonToMeet;
import lk.gov.ciaboc.vms.domain.VisitCategory;
import lk.gov.ciaboc.vms.dto.AdminDtos.CategoryRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.CategoryResponse;
import lk.gov.ciaboc.vms.dto.AdminDtos.CustodyItemRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.CustodyItemResponse;
import lk.gov.ciaboc.vms.dto.AdminDtos.DepartmentRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.DepartmentResponse;
import lk.gov.ciaboc.vms.dto.AdminDtos.PersonRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.PersonResponse;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.exception.NotFoundException;
import lk.gov.ciaboc.vms.repository.CustodyItemPresetRepository;
import lk.gov.ciaboc.vms.repository.DepartmentRepository;
import lk.gov.ciaboc.vms.repository.PersonToMeetRepository;
import lk.gov.ciaboc.vms.repository.VisitCategoryRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Maintenance of the registration form's reference data: purposes of visit, departments, persons
 * to meet and the custody "Quick add" items. Inactive rows disappear from the registration form
 * but stay attached to past visits. A row that past visits (or officers) still reference can only
 * be deactivated, never deleted.
 */
@Service
@Transactional
public class ReferenceDataAdminService {

    private static final String CATEGORY = "VISIT_CATEGORY";
    private static final String DEPARTMENT = "DEPARTMENT";
    private static final String PERSON = "PERSON_TO_MEET";
    private static final String CUSTODY_ITEM = "CUSTODY_ITEM_PRESET";

    private final VisitCategoryRepository categories;
    private final DepartmentRepository departments;
    private final PersonToMeetRepository persons;
    private final CustodyItemPresetRepository custodyItems;
    private final VisitorRepository visitors;
    private final AuditService audit;

    public ReferenceDataAdminService(VisitCategoryRepository categories, DepartmentRepository departments,
                                     PersonToMeetRepository persons, CustodyItemPresetRepository custodyItems,
                                     VisitorRepository visitors, AuditService audit) {
        this.categories = categories;
        this.departments = departments;
        this.persons = persons;
        this.custodyItems = custodyItems;
        this.visitors = visitors;
        this.audit = audit;
    }

    // ------------------------------------------------------------------ purposes of visit

    @Transactional(readOnly = true)
    public List<CategoryResponse> listCategories() {
        return categories.findAllByOrderByRequiresDetailsAscIdAsc().stream().map(ReferenceDataAdminService::toResponse).toList();
    }

    public CategoryResponse createCategory(CategoryRequest request) {
        String name = normalize(request.categoryName());
        if (categories.existsByCategoryNameIgnoreCase(name)) {
            throw new FieldValidationException("categoryName", "This purpose already exists");
        }
        VisitCategory category = categories.save(new VisitCategory(name, request.requiresDetails(), activeOrDefault(request.active())));
        audit.record(AuditService.REFERENCE_DATA_CREATED, CATEGORY, String.valueOf(category.getId()), describe(category));
        return toResponse(category);
    }

    public CategoryResponse updateCategory(Long id, CategoryRequest request) {
        VisitCategory category = categories.findById(id).orElseThrow(() -> new NotFoundException("Purpose of visit not found."));
        String name = normalize(request.categoryName());
        if (categories.existsByCategoryNameIgnoreCaseAndIdNot(name, id)) {
            throw new FieldValidationException("categoryName", "This purpose already exists");
        }
        String before = describe(category);
        category.update(name, request.requiresDetails(), activeOrDefault(request.active()));
        audit.record(AuditService.REFERENCE_DATA_UPDATED, CATEGORY, String.valueOf(id), changes(before, describe(category)));
        return toResponse(category);
    }

    public void deleteCategory(Long id) {
        VisitCategory category = categories.findById(id).orElseThrow(() -> new NotFoundException("Purpose of visit not found."));
        if (visitors.existsByCategoryId(id)) {
            throw inUse("This purpose is recorded on past visits");
        }
        categories.delete(category);
        audit.record(AuditService.REFERENCE_DATA_DELETED, CATEGORY, String.valueOf(id), describe(category));
    }

    // ------------------------------------------------------------------ departments

    @Transactional(readOnly = true)
    public List<DepartmentResponse> listDepartments() {
        return departments.findAllByOrderByDepartmentNameAsc().stream().map(ReferenceDataAdminService::toResponse).toList();
    }

    public DepartmentResponse createDepartment(DepartmentRequest request) {
        String name = normalize(request.departmentName());
        if (departments.existsByDepartmentNameIgnoreCase(name)) {
            throw new FieldValidationException("departmentName", "This department already exists");
        }
        Department department = departments.save(new Department(name, activeOrDefault(request.active())));
        audit.record(AuditService.REFERENCE_DATA_CREATED, DEPARTMENT, String.valueOf(department.getId()), describe(department));
        return toResponse(department);
    }

    public DepartmentResponse updateDepartment(Long id, DepartmentRequest request) {
        Department department = findDepartment(id);
        String name = normalize(request.departmentName());
        if (departments.existsByDepartmentNameIgnoreCaseAndIdNot(name, id)) {
            throw new FieldValidationException("departmentName", "This department already exists");
        }
        String before = describe(department);
        department.update(name, activeOrDefault(request.active()));
        audit.record(AuditService.REFERENCE_DATA_UPDATED, DEPARTMENT, String.valueOf(id), changes(before, describe(department)));
        return toResponse(department);
    }

    public void deleteDepartment(Long id) {
        Department department = findDepartment(id);
        if (visitors.existsByDepartmentId(id)) {
            throw inUse("This department is recorded on past visits");
        }
        if (persons.existsByDepartmentId(id)) {
            throw new BusinessRuleException(BusinessRuleException.IN_USE,
                    "Officers are listed under this department. Move or delete them first, or deactivate the department instead.");
        }
        departments.delete(department);
        audit.record(AuditService.REFERENCE_DATA_DELETED, DEPARTMENT, String.valueOf(id), describe(department));
    }

    // ------------------------------------------------------------------ persons to meet

    @Transactional(readOnly = true)
    public List<PersonResponse> listPersons() {
        return persons.findAllByOrderByFullNameAsc().stream().map(ReferenceDataAdminService::toResponse).toList();
    }

    public PersonResponse createPerson(PersonRequest request) {
        Department department = departmentForPerson(request.departmentId());
        PersonToMeet person = persons.save(new PersonToMeet(normalize(request.fullName()), department,
                blankToNull(request.designation()), activeOrDefault(request.active())));
        audit.record(AuditService.REFERENCE_DATA_CREATED, PERSON, String.valueOf(person.getId()), describe(person));
        return toResponse(person);
    }

    public PersonResponse updatePerson(Long id, PersonRequest request) {
        PersonToMeet person = persons.findById(id).orElseThrow(() -> new NotFoundException("Person to meet not found."));
        Department department = departmentForPerson(request.departmentId());
        String before = describe(person);
        person.update(normalize(request.fullName()), department, blankToNull(request.designation()), activeOrDefault(request.active()));
        audit.record(AuditService.REFERENCE_DATA_UPDATED, PERSON, String.valueOf(id), changes(before, describe(person)));
        return toResponse(person);
    }

    public void deletePerson(Long id) {
        PersonToMeet person = persons.findById(id).orElseThrow(() -> new NotFoundException("Person to meet not found."));
        if (visitors.existsByPersonToMeetId(id)) {
            throw inUse("This person is recorded on past visits");
        }
        String description = describe(person);
        persons.delete(person);
        audit.record(AuditService.REFERENCE_DATA_DELETED, PERSON, String.valueOf(id), description);
    }

    // ------------------------------------------------------------------ custody quick-add items

    @Transactional(readOnly = true)
    public List<CustodyItemResponse> listCustodyItems() {
        return custodyItems.findAllByOrderByIdAsc().stream().map(ReferenceDataAdminService::toResponse).toList();
    }

    public CustodyItemResponse createCustodyItem(CustodyItemRequest request) {
        String name = normalize(request.itemName());
        if (custodyItems.existsByItemNameIgnoreCase(name)) {
            throw new FieldValidationException("itemName", "This item already exists");
        }
        CustodyItemPreset item = custodyItems.save(new CustodyItemPreset(name, activeOrDefault(request.active())));
        audit.record(AuditService.REFERENCE_DATA_CREATED, CUSTODY_ITEM, String.valueOf(item.getId()), describe(item));
        return toResponse(item);
    }

    public CustodyItemResponse updateCustodyItem(Long id, CustodyItemRequest request) {
        CustodyItemPreset item = custodyItems.findById(id).orElseThrow(() -> new NotFoundException("Custody item not found."));
        String name = normalize(request.itemName());
        if (custodyItems.existsByItemNameIgnoreCaseAndIdNot(name, id)) {
            throw new FieldValidationException("itemName", "This item already exists");
        }
        String before = describe(item);
        item.update(name, activeOrDefault(request.active()));
        audit.record(AuditService.REFERENCE_DATA_UPDATED, CUSTODY_ITEM, String.valueOf(id), changes(before, describe(item)));
        return toResponse(item);
    }

    /** Quick-add items are suggestions only (custody records keep the name as text), so they can always be deleted. */
    public void deleteCustodyItem(Long id) {
        CustodyItemPreset item = custodyItems.findById(id).orElseThrow(() -> new NotFoundException("Custody item not found."));
        custodyItems.delete(item);
        audit.record(AuditService.REFERENCE_DATA_DELETED, CUSTODY_ITEM, String.valueOf(id), describe(item));
    }

    // ------------------------------------------------------------------ helpers

    private Department findDepartment(Long id) {
        return departments.findById(id).orElseThrow(() -> new NotFoundException("Department not found."));
    }

    private Department departmentForPerson(Long departmentId) {
        return departments.findById(departmentId)
                .orElseThrow(() -> new FieldValidationException("departmentId", "Select a valid department"));
    }

    private static BusinessRuleException inUse(String reason) {
        return new BusinessRuleException(BusinessRuleException.IN_USE,
                reason + " and cannot be deleted. Deactivate it instead to hide it from the check-in form.");
    }

    private static boolean activeOrDefault(Boolean active) {
        return active == null || active;
    }

    private static String normalize(String value) {
        return value.trim().replaceAll("\\s+", " ");
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : normalize(value);
    }

    private static String changes(String before, String after) {
        return "before[%s] after[%s]".formatted(before, after);
    }

    private static String describe(VisitCategory c) {
        return "name=%s requiresDetails=%s active=%s".formatted(c.getCategoryName(), c.isRequiresDetails(), c.isActive());
    }

    private static String describe(Department d) {
        return "name=%s active=%s".formatted(d.getDepartmentName(), d.isActive());
    }

    private static String describe(PersonToMeet p) {
        return "name=%s designation=%s departmentId=%s active=%s"
                .formatted(p.getFullName(), p.getDesignation(), p.getDepartment().getId(), p.isActive());
    }

    private static String describe(CustodyItemPreset i) {
        return "name=%s active=%s".formatted(i.getItemName(), i.isActive());
    }

    private static CategoryResponse toResponse(VisitCategory c) {
        return new CategoryResponse(c.getId(), c.getCategoryName(), c.isRequiresDetails(), c.isActive());
    }

    private static DepartmentResponse toResponse(Department d) {
        return new DepartmentResponse(d.getId(), d.getDepartmentName(), d.isActive());
    }

    private static PersonResponse toResponse(PersonToMeet p) {
        Department d = p.getDepartment();
        return new PersonResponse(p.getId(), p.getFullName(), p.getDesignation(), d.getId(), d.getDepartmentName(),
                d.isActive(), p.isActive());
    }

    private static CustodyItemResponse toResponse(CustodyItemPreset i) {
        return new CustodyItemResponse(i.getId(), i.getItemName(), i.isActive());
    }
}
