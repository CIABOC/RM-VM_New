package lk.gov.ciaboc.vms.service;

import lk.gov.ciaboc.vms.domain.CustodyStatus;
import lk.gov.ciaboc.vms.domain.Visitor;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.exception.NotFoundException;
import lk.gov.ciaboc.vms.repository.DeviceCustodyRepository;
import lk.gov.ciaboc.vms.repository.IdCardImageRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import lk.gov.ciaboc.vms.util.IdentificationNumbers;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Administrator-only maintenance of visit records.
 * <p>
 * Deleting a visit removes it permanently together with its custody records and identity card
 * images. It is refused while the visitor still has devices held at reception (they must be
 * returned first, or the institution loses track of them). The audit log keeps a summary of the
 * deleted record, who deleted it and why; the audit log itself is never deleted.
 */
@Service
public class VisitorAdminService {

    private final VisitorRepository visitors;
    private final DeviceCustodyRepository custody;
    private final IdCardImageRepository idCardImages;
    private final AuditService audit;

    public VisitorAdminService(VisitorRepository visitors, DeviceCustodyRepository custody,
                               IdCardImageRepository idCardImages, AuditService audit) {
        this.visitors = visitors;
        this.custody = custody;
        this.idCardImages = idCardImages;
        this.audit = audit;
    }

    @Transactional
    public void delete(Long visitorId, String reason) {
        String cleanReason = reason == null ? "" : reason.trim().replaceAll("\\s+", " ");
        if (cleanReason.isEmpty()) {
            throw new FieldValidationException("reason", "Give the reason for deleting this record");
        }
        // Row lock: no checkout or custody change can run for this visitor while it is deleted.
        Visitor visitor = visitors.findByIdForUpdate(visitorId)
                .orElseThrow(() -> new NotFoundException("Visitor record not found. It may already have been deleted."));

        long pending = custody.countByVisitorIdAndStatus(visitorId, CustodyStatus.PENDING_RELEASE);
        if (pending > 0) {
            throw new BusinessRuleException(BusinessRuleException.CUSTODY_PENDING_RELEASE,
                    "%d item(s) of this visitor are still held at reception. Reception must return them before the record can be deleted."
                            .formatted(pending));
        }

        long custodyItems = custody.countByVisitorId(visitorId);
        int images = idCardImages.deleteAllByVisitorId(visitorId);
        custody.deleteAllByVisitorId(visitorId);
        visitors.delete(visitor);
        visitors.flush();

        audit.record(AuditService.VISITOR_DELETED, "VISITOR", String.valueOf(visitorId),
                "reference=%s name=%s id=%s status=%s checkIn=%s custodyItems=%d idCardImages=%d reason=%s".formatted(
                        visitor.getVisitorReference(), visitor.getFullName(),
                        IdentificationNumbers.mask(visitor.getIdentificationNumber()), visitor.getStatus(),
                        visitor.getCheckInTime(), custodyItems, images, cleanReason));
    }
}
