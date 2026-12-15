package lk.gov.ciaboc.vms.service;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.CustodyStatus;
import lk.gov.ciaboc.vms.domain.Department;
import lk.gov.ciaboc.vms.domain.DeviceCustody;
import lk.gov.ciaboc.vms.domain.IdCardSide;
import lk.gov.ciaboc.vms.domain.PersonToMeet;
import lk.gov.ciaboc.vms.domain.VisitCategory;
import lk.gov.ciaboc.vms.domain.Visitor;
import lk.gov.ciaboc.vms.domain.VisitorCustodyStatus;
import lk.gov.ciaboc.vms.domain.VisitorStatus;
import lk.gov.ciaboc.vms.dto.CustodyDtos.CustodyItemRequest;
import lk.gov.ciaboc.vms.dto.CustodyDtos.CustodyResponse;
import lk.gov.ciaboc.vms.dto.PageResponse;
import lk.gov.ciaboc.vms.dto.VisitorDtos.ActiveVisit;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorDetailResponse;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorDetailsInput;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorLookupResponse;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorRegistrationRequest;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorSummaryResponse;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorUpdateRequest;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.exception.NotFoundException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.repository.DepartmentRepository;
import lk.gov.ciaboc.vms.repository.DeviceCustodyRepository;
import lk.gov.ciaboc.vms.repository.DeviceCustodyRepository.CustodyCounts;
import lk.gov.ciaboc.vms.repository.IdCardImageRepository;
import lk.gov.ciaboc.vms.service.IdCardImageService.DecodedImage;
import lk.gov.ciaboc.vms.repository.PersonToMeetRepository;
import lk.gov.ciaboc.vms.repository.VisitCategoryRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import lk.gov.ciaboc.vms.util.IdentificationNumbers;
import lk.gov.ciaboc.vms.util.PhoneNumbers;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/** Visitor registration, search, details and checkout. */
@Service
public class VisitorService {

    public static final int MAX_PAGE_SIZE = 100;

    /**
     * Most recent check-in first, whatever the status: checking a visitor out does not move their
     * row. The id breaks ties between identical check-in times so paging stays stable.
     */
    private static final Sort BY_CHECK_IN = Sort.by(Sort.Order.desc("checkInTime"), Sort.Order.desc("id"));

    private final VisitorRepository visitors;
    private final DeviceCustodyRepository custody;
    private final VisitCategoryRepository categories;
    private final DepartmentRepository departments;
    private final PersonToMeetRepository persons;
    private final AppUserRepository users;
    private final CustodyService custodyService;
    private final ReferenceNumberService references;
    private final AuditService audit;
    private final TimeService time;
    private final IdCardImageService idCardImages;
    private final IdCardImageRepository idCardImageRepository;

    public VisitorService(VisitorRepository visitors, DeviceCustodyRepository custody, VisitCategoryRepository categories,
                          DepartmentRepository departments, PersonToMeetRepository persons, AppUserRepository users,
                          CustodyService custodyService, ReferenceNumberService references, AuditService audit,
                          TimeService time, IdCardImageService idCardImages, IdCardImageRepository idCardImageRepository) {
        this.idCardImages = idCardImages;
        this.idCardImageRepository = idCardImageRepository;
        this.visitors = visitors;
        this.custody = custody;
        this.categories = categories;
        this.departments = departments;
        this.persons = persons;
        this.users = users;
        this.custodyService = custodyService;
        this.references = references;
        this.audit = audit;
        this.time = time;
    }

    // ------------------------------------------------------------------ registration

