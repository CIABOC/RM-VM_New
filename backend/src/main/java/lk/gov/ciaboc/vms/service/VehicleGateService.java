package lk.gov.ciaboc.vms.service;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import lk.gov.ciaboc.vms.domain.CompanyVehicle;
import lk.gov.ciaboc.vms.domain.GateEntry;
import lk.gov.ciaboc.vms.domain.GateEntryStatus;
import lk.gov.ciaboc.vms.dto.PageResponse;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.CompanyVehicleResponse;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.GateCheckInRequest;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.GateDashboard;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.GateEntryResponse;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.exception.NotFoundException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.repository.CompanyVehicleRepository;
import lk.gov.ciaboc.vms.repository.GateEntryRepository;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import lk.gov.ciaboc.vms.util.RegistrationNumbers;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The vehicle gate log: vehicles coming in through the gate are checked in, and checked out when they
 * leave. The time and the officer are recorded by the server. A vehicle cannot be checked in again
 * while it is inside (service check + partial unique index ux_gate_entry_one_inside), nor checked out
 * twice (row lock).
 */
@Service
@Transactional
public class VehicleGateService {

    static final String ENTITY = "VEHICLE";
    public static final int MAX_PAGE_SIZE = 100;
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Order.desc("checkInTime"), Sort.Order.desc("id"));

    private final GateEntryRepository entries;
    private final CompanyVehicleRepository vehicles;
    private final AppUserRepository users;
    private final ReferenceNumberService references;
    private final AuditService audit;
    private final TimeService time;

    public VehicleGateService(GateEntryRepository entries, CompanyVehicleRepository vehicles, AppUserRepository users,
                              ReferenceNumberService references, AuditService audit, TimeService time) {
        this.entries = entries;
        this.vehicles = vehicles;
        this.users = users;
        this.references = references;
        this.audit = audit;
        this.time = time;
    }

    /** Active company vehicles, for the check-in dropdown. */
    @Transactional(readOnly = true)
    public List<CompanyVehicleResponse> companyVehicles() {
        return vehicles.findByActiveTrueOrderByRegistrationNumberAsc().stream().map(CompanyVehicleAdminService::toResponse).toList();
    }

    public GateEntryResponse checkIn(GateCheckInRequest request, AppUserPrincipal principal) {
        CompanyVehicle company;
        String plate;
        if (request.companyVehicleId() != null) {
            company = vehicles.findById(request.companyVehicleId()).filter(CompanyVehicle::isActive)
                    .orElseThrow(() -> new FieldValidationException("companyVehicleId", "Select a company vehicle from the list"));
            plate = company.getRegistrationNumber();
        } else {
            if (request.registrationNumber() == null || request.registrationNumber().isBlank()) {
                throw new FieldValidationException("registrationNumber", "Select a company vehicle or enter the number plate");
            }
            plate = CompanyVehicleAdminService.plate(request.registrationNumber());
            // A company vehicle typed by hand is still recorded as that company vehicle.
            company = vehicles.findByRegistrationKey(RegistrationNumbers.key(plate)).orElse(null);
            if (company != null) {
                plate = company.getRegistrationNumber();
            }
        }
        String key = RegistrationNumbers.key(plate);

        GateEntry inside = entries.findFirstByRegistrationKeyAndStatus(key, GateEntryStatus.INSIDE).orElse(null);
        if (inside != null) {
            audit.recordIndependently(principal.getUsername(), AuditService.VEHICLE_GATE_BLOCKED, ENTITY, plate,
                    "operation=CHECK_IN alreadyInside=" + inside.getEntryReference());
            throw new BusinessRuleException(BusinessRuleException.VEHICLE_ALREADY_INSIDE,
                    "%s is already inside (checked in %s). Check it out before checking it in again."
                            .formatted(plate, time.format(inside.getCheckInTime())));
        }

        GateEntry entry = entries.saveAndFlush(new GateEntry(
                references.next(ReferenceNumberService.VEHICLE_ENTRY_PREFIX), company, plate, key,
                CompanyVehicleAdminService.blankToNull(request.note()), users.getReferenceById(principal.getId()), time.now()));
        audit.record(AuditService.VEHICLE_CHECKED_IN, ENTITY, plate,
                "entry=%s companyVehicle=%s".formatted(entry.getEntryReference(), company != null));
        return get(entry.getId());
    }

    public GateEntryResponse checkOut(Long id, AppUserPrincipal principal) {
        GateEntry entry = entries.findByIdForUpdate(id).orElseThrow(() -> new NotFoundException("Gate record not found."));
        if (!entry.isInside()) {
            audit.recordIndependently(principal.getUsername(), AuditService.VEHICLE_GATE_BLOCKED, ENTITY,
                    entry.getRegistrationNumber(), "operation=CHECK_OUT entry=%s alreadyCheckedOut=true".formatted(entry.getEntryReference()));
            throw new BusinessRuleException(BusinessRuleException.VEHICLE_ALREADY_CHECKED_OUT,
                    "%s was already checked out at %s.".formatted(entry.getRegistrationNumber(), time.format(entry.getCheckOutTime())));
        }
        entry.checkOut(users.getReferenceById(principal.getId()), time.now());
        entries.flush();
        audit.record(AuditService.VEHICLE_CHECKED_OUT, ENTITY, entry.getRegistrationNumber(), "entry=" + entry.getEntryReference());
        return get(id);
    }

    @Transactional(readOnly = true)
    public GateEntryResponse get(Long id) {
        return entries.findDetailedById(id).map(VehicleGateService::toResponse)
                .orElseThrow(() -> new NotFoundException("Gate record not found."));
    }

    /** Vehicles inside now, latest arrival first. */
    @Transactional(readOnly = true)
    public List<GateEntryResponse> inside() {
        return entries.findByStatusOrderByCheckInTimeDescIdDesc(GateEntryStatus.INSIDE).stream()
                .map(VehicleGateService::toResponse).toList();
    }

    /** Gate history, latest check-in first. */
    @Transactional(readOnly = true)
    public PageResponse<GateEntryResponse> history(GateEntrySpecifications.Filter filter, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        Page<GateEntry> result = entries.findAll(GateEntrySpecifications.matching(filter, time),
                PageRequest.of(Math.max(page, 0), safeSize, NEWEST_FIRST));
        return PageResponse.of(result, result.getContent().stream().map(VehicleGateService::toResponse).toList());
    }

    @Transactional(readOnly = true)
    public GateDashboard dashboard() {
        LocalDate today = time.today();
        Instant startOfToday = time.startOf(today);
        long inside = entries.countByStatus(GateEntryStatus.INSIDE);
        long companyInside = entries.countByStatusAndCompanyVehicleIsNotNull(GateEntryStatus.INSIDE);
        return new GateDashboard(
                today,
                time.now(),
                inside,
                companyInside,
                inside - companyInside,
                entries.countByCheckInTimeGreaterThanEqual(startOfToday),
                entries.countByCheckOutTimeGreaterThanEqual(startOfToday),
                inside(),
                entries.findTop8ByOrderByCheckInTimeDescIdDesc().stream().map(VehicleGateService::toResponse).toList(),
                entries.findTop8ByStatusOrderByCheckOutTimeDescIdDesc(GateEntryStatus.CHECKED_OUT).stream()
                        .map(VehicleGateService::toResponse).toList());
    }

    static GateEntryResponse toResponse(GateEntry e) {
        CompanyVehicle company = e.getCompanyVehicle();
        return new GateEntryResponse(
                e.getId(),
                e.getEntryReference(),
                company == null ? null : company.getId(),
                company != null,
                e.getRegistrationNumber(),
                company == null ? null : company.getDescription(),
                e.getNote(),
                e.getCheckInTime(),
                e.getCheckedInBy().getFullName(),
                e.getCheckOutTime(),
                e.getCheckedOutBy() == null ? null : e.getCheckedOutBy().getFullName(),
                e.getStatus());
    }
}
