package lk.gov.ciaboc.vms.web;

import jakarta.validation.Valid;
import java.util.List;
import lk.gov.ciaboc.vms.dto.CustodyDtos.CustodyCreateRequest;
import lk.gov.ciaboc.vms.dto.CustodyDtos.CustodyResponse;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import lk.gov.ciaboc.vms.service.CustodyService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/custody")
public class CustodyController {

    private final CustodyService custody;

    public CustodyController(CustodyService custody) {
        this.custody = custody;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CustodyResponse create(@Valid @RequestBody CustodyCreateRequest request,
                                  @AuthenticationPrincipal AppUserPrincipal principal) {
        return custody.add(request, principal);
    }

    @GetMapping("/visitor/{visitorId:\\d+}")
    public List<CustodyResponse> forVisitor(@PathVariable Long visitorId) {
        return custody.listForVisitor(visitorId);
    }

    @PostMapping("/{id:\\d+}/release")
    public CustodyResponse release(@PathVariable Long id, @AuthenticationPrincipal AppUserPrincipal principal) {
        return custody.release(id, principal);
    }
}
