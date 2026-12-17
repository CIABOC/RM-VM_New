package lk.gov.ciaboc.vms.service;

import java.util.List;
import lk.gov.ciaboc.vms.domain.CompanyVehicle;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.CompanyVehicleRequest;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.CompanyVehicleResponse;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.exception.NotFoundException;
import lk.gov.ciaboc.vms.repository.CompanyVehicleRepository;
import lk.gov.ciaboc.vms.repository.GateEntryRepository;
import lk.gov.ciaboc.vms.util.RegistrationNumbers;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The company vehicle list behind the gate check-in dropdown. Administrators only (/api/admin/**).
 * A vehicle with gate records cannot be deleted; deactivate it to hide it from the dropdown.
 */
@Service
@Transactional
public class CompanyVehicleAdminService {

    static final String ENTITY = "COMPANY_VEHICLE";

    private final CompanyVehicleRepository vehicles;
    private final GateEntryRepository entries;
    private final AuditService audit;
    private final TimeService time;

    public CompanyVehicleAdminService(CompanyVehicleRepository vehicles, GateEntryRepository entries, AuditService audit,
                                      TimeService time) {
        this.vehicles = vehicles;
        this.entries = entries;
        this.audit = audit;
        this.time = time;
    }

    @Transactional(readOnly = true)
    public List<CompanyVehicleResponse> list() {
        return vehicles.findAllByOrderByRegistrationNumberAsc().stream().map(CompanyVehicleAdminService::toResponse).toList();
    }

    public CompanyVehicleResponse create(CompanyVehicleRequest request) {
        String plate = plate(request.registrationNumber());
        String key = RegistrationNumbers.key(plate);
        if (vehicles.existsByRegistrationKey(key)) {
            throw new FieldValidationException("registrationNumber", "This company vehicle is already in the list");
        }
        CompanyVehicle vehicle = vehicles.saveAndFlush(
                new CompanyVehicle(plate, key, blankToNull(request.description()), activeOrDefault(request.active()), time.now()));
        audit.record(AuditService.REFERENCE_DATA_CREATED, ENTITY, plate, describe(vehicle));
        return toResponse(vehicle);
    }

    public CompanyVehicleResponse update(Long id, CompanyVehicleRequest request) {
        CompanyVehicle vehicle = find(id);
        String plate = plate(request.registrationNumber());
        String key = RegistrationNumbers.key(plate);
        if (vehicles.existsByRegistrationKeyAndIdNot(key, id)) {
            throw new FieldValidationException("registrationNumber", "This company vehicle is already in the list");
        }
        String before = describe(vehicle);
        vehicle.update(plate, key, blankToNull(request.description()), activeOrDefault(request.active()), time.now());
        vehicles.flush();
        String after = describe(vehicle);
        if (!after.equals(before)) {
            audit.record(AuditService.REFERENCE_DATA_UPDATED, ENTITY, plate, "%s -> %s".formatted(before, after));
        }
        return toResponse(vehicle);
    }

    public void delete(Long id) {
        CompanyVehicle vehicle = find(id);
        if (entries.existsByCompanyVehicleId(id)) {
            throw new BusinessRuleException(BusinessRuleException.IN_USE,
                    "This vehicle has gate records, so it cannot be deleted. Turn off \"Active\" to hide it from the dropdown.");
        }
        vehicles.delete(vehicle);
        audit.record(AuditService.REFERENCE_DATA_DELETED, ENTITY, vehicle.getRegistrationNumber(), describe(vehicle));
    }

    private CompanyVehicle find(Long id) {
        return vehicles.findById(id).orElseThrow(() -> new NotFoundException("Company vehicle not found."));
    }

    /** Normalised number plate, or a field error. */
    static String plate(String raw) {
        String plate = RegistrationNumbers.normalize(raw);
        if (!RegistrationNumbers.isValid(plate)) {
            throw new FieldValidationException("registrationNumber", "Use letters, digits, spaces and hyphens, e.g. WP CAB-1234");
        }
        return plate;
    }

    static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim().replaceAll("\\s+", " ");
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static boolean activeOrDefault(Boolean active) {
        return active == null || active;
    }

    private static String describe(CompanyVehicle v) {
        return "plate=%s description=%s active=%s".formatted(v.getRegistrationNumber(), v.getDescription(), v.isActive());
    }

    static CompanyVehicleResponse toResponse(CompanyVehicle v) {
        return new CompanyVehicleResponse(v.getId(), v.getRegistrationNumber(), v.getDescription(), v.isActive());
    }
}
