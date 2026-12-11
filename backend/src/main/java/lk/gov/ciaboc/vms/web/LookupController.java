package lk.gov.ciaboc.vms.web;

import java.util.List;
import lk.gov.ciaboc.vms.dto.LookupDtos.CategoryResponse;
import lk.gov.ciaboc.vms.dto.LookupDtos.CustodyItemPresetResponse;
import lk.gov.ciaboc.vms.dto.LookupDtos.DepartmentResponse;
import lk.gov.ciaboc.vms.dto.LookupDtos.PersonToMeetResponse;
import lk.gov.ciaboc.vms.service.LookupService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class LookupController {

    private final LookupService lookups;

    public LookupController(LookupService lookups) {
        this.lookups = lookups;
    }

    @GetMapping("/departments")
    public List<DepartmentResponse> departments() {
        return lookups.departments();
    }

    @GetMapping("/categories")
    public List<CategoryResponse> categories() {
        return lookups.categories();
    }

    @GetMapping("/persons-to-meet")
    public List<PersonToMeetResponse> personsToMeet(@RequestParam(required = false) Long departmentId) {
        return lookups.personsToMeet(departmentId);
    }

    @GetMapping("/custody-items")
    public List<CustodyItemPresetResponse> custodyItemPresets() {
        return lookups.custodyItemPresets();
    }
}
