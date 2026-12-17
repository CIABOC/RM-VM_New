package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;
import java.time.Instant;

/** A company vehicle offered in the gate check-in dropdown. Maintained by administrators. */
@Entity
@Table(name = "company_vehicle")
public class CompanyVehicle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "registration_number", nullable = false, length = 20)
    private String registrationNumber;

    /** Letters and digits only, upper case: the unique key of the number plate. */
    @Column(name = "registration_key", nullable = false, length = 20)
    private String registrationKey;

    @Column(length = 100)
    private String description;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected CompanyVehicle() {
    }

    public CompanyVehicle(String registrationNumber, String registrationKey, String description, boolean active, Instant now) {
        this.registrationNumber = registrationNumber;
        this.registrationKey = registrationKey;
        this.description = description;
        this.active = active;
        this.createdAt = now;
    }

    public void update(String registrationNumber, String registrationKey, String description, boolean active, Instant now) {
        this.registrationNumber = registrationNumber;
        this.registrationKey = registrationKey;
        this.description = description;
        this.active = active;
        this.updatedAt = now;
    }

    public Long getId() { return id; }
    public String getRegistrationNumber() { return registrationNumber; }
    public String getRegistrationKey() { return registrationKey; }
    public String getDescription() { return description; }
    public boolean isActive() { return active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
