package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "departments")
public class Department {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "department_name", nullable = false, length = 120)
    private String departmentName;

    @Column(nullable = false)
    private boolean active = true;

    protected Department() {
    }

    public Department(String departmentName, boolean active) {
        this.departmentName = departmentName;
        this.active = active;
    }

    public Long getId() { return id; }
    public String getDepartmentName() { return departmentName; }
    public boolean isActive() { return active; }

    public void update(String departmentName, boolean active) {
        this.departmentName = departmentName;
        this.active = active;
    }
}
