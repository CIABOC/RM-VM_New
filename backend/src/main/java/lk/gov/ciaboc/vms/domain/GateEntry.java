package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * One visit of a vehicle through the gate: checked in when it comes in, checked out when it leaves.
 * Times and officers come from the server; a record is never edited afterwards.
 */
@Entity
@Table(name = "gate_entry")
public class GateEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "entry_reference", nullable = false, unique = true, length = 20, updatable = false)
    private String entryReference;

    /** Null for a vehicle that is not a company vehicle. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "company_vehicle_id", updatable = false)
    private CompanyVehicle companyVehicle;

    @Column(name = "registration_number", nullable = false, length = 20, updatable = false)
    private String registrationNumber;

    @Column(name = "registration_key", nullable = false, length = 20, updatable = false)
    private String registrationKey;

    @Column(length = 300, updatable = false)
    private String note;

    @Column(name = "check_in_time", nullable = false, updatable = false)
    private Instant checkInTime;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "checked_in_by", nullable = false, updatable = false)
    private AppUser checkedInBy;

    @Column(name = "check_out_time")
    private Instant checkOutTime;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "checked_out_by")
    private AppUser checkedOutBy;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private GateEntryStatus status;

    @Version
    private long version;

    protected GateEntry() {
    }

    public GateEntry(String entryReference, CompanyVehicle companyVehicle, String registrationNumber, String registrationKey,
                     String note, AppUser checkedInBy, Instant now) {
        this.entryReference = entryReference;
        this.companyVehicle = companyVehicle;
        this.registrationNumber = registrationNumber;
        this.registrationKey = registrationKey;
        this.note = note;
        this.checkedInBy = checkedInBy;
        this.checkInTime = now;
        this.status = GateEntryStatus.INSIDE;
    }

    /** The vehicle leaves through the gate. Callers check {@link #isInside()} first. */
    public void checkOut(AppUser by, Instant now) {
        if (!isInside()) {
            throw new IllegalStateException("Vehicle " + registrationNumber + " has already been checked out");
        }
        this.status = GateEntryStatus.CHECKED_OUT;
        this.checkOutTime = now;
        this.checkedOutBy = by;
    }

    public boolean isInside() {
        return status == GateEntryStatus.INSIDE;
    }

    public Long getId() { return id; }
    public String getEntryReference() { return entryReference; }
    public CompanyVehicle getCompanyVehicle() { return companyVehicle; }
    public String getRegistrationNumber() { return registrationNumber; }
    public String getRegistrationKey() { return registrationKey; }
    public String getNote() { return note; }
    public Instant getCheckInTime() { return checkInTime; }
    public AppUser getCheckedInBy() { return checkedInBy; }
    public Instant getCheckOutTime() { return checkOutTime; }
    public AppUser getCheckedOutBy() { return checkedOutBy; }
    public GateEntryStatus getStatus() { return status; }
}