    /**
     * Registers a visitor (status INSIDE, check-in time = now) together with any items taken into
     * custody, in a single transaction.
     */
    @Transactional
    public VisitorDetailResponse register(VisitorRegistrationRequest request, AppUserPrincipal principal) {
        Map<String, String> errors = new LinkedHashMap<>();
        ResolvedDetails details = resolveDetails(request, null, errors);
        String identificationNumber = details.identificationNumber();

        // Date of birth is not entered in the UI: a NIC carries it, so it is decoded here. For a
        // passport the value sent (if any, e.g. from an earlier visit) is kept when plausible.
        LocalDate dateOfBirth = IdentificationNumbers.dateOfBirthFromNic(identificationNumber, time.today())
                .orElseGet(() -> request.dateOfBirth() != null
                        && !request.dateOfBirth().isBefore(time.today().minusYears(120))
                        ? request.dateOfBirth() : null);

        // Identity card images (optional): verified before anything is saved.
        DecodedImage idFront = null;
        DecodedImage idBack = null;
        try {
            idFront = IdCardImageService.decode(request.idCardFront());
        } catch (IllegalArgumentException ex) {
            errors.put("idCardFront", ex.getMessage());
        }
        try {
            idBack = IdCardImageService.decode(request.idCardBack());
        } catch (IllegalArgumentException ex) {
            errors.put("idCardBack", ex.getMessage());
        }

        if (!errors.isEmpty()) {
            throw new FieldValidationException(errors);
        }

        // Business rule: one active visit per person. The partial unique index
        // ux_visitor_one_active_visit closes the race between two simultaneous registrations.
        visitors.findFirstByIdentificationNumberAndStatus(identificationNumber, VisitorStatus.INSIDE)
                .ifPresent(active -> {
                    throw new BusinessRuleException(BusinessRuleException.ACTIVE_VISIT_EXISTS,
                            "This person is already inside the premises under visitor reference %s (checked in %s). "
                                    .formatted(active.getVisitorReference(), time.format(active.getCheckInTime()))
                                    + "Check them out before checking them in again.",
                            new ActiveVisit(active.getId(), active.getVisitorReference(), active.getCheckInTime()));
                });

        Instant now = time.now();
        AppUser receptionist = users.getReferenceById(principal.getId());
        Visitor visitor = visitors.saveAndFlush(new Visitor(
                references.next(ReferenceNumberService.VISITOR_PREFIX),
                clean(request.fullName()),
                identificationNumber,
                clean(request.address()),
                dateOfBirth,
                details.phone(),
                cleanEmail(request.email()),
                request.gender(),
                details.category(),
                details.categoryOther(),
                details.department(),
                details.departmentOther(),
                details.person(),
                details.personToMeetOther(),
                receptionist,
                now));

        List<CustodyItemRequest> items = request.custodyItems() == null ? List.of() : request.custodyItems();
        List<DeviceCustody> collected = items.stream()
                .map(item -> custodyService.collect(visitor, item.itemName(), item.itemDescription(), item.tokenNumber(), item.quantity(),
                        receptionist, now))
                .toList();

        Set<IdCardSide> sides = java.util.EnumSet.noneOf(IdCardSide.class);
        if (idFront != null) {
            idCardImages.store(visitor, IdCardSide.FRONT, idFront, receptionist, now);
            sides.add(IdCardSide.FRONT);
        }
        if (idBack != null) {
            idCardImages.store(visitor, IdCardSide.BACK, idBack, receptionist, now);
            sides.add(IdCardSide.BACK);
        }

        audit.record(AuditService.VISITOR_REGISTERED, "VISITOR", visitor.getVisitorReference(),
                "department=%s custodyItems=%d idCardImages=%d"
                        .formatted(visitor.getDepartmentDisplay(), collected.size(), sides.size()));
        return toDetail(visitor, collected, sides);
    }

    /**
     * Validates the personal and visit details and resolves the listed purpose, department and
     * person. Problems are added to {@code errors}. When editing ({@code current} is the record
     * being changed), a purpose, department or person that has since been deactivated is still
     * accepted if the record already uses it, so an unrelated correction is not refused.
     */
    private ResolvedDetails resolveDetails(VisitorDetailsInput input, Visitor current, Map<String, String> errors) {
        String identificationNumber = IdentificationNumbers.normalize(input.identificationNumber());
        if (!IdentificationNumbers.isValid(identificationNumber)) {
            errors.put("identificationNumber",
                    "Enter a valid NIC (e.g. 199012345678 or 901234567V) or passport number (5-20 letters/digits)");
        }
        String phone = PhoneNumbers.normalize(input.phoneNumber());
        if (!PhoneNumbers.isValid(phone)) {
            errors.put("phoneNumber", "Enter a valid phone number, e.g. 0771234567 or +94771234567");
        }

        // Purpose: a listed category; "Other" additionally requires the purpose to be typed.
        VisitCategory category = categories.findById(input.categoryId())
                .filter(c -> c.isActive() || (current != null && c.getId().equals(idOf(current.getCategory()))))
                .orElse(null);
        String categoryOther = null;
        if (category == null) {
            errors.put("categoryId", "Select a valid purpose of visit");
        } else if (category.isRequiresDetails()) {
            categoryOther = blankToNull(input.categoryOther());
            if (categoryOther == null) {
                errors.put("categoryOther", "Type the purpose of the visit");
            }
        }

        // Department (optional): a listed department, or one typed manually.
        Department department = null;
        String departmentOther = null;
        if (input.departmentId() != null) {
            department = departments.findById(input.departmentId())
                    .filter(d -> d.isActive() || (current != null && d.getId().equals(idOf(current.getDepartment()))))
                    .orElse(null);
            if (department == null) {
                errors.put("departmentId", "Select a valid department");
            }
        } else {
            departmentOther = blankToNull(input.departmentOther());
        }

        // Person to meet (optional): a listed person, or a name typed manually.
        PersonToMeet person = null;
        String personToMeetOther = null;
        if (input.personToMeetId() != null) {
            person = persons.findById(input.personToMeetId())
                    .filter(p -> p.isActive() || (current != null && p.getId().equals(idOf(current.getPersonToMeet()))))
                    .orElse(null);
            if (person == null) {
                errors.put("personToMeetId", "Select a valid person to meet");
            } else if (department != null && !person.getDepartment().getId().equals(department.getId())) {
                errors.put("personToMeetId", "The selected person does not belong to the selected department");
            } else if (department == null && departmentOther == null && !errors.containsKey("departmentId")) {
                department = person.getDepartment();   // a listed person implies their department
            }
        } else {
            personToMeetOther = blankToNull(input.personToMeetOther());
        }

        return new ResolvedDetails(identificationNumber, phone, category, categoryOther,
                department, departmentOther, person, personToMeetOther);
    }

