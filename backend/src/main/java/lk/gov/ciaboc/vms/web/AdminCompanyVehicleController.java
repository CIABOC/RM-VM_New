package lk.gov.ciaboc.vms.web;

import jakarta.validation.Valid;
import java.util.List;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.CompanyVehicleRequest;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.CompanyVehicleResponse;
import lk.gov.ciaboc.vms.service.CompanyVehicleAdminService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The company vehicles offered in the gate check-in dropdown. Administrators only (/api/admin/**). */
@RestController
@RequestMapping("/api/admin/company-vehicles")
public class AdminCompanyVehicleController {

    private final CompanyVehicleAdminService vehicles;

    public AdminCompanyVehicleController(CompanyVehicleAdminService vehicles) {
        this.vehicles = vehicles;
    }

    /** Every company vehicle, including inactive ones. */
    @GetMapping
    public List<CompanyVehicleResponse> list() {
        return vehicles.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CompanyVehicleResponse create(@Valid @RequestBody CompanyVehicleRequest body) {
        return vehicles.create(body);
    }

    @PutMapping("/{id:\\d+}")
    public CompanyVehicleResponse update(@PathVariable Long id, @Valid @RequestBody CompanyVehicleRequest body) {
        return vehicles.update(id, body);
    }

    /** Refused (409 IN_USE) once the vehicle has gate records: deactivate it instead. */
    @DeleteMapping("/{id:\\d+}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        vehicles.delete(id);
    }
}
