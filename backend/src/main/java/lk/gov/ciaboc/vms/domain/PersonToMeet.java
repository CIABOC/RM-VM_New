package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "persons_to_meet")
public class PersonToMeet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    @Column(length = 120)
    private String designation;

    @Column(nullable = false)
    private boolean active = true;

    protected PersonToMeet() {
    }

    public PersonToMeet(String fullName, Department department, String designation, boolean active) {
        this.fullName = fullName;
        this.department = department;
        this.designation = designation;
        this.active = active;
    }

    public Long getId() { return id; }
    public String getFullName() { return fullName; }
    public Department getDepartment() { return department; }
    public String getDesignation() { return designation; }
    public boolean isActive() { return active; }

    public void update(String fullName, Department department, String designation, boolean active) {
        this.fullName = fullName;
        this.department = department;
        this.designation = designation;
        this.active = active;
    }
}
