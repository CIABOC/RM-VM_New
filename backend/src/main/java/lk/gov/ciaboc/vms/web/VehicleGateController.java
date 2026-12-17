package lk.gov.ciaboc.vms.web;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import lk.gov.ciaboc.vms.domain.GateEntryStatus;
import lk.gov.ciaboc.vms.dto.PageResponse;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.CompanyVehicleResponse;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.GateCheckInRequest;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.GateDashboard;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.GateEntryResponse;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import lk.gov.ciaboc.vms.service.GateEntrySpecifications.Filter;
import lk.gov.ciaboc.vms.service.GateEntrySpecifications.VehicleType;
import lk.gov.ciaboc.vms.service.VehicleGateService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Vehicle gate log for vehicle managers and administrators (SecurityConfig): vehicles coming in are
 * checked in, vehicles going out are checked out. The company vehicle list itself is maintained by
 * administrators under /api/admin/company-vehicles.
 */
@RestController
@RequestMapping("/api/vehicles")
public class VehicleGateController {

    private final VehicleGateService gate;

    public VehicleGateController(VehicleGateService gate) {
        this.gate = gate;
    }

    /** Active company vehicles for the check-in dropdown. */
    @GetMapping("/company-vehicles")
    public List<CompanyVehicleResponse> companyVehicles() {
        return gate.companyVehicles();
    }

    @GetMapping("/gate/dashboard")
    public GateDashboard dashboard() {
        return gate.dashboard();
    }

    /** Vehicles inside the premises now. */
    @GetMapping("/gate/inside")
    public List<GateEntryResponse> inside() {
        return gate.inside();
    }

    /** History, latest check-in first. {@code q}: number plate, reference or note. */
    @GetMapping("/gate/entries")
    public PageResponse<GateEntryResponse> history(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) GateEntryStatus status,
            @RequestParam(required = false) VehicleType type,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return gate.history(new Filter(q, from, to, status, type), page, size);
    }

    @GetMapping("/gate/entries/{id:\\d+}")
    public GateEntryResponse entry(@PathVariable Long id) {
        return gate.get(id);
    }

    /** A vehicle comes in through the gate. */
    @PostMapping("/gate/check-in")
    @ResponseStatus(HttpStatus.CREATED)
    public GateEntryResponse checkIn(@Valid @RequestBody GateCheckInRequest body, @AuthenticationPrincipal AppUserPrincipal principal) {
        return gate.checkIn(body, principal);
    }

    /** The vehicle leaves through the gate. */
    @PostMapping("/gate/entries/{id:\\d+}/check-out")
    public GateEntryResponse checkOut(@PathVariable Long id, @AuthenticationPrincipal AppUserPrincipal principal) {
        return gate.checkOut(id, principal);
    }
}
