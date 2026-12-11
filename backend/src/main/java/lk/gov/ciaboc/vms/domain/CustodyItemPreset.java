package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;

/** A "Quick add" suggestion in the device custody section. Custody records store the name as text. */
@Entity
@Table(name = "custody_items")
public class CustodyItemPreset {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "item_name", nullable = false, length = 100)
    private String itemName;

    @Column(nullable = false)
    private boolean active = true;

    protected CustodyItemPreset() {
    }

    public CustodyItemPreset(String itemName, boolean active) {
        this.itemName = itemName;
        this.active = active;
    }

    public Long getId() { return id; }
    public String getItemName() { return itemName; }
    public boolean isActive() { return active; }

    public void update(String itemName, boolean active) {
        this.itemName = itemName;
        this.active = active;
    }
}