    private record ResolvedDetails(String identificationNumber, String phone,
                                   VisitCategory category, String categoryOther,
                                   Department department, String departmentOther,
                                   PersonToMeet person, String personToMeetOther) {
    }

    // ------------------------------------------------------------------ editing

    /**
     * Corrects a visit's personal and visit details (a typing mistake, a new phone number, the
     * wrong department...), for visitors inside or already checked out. Reference, times, status,
     * custody items and identity card images are not changed. The row is locked, so an edit cannot
     * interleave with a checkout or a custody change. The audit log records which fields changed,
     * not their values (they are personal data).
     */
    @Transactional
    public VisitorDetailResponse update(Long id, VisitorUpdateRequest request) {
        Visitor visitor = visitors.findByIdForUpdate(id)
                .orElseThrow(() -> new NotFoundException("Visitor record not found. It may have been deleted."));

        Map<String, String> errors = new LinkedHashMap<>();
        ResolvedDetails d = resolveDetails(request, visitor, errors);
        if (!errors.isEmpty()) {
            throw new FieldValidationException(errors);
        }

        String identificationNumber = d.identificationNumber();
        boolean idChanged = !identificationNumber.equals(visitor.getIdentificationNumber());
        // One active visit per person: a visitor who is inside cannot take the number of someone
        // else who is inside. (The partial unique index ux_visitor_one_active_visit also enforces it.)
        if (idChanged && visitor.isInside()) {
            visitors.findFirstByIdentificationNumberAndStatus(identificationNumber, VisitorStatus.INSIDE)
                    .filter(other -> !other.getId().equals(visitor.getId()))
                    .ifPresent(active -> {
                        throw new BusinessRuleException(BusinessRuleException.ACTIVE_VISIT_EXISTS,
                                "Another visitor with this NIC / passport number is inside the premises under visitor reference %s."
                                        .formatted(active.getVisitorReference()),
                                new ActiveVisit(active.getId(), active.getVisitorReference(), active.getCheckInTime()));
                    });
        }
        // Decoded from a NIC; a passport visitor keeps the date on record unless the number changed.
        LocalDate dateOfBirth = IdentificationNumbers.dateOfBirthFromNic(identificationNumber, time.today())
                .orElse(idChanged ? null : visitor.getDateOfBirth());

        String fullName = clean(request.fullName());
        String address = clean(request.address());
        String email = cleanEmail(request.email());
        String departmentOther = d.department() == null ? d.departmentOther() : null;
        String personToMeetOther = d.person() == null ? d.personToMeetOther() : null;

        List<String> changed = new ArrayList<>();
        if (!fullName.equals(visitor.getFullName())) changed.add("fullName");
        if (idChanged) changed.add("identificationNumber");
        if (!address.equals(visitor.getAddress())) changed.add("address");
        if (!d.phone().equals(visitor.getPhoneNumber())) changed.add("phoneNumber");
        if (!Objects.equals(email, visitor.getEmail())) changed.add("email");
        if (request.gender() != visitor.getGender()) changed.add("gender");
        if (!d.category().getId().equals(idOf(visitor.getCategory()))
                || !Objects.equals(d.categoryOther(), visitor.getCategoryOther())) changed.add("purpose");
        if (!Objects.equals(idOf(d.department()), idOf(visitor.getDepartment()))
                || !Objects.equals(departmentOther, visitor.getDepartmentOther())) changed.add("department");
        if (!Objects.equals(idOf(d.person()), idOf(visitor.getPersonToMeet()))
                || !Objects.equals(personToMeetOther, visitor.getPersonToMeetOther())) changed.add("personToMeet");

        if (!changed.isEmpty()) {
            visitor.updateDetails(fullName, identificationNumber, address, dateOfBirth, d.phone(), email,
                    request.gender(), d.category(), d.categoryOther(), d.department(), departmentOther,
                    d.person(), personToMeetOther, time.now());
            visitors.flush();   // surfaces a unique-index conflict here, as a clear error
            audit.record(AuditService.VISITOR_UPDATED, "VISITOR", visitor.getVisitorReference(),
                    "changed=" + String.join(",", changed));
        }
        return toDetail(visitor, custody.findByVisitorIdOrderByCollectionTimeAscIdAsc(id),
                Set.copyOf(idCardImageRepository.findSidesByVisitorId(id)));
    }

