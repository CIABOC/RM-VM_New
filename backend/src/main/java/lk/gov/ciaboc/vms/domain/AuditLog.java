package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;
import java.time.Instant;

/** Append-only audit trail entry. */
@Entity
@Table(name = "audit_log")
public class AuditLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "event_time", nullable = false, updatable = false)
    private Instant eventTime;

    @Column(length = 50, updatable = false)
    private String username;

    @Column(nullable = false, length = 50, updatable = false)
    private String action;

    @Column(name = "entity_type", length = 50, updatable = false)
    private String entityType;

    @Column(name = "entity_id", length = 50, updatable = false)
    private String entityId;

    @Column(length = 1000, updatable = false)
    private String details;

    @Column(name = "ip_address", length = 45, updatable = false)
    private String ipAddress;

    protected AuditLog() {
    }

    public AuditLog(Instant eventTime, String username, String action, String entityType, String entityId,
                    String details, String ipAddress) {
        this.eventTime = eventTime;
        this.username = username;
        this.action = action;
        this.entityType = entityType;
        this.entityId = entityId;
        this.details = details;
        this.ipAddress = ipAddress;
    }

    public Long getId() { return id; }
    public Instant getEventTime() { return eventTime; }
    public String getUsername() { return username; }
    public String getAction() { return action; }
    public String getEntityType() { return entityType; }
    public String getEntityId() { return entityId; }
    public String getDetails() { return details; }
    public String getIpAddress() { return ipAddress; }
}
