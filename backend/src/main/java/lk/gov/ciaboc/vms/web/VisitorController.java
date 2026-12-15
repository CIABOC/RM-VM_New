package lk.gov.ciaboc.vms.web;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.Locale;
import lk.gov.ciaboc.vms.domain.IdCardImage;
import lk.gov.ciaboc.vms.domain.IdCardSide;
import lk.gov.ciaboc.vms.domain.VisitorStatus;
import lk.gov.ciaboc.vms.dto.PageResponse;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorDetailResponse;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorLookupResponse;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorRegistrationRequest;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorSummaryResponse;
import lk.gov.ciaboc.vms.dto.VisitorDtos.VisitorUpdateRequest;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import lk.gov.ciaboc.vms.service.IdCardImageService;
import lk.gov.ciaboc.vms.service.VisitorService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/visitors")
public class VisitorController {

    private final VisitorService visitors;
    private final IdCardImageService idCardImages;

    public VisitorController(VisitorService visitors, IdCardImageService idCardImages) {
        this.visitors = visitors;
        this.idCardImages = idCardImages;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public VisitorDetailResponse register(@Valid @RequestBody VisitorRegistrationRequest request,
                                          @AuthenticationPrincipal AppUserPrincipal principal) {
        return visitors.register(request, principal);
    }

    /** Paged visitor list with optional filters, most recent check-in first. */
    @GetMapping
    public PageResponse<VisitorSummaryResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) VisitorStatus status,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return visitors.search(q, date, status, departmentId, page, size);
    }

    /** Search by visitor name or NIC / passport number (same filters as the list). */
    @GetMapping("/search")
    public PageResponse<VisitorSummaryResponse> search(
            @RequestParam String q,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) VisitorStatus status,
            @RequestParam(required = false) Long departmentId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return visitors.search(q, date, status, departmentId, page, size);
    }

    /** Pre-fills the registration form for returning visitors and flags an active visit. */
    @GetMapping("/lookup")
    public VisitorLookupResponse lookup(@RequestParam String identificationNumber) {
        return visitors.lookup(identificationNumber);
    }

    @GetMapping("/{id:\\d+}")
    public VisitorDetailResponse get(@PathVariable Long id) {
        return visitors.get(id);
    }

    /** Identity card image (side = front | back). Not cached anywhere; each access is audited. */
    @GetMapping("/{id:\\d+}/id-card/{side:front|back}")
    public ResponseEntity<byte[]> idCardImage(@PathVariable Long id, @PathVariable String side) {
        IdCardImage image = idCardImages.get(id, IdCardSide.valueOf(side.toUpperCase(Locale.ROOT)));
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(image.getContentType()))
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .body(image.getImageData());
    }

    /** Corrects the personal and visit details of a visit (receptionists and administrators). */
    @PutMapping("/{id:\\d+}")
    public VisitorDetailResponse update(@PathVariable Long id, @Valid @RequestBody VisitorUpdateRequest request) {
        return visitors.update(id, request);
    }

    @PostMapping("/{id:\\d+}/checkout")
    public VisitorDetailResponse checkout(@PathVariable Long id, @AuthenticationPrincipal AppUserPrincipal principal) {
        return visitors.checkout(id, principal);
    }
}
