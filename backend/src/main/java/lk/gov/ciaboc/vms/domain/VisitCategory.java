package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "purposes_of_visit")
public class VisitCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "category_name", nullable = false, length = 120)
    private String categoryName;

    @Column(nullable = false)
    private boolean active = true;

    /** True for "Other": the receptionist must type the purpose manually. */
    @Column(name = "requires_details", nullable = false)
    private boolean requiresDetails;

    protected VisitCategory() {
    }

    public VisitCategory(String categoryName, boolean requiresDetails, boolean active) {
        this.categoryName = categoryName;
        this.requiresDetails = requiresDetails;
        this.active = active;
    }

    public Long getId() { return id; }
    public String getCategoryName() { return categoryName; }
    public boolean isRequiresDetails() { return requiresDetails; }
    public boolean isActive() { return active; }

    public void update(String categoryName, boolean requiresDetails, boolean active) {
        this.categoryName = categoryName;
        this.requiresDetails = requiresDetails;
        this.active = active;
    }
}