    // ------------------------------------------------------------------ queries

    @Transactional(readOnly = true)
    public PageResponse<VisitorSummaryResponse> search(String query, LocalDate date, VisitorStatus status,
                                                       Long departmentId, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        int safePage = Math.max(page, 0);
        Page<Visitor> result = visitors.findAll(
                VisitorSpecifications.matching(query, date, status, departmentId, time),
                PageRequest.of(safePage, safeSize, BY_CHECK_IN));

        List<Long> ids = result.getContent().stream().map(Visitor::getId).toList();
        Map<Long, CustodyCounts> counts = ids.isEmpty() ? Map.of()
                : custody.countByVisitorIds(ids).stream()
                        .collect(Collectors.toMap(CustodyCounts::getVisitorId, Function.identity()));

        List<VisitorSummaryResponse> rows = result.getContent().stream().map(v -> {
            CustodyCounts c = counts.get(v.getId());
            long total = c == null ? 0 : c.getTotal();
            long pending = c == null || c.getPending() == null ? 0 : c.getPending();
            return new VisitorSummaryResponse(
                    v.getId(),
                    v.getVisitorReference(),
                    IdentificationNumbers.mask(v.getIdentificationNumber()),
                    v.getFullName(),
                    v.getDepartmentDisplay(),
                    v.getPersonToMeetDisplay(),
                    v.getCheckInTime(),
                    v.getCheckOutTime(),
                    v.getStatus(),
                    VisitorCustodyStatus.of(total, pending),
                    pending);
        }).toList();
        return PageResponse.of(result, rows);
    }

    /** Full, unmasked record. Each access is audited because it exposes personal data. */
    @Transactional
    public VisitorDetailResponse get(Long id) {
        Visitor visitor = visitors.findDetailedById(id).orElseThrow(() -> new NotFoundException("Visitor not found"));
        audit.record(AuditService.VISITOR_VIEWED, "VISITOR", visitor.getVisitorReference(), null);
        return toDetail(visitor, custody.findByVisitorIdOrderByCollectionTimeAscIdAsc(id), Set.copyOf(idCardImageRepository.findSidesByVisitorId(id)));
    }

    /**
     * Looks up an identification number while registering, returning the person's details from
     * their latest visit (so returning visitors need not be re-typed) and any active visit.
     */
    @Transactional
    public VisitorLookupResponse lookup(String rawIdentificationNumber) {
        String identificationNumber = IdentificationNumbers.normalize(rawIdentificationNumber);
        if (!IdentificationNumbers.isValid(identificationNumber)) {
            return VisitorLookupResponse.notFound();
        }
        return visitors.findFirstByIdentificationNumberOrderByCheckInTimeDesc(identificationNumber)
                .map(last -> {
                    ActiveVisit active = last.isInside()
                            ? new ActiveVisit(last.getId(), last.getVisitorReference(), last.getCheckInTime())
                            : null;
                    audit.record(AuditService.VISITOR_LOOKUP, "VISITOR", last.getVisitorReference(), null);
                    return new VisitorLookupResponse(true, last.getFullName(), last.getAddress(), last.getDateOfBirth(),
                            last.getPhoneNumber(), last.getEmail(), last.getGender(), last.getCheckInTime(), active);
                })
                .orElseGet(VisitorLookupResponse::notFound);
    }

