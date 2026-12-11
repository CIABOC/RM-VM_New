package lk.gov.ciaboc.vms.web;

import jakarta.validation.Valid;
import lk.gov.ciaboc.vms.dto.AdminDtos.VisitorDeleteRequest;
import lk.gov.ciaboc.vms.service.VisitorAdminService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** Visit record maintenance. Restricted to administrators in SecurityConfig (/api/admin/**). */
@RestController
@RequestMapping("/api/admin/visitors")
public class AdminVisitorController {

    private final VisitorAdminService visitorAdmin;

    public AdminVisitorController(VisitorAdminService visitorAdmin) {
        this.visitorAdmin = visitorAdmin;
    }

    /** Permanently deletes a visit with its custody records and ID card images. The reason is audited. */
    @DeleteMapping("/{id:\\d+}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @Valid @RequestBody VisitorDeleteRequest body) {
        visitorAdmin.delete(id, body.reason());
    }
}
