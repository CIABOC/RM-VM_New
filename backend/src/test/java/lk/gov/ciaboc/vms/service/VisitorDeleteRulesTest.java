package lk.gov.ciaboc.vms.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import lk.gov.ciaboc.vms.domain.CustodyStatus;
import lk.gov.ciaboc.vms.domain.Visitor;
import lk.gov.ciaboc.vms.domain.VisitorStatus;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.exception.NotFoundException;
import lk.gov.ciaboc.vms.repository.DeviceCustodyRepository;
import lk.gov.ciaboc.vms.repository.IdCardImageRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

/** Administrators may delete a visit record, but never while devices are still held, and always with a reason. */
@ExtendWith(MockitoExtension.class)
class VisitorDeleteRulesTest {

    @Mock VisitorRepository visitors;
    @Mock DeviceCustodyRepository custody;
    @Mock IdCardImageRepository idCardImages;
    @Mock AuditService audit;
    @InjectMocks VisitorAdminService service;

    private Visitor visitor() {
        Visitor v = mock(Visitor.class);
        when(v.getVisitorReference()).thenReturn("VIS-20261207-0001");
        when(v.getFullName()).thenReturn("Test Visitor");
        when(v.getIdentificationNumber()).thenReturn("199012345678");
        when(v.getStatus()).thenReturn(VisitorStatus.CHECKED_OUT);
        return v;
    }

    @Test
    void deletesVisitWithItsCustodyAndImagesAndAuditsTheReason() {
        Visitor v = visitor();
        when(visitors.findByIdForUpdate(5L)).thenReturn(Optional.of(v));
        when(custody.countByVisitorIdAndStatus(5L, CustodyStatus.PENDING_RELEASE)).thenReturn(0L);
        when(custody.countByVisitorId(5L)).thenReturn(2L);
        when(idCardImages.deleteAllByVisitorId(5L)).thenReturn(1);

        service.delete(5L, "  Duplicate   registration ");

        verify(idCardImages).deleteAllByVisitorId(5L);
        verify(custody).deleteAllByVisitorId(5L);
        verify(visitors).delete(v);
        verify(audit).record(eq(AuditService.VISITOR_DELETED), eq("VISITOR"), eq("5"), argThat(details ->
                details.contains("reference=VIS-20261207-0001")
                        && details.contains("reason=Duplicate registration")
                        && details.contains("id=19*******678")          // NIC is masked in the audit log
                        && details.contains("custodyItems=2")
                        && details.contains("idCardImages=1")));
    }

    @Test
    void refusedWhileDevicesAreStillHeld() {
        Visitor v = mock(Visitor.class);
        when(visitors.findByIdForUpdate(5L)).thenReturn(Optional.of(v));
        when(custody.countByVisitorIdAndStatus(5L, CustodyStatus.PENDING_RELEASE)).thenReturn(1L);

        assertThatThrownBy(() -> service.delete(5L, "Mistake"))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.CUSTODY_PENDING_RELEASE);
        verify(visitors, never()).delete(v);
        verify(custody, never()).deleteAllByVisitorId(anyLong());
    }

    @Test
    void reasonIsRequired() {
        assertThatThrownBy(() -> service.delete(5L, "   ")).isInstanceOf(FieldValidationException.class);
        verify(visitors, never()).findByIdForUpdate(anyLong());
    }

    @Test
    void missingRecordIsReported() {
        when(visitors.findByIdForUpdate(9L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.delete(9L, "Mistake")).isInstanceOf(NotFoundException.class);
        verify(audit, never()).record(anyString(), anyString(), anyString(), anyString());
    }
}