    // ------------------------------------------------------------------ checkout

    /**
     * Checks a visitor out. Mandatory rule: refused while any custody item is PENDING_RELEASE.
     * The visitor row is locked (SELECT ... FOR UPDATE) for the whole transaction, so no custody
     * item can be added and no second checkout can run concurrently.
     */
    @Transactional
    public VisitorDetailResponse checkout(Long id, AppUserPrincipal principal) {
        Visitor visitor = visitors.findByIdForUpdate(id).orElseThrow(() -> new NotFoundException("Visitor not found"));

        if (!visitor.isInside()) {
            throw new BusinessRuleException(BusinessRuleException.ALREADY_CHECKED_OUT,
                    "Visitor %s was already checked out on %s."
                            .formatted(visitor.getVisitorReference(), time.format(visitor.getCheckOutTime())));
        }

        List<DeviceCustody> pending = custody.findByVisitorIdAndStatusOrderByIdAsc(id, CustodyStatus.PENDING_RELEASE);
        if (!pending.isEmpty()) {
            String items = pending.stream()
                    .map(c -> c.getItemName() + (c.getQuantity() > 1 ? " x" + c.getQuantity() : ""))
                    .collect(Collectors.joining(", "));
            audit.recordIndependently(principal.getUsername(), AuditService.CHECKOUT_BLOCKED, "VISITOR",
                    visitor.getVisitorReference(), "pendingItems=" + pending.size());
            throw new BusinessRuleException(BusinessRuleException.CUSTODY_PENDING_RELEASE,
                    "Checkout blocked: %d item%s still held in custody (%s). Return %s to the visitor and record the release before checking out."
                            .formatted(pending.size(), pending.size() == 1 ? " is" : "s are", items,
                                    pending.size() == 1 ? "it" : "them"),
                    pending.stream().map(CustodyResponse::from).toList());
        }

        visitor.checkOut(time.now(), users.getReferenceById(principal.getId()));
        audit.record(AuditService.VISITOR_CHECKED_OUT, "VISITOR", visitor.getVisitorReference(), null);
        return toDetail(visitor, custody.findByVisitorIdOrderByCollectionTimeAscIdAsc(id), Set.copyOf(idCardImageRepository.findSidesByVisitorId(id)));
    }

    // ------------------------------------------------------------------ mapping

    private static VisitorDetailResponse toDetail(Visitor v, List<DeviceCustody> items, Set<IdCardSide> idCardSides) {
        long pending = items.stream().filter(DeviceCustody::isPending).count();
        return new VisitorDetailResponse(
                v.getId(),
                v.getVisitorReference(),
                v.getFullName(),
                v.getIdentificationNumber(),
                v.getAddress(),
                v.getDateOfBirth(),
                v.getPhoneNumber(),
                v.getEmail(),
                v.getGender(),
                v.getCategory().getId(),
                v.getCategory().getCategoryName(),
                v.getPurposeDisplay(),
                v.getDepartment() == null ? null : v.getDepartment().getId(),
                v.getDepartmentDisplay(),
                v.getPersonToMeet() == null ? null : v.getPersonToMeet().getId(),
                v.getPersonToMeetDisplay(),
                v.getPersonToMeet() == null ? null : v.getPersonToMeet().getDesignation(),
                v.getCheckInTime(),
                v.getCheckOutTime(),
                v.getStatus(),
                VisitorCustodyStatus.of(items.size(), pending),
                v.getCreatedBy().getFullName(),
                v.getCheckedOutBy() == null ? null : v.getCheckedOutBy().getFullName(),
                items.stream().map(CustodyResponse::from).toList(),
                idCardSides.contains(IdCardSide.FRONT),
                idCardSides.contains(IdCardSide.BACK));
    }

    private static String clean(String value) {
        return value == null ? null : value.trim().replaceAll("\\s+", " ");
    }

    private static String blankToNull(String value) {
        return StringUtils.hasText(value) ? clean(value) : null;
    }

    private static String cleanEmail(String value) {
        return StringUtils.hasText(value) ? value.trim().toLowerCase(Locale.ROOT) : null;
    }

    private static Long idOf(VisitCategory category) {
        return category == null ? null : category.getId();
    }

    private static Long idOf(Department department) {
        return department == null ? null : department.getId();
    }

    private static Long idOf(PersonToMeet person) {
        return person == null ? null : person.getId();
    }
}
