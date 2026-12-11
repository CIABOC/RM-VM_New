package lk.gov.ciaboc.vms.service;

import java.time.Instant;
import java.util.List;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.DeviceCustody;
import lk.gov.ciaboc.vms.domain.Visitor;
import lk.gov.ciaboc.vms.dto.CustodyDtos.CustodyCreateRequest;
import lk.gov.ciaboc.vms.dto.CustodyDtos.CustodyResponse;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.NotFoundException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.repository.DeviceCustodyRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/** Collection and release of visitors' devices and belongings. */
@Service
public class CustodyService {

    private final DeviceCustodyRepository custody;
    private final VisitorRepository visitors;
    private final AppUserRepository users;
    private final ReferenceNumberService references;
    private final AuditService audit;
    private final TimeService time;

    public CustodyService(DeviceCustodyRepository custody, VisitorRepository visitors, AppUserRepository users,
                          ReferenceNumberService references, AuditService audit, TimeService time) {
        this.custody = custody;
        this.visitors = visitors;
        this.users = users;
        this.references = references;
        this.audit = audit;
        this.time = time;
    }

    /** Creates a PENDING_RELEASE record. Runs inside the caller's (registration) transaction. */
    @Transactional(propagation = Propagation.MANDATORY)
    public DeviceCustody collect(Visitor visitor, String itemName, String itemDescription, String tokenNumber, int quantity,
                                 AppUser collectedBy, Instant now) {
        String reference = references.next(ReferenceNumberService.CUSTODY_PREFIX);
        DeviceCustody record = custody.save(new DeviceCustody(reference, visitor, clean(itemName),
                blankToNull(itemDescription), blankToNull(tokenNumber), quantity, collectedBy, now));
        audit.record(AuditService.CUSTODY_COLLECTED, "DEVICE_CUSTODY", reference,
                "visitor=%s item=%s quantity=%d".formatted(visitor.getVisitorReference(), record.getItemName(), quantity));
        return record;
    }

    /** Takes an additional item into custody from a visitor who is already inside. */
    @Transactional
    public CustodyResponse add(CustodyCreateRequest request, AppUserPrincipal principal) {
        // Lock the visitor row so the item cannot be added while a checkout is completing.
        Visitor visitor = visitors.findByIdForUpdate(request.visitorId())
                .orElseThrow(() -> new NotFoundException("Visitor not found"));
        if (!visitor.isInside()) {
            throw new BusinessRuleException(BusinessRuleException.VISITOR_NOT_INSIDE,
                    "Items can only be taken into custody from a visitor who is inside the premises. "
                            + visitor.getVisitorReference() + " has already checked out.");
        }
        DeviceCustody record = collect(visitor, request.itemName(), request.itemDescription(), request.tokenNumber(), request.quantity(),
                users.getReferenceById(principal.getId()), time.now());
        return CustodyResponse.from(record);
    }

    @Transactional(readOnly = true)
    public List<CustodyResponse> listForVisitor(Long visitorId) {
        if (!visitors.existsById(visitorId)) {
            throw new NotFoundException("Visitor not found");
        }
        return custody.findByVisitorIdOrderByCollectionTimeAscIdAsc(visitorId).stream()
                .map(CustodyResponse::from)
                .toList();
    }

    /** Records that an item was handed back, with the time and the responsible receptionist. */
    @Transactional
    public CustodyResponse release(Long custodyId, AppUserPrincipal principal) {
        DeviceCustody record = custody.findByIdForUpdate(custodyId)
                .orElseThrow(() -> new NotFoundException("Custody record not found"));
        if (!record.isPending()) {
            throw new BusinessRuleException(BusinessRuleException.CUSTODY_ALREADY_RELEASED,
                    "Custody item %s was already released on %s."
                            .formatted(record.getCustodyReference(), time.format(record.getReleaseTime())));
        }
        record.release(time.now(), users.getReferenceById(principal.getId()));
        audit.record(AuditService.CUSTODY_RELEASED, "DEVICE_CUSTODY", record.getCustodyReference(),
                "visitor=%s item=%s".formatted(record.getVisitor().getVisitorReference(), record.getItemName()));
        return CustodyResponse.from(record);
    }

    private static String clean(String value) {
        return value == null ? null : value.trim().replaceAll("\\s+", " ");
    }

    private static String blankToNull(String value) {
        return StringUtils.hasText(value) ? clean(value) : null;
    }
}
