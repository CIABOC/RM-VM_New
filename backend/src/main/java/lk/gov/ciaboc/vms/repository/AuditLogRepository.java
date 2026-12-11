package lk.gov.ciaboc.vms.repository;

import lk.gov.ciaboc.vms.domain.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {
}
