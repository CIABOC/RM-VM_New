package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

/**
 * One visit to CIABOC premises. A person who returns later gets a new row and a new reference;
 * history is never deleted.
 */
@Entity
@Table(name = "visitor")
public class Visitor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "visitor_reference", nullable = false, unique = true, length = 20, updatable = false)
    private String visitorReference;

    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;

    @Column(name = "identification_number", nullable = false, length = 20)
    private String identificationNumber;

    @Column(nullable = false, length = 300)
    private String address;

    /** Decoded from the NIC; null for passport visitors. */
    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Column(name = "phone_number", nullable = false, length = 20)
    private String phoneNumber;

    @Column(length = 150)
    private String email;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Gender gender;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private VisitCategory category;

    /** Purpose typed manually when the category is "Other". */
    @Column(name = "category_other", length = 150)
    private String categoryOther;

    /** Optional. Either a listed department or {@link #departmentOther}, never both. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(name = "department_other", length = 150)
    private String departmentOther;

    /** Optional. Either a listed person or {@link #personToMeetOther}, never both. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "person_to_meet_id")
    private PersonToMeet personToMeet;

    @Column(name = "person_to_meet_other", length = 150)
    private String personToMeetOther;

    @Column(name = "check_in_time", nullable = false, updatable = false)
    private Instant checkInTime;

    @Column(name = "check_out_time")
    private Instant checkOutTime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private VisitorStatus status;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "created_by", nullable = false, updatable = false)
    private AppUser createdBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "checked_out_by")
    private AppUser checkedOutBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected Visitor() {
    }

    public Visitor(String visitorReference, String fullName, String identificationNumber, String address,
                   LocalDate dateOfBirth, String phoneNumber, String email, Gender gender,
                   VisitCategory category, String categoryOther,
                   Department department, String departmentOther,
                   PersonToMeet personToMeet, String personToMeetOther,
                   AppUser createdBy, Instant now) {
        this.visitorReference = visitorReference;
        this.fullName = fullName;
        this.identificationNumber = identificationNumber;
        this.address = address;
        this.dateOfBirth = dateOfBirth;
        this.phoneNumber = phoneNumber;
        this.email = email;
        this.gender = gender;
        this.category = category;
        this.categoryOther = categoryOther;
        this.department = department;
        this.departmentOther = department == null ? departmentOther : null;
        this.personToMeet = personToMeet;
        this.personToMeetOther = personToMeet == null ? personToMeetOther : null;
        this.createdBy = createdBy;
        this.checkInTime = now;
        this.status = VisitorStatus.INSIDE;
        this.createdAt = now;
        this.updatedAt = now;
    }

    /**
     * Corrects the personal and visit details. Reference, times, status and the receptionists who
     * checked the visitor in / out never change. Callers validate the values; see VisitorService#update.
     */
    public void updateDetails(String fullName, String identificationNumber, String address,
                              LocalDate dateOfBirth, String phoneNumber, String email, Gender gender,
                              VisitCategory category, String categoryOther,
                              Department department, String departmentOther,
                              PersonToMeet personToMeet, String personToMeetOther, Instant now) {
        this.fullName = fullName;
        this.identificationNumber = identificationNumber;
        this.address = address;
        this.dateOfBirth = dateOfBirth;
        this.phoneNumber = phoneNumber;
        this.email = email;
        this.gender = gender;
        this.category = category;
        this.categoryOther = categoryOther;
        this.department = department;
        this.departmentOther = department == null ? departmentOther : null;
        this.personToMeet = personToMeet;
        this.personToMeetOther = personToMeet == null ? personToMeetOther : null;
        this.updatedAt = now;
    }

    /** Callers must have verified that no custody item is pending; see VisitorService#checkout. */
    public void checkOut(Instant now, AppUser by) {
        if (status != VisitorStatus.INSIDE) {
            throw new IllegalStateException("Visitor " + visitorReference + " is not inside");
        }
        this.status = VisitorStatus.CHECKED_OUT;
        this.checkOutTime = now;
        this.checkedOutBy = by;
        this.updatedAt = now;
    }

    public boolean isInside() {
        return status == VisitorStatus.INSIDE;
    }

    public Long getId() { return id; }
    public String getVisitorReference() { return visitorReference; }
    public String getFullName() { return fullName; }
    public String getIdentificationNumber() { return identificationNumber; }
    public String getAddress() { return address; }
    public LocalDate getDateOfBirth() { return dateOfBirth; }
    public String getPhoneNumber() { return phoneNumber; }
    public String getEmail() { return email; }
    public Gender getGender() { return gender; }
    public VisitCategory getCategory() { return category; }
    public String getCategoryOther() { return categoryOther; }
    public Department getDepartment() { return department; }
    public String getDepartmentOther() { return departmentOther; }
    public PersonToMeet getPersonToMeet() { return personToMeet; }
    public String getPersonToMeetOther() { return personToMeetOther; }

    /** Purpose as shown to staff: the typed purpose for "Other", otherwise the category name. */
    public String getPurposeDisplay() {
        return categoryOther != null ? categoryOther : category.getCategoryName();
    }

    /** Listed department name, the typed department, or null when none was given. */
    public String getDepartmentDisplay() {
        return department != null ? department.getDepartmentName() : departmentOther;
    }

    /** Listed person, the typed name, or null when none was given. */
    public String getPersonToMeetDisplay() {
        return personToMeet != null ? personToMeet.getFullName() : personToMeetOther;
    }
    public Instant getCheckInTime() { return checkInTime; }
    public Instant getCheckOutTime() { return checkOutTime; }
    public VisitorStatus getStatus() { return status; }
    public AppUser getCreatedBy() { return createdBy; }
    public AppUser getCheckedOutBy() { return checkedOutBy; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
