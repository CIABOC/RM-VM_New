package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "device_custody")
public class DeviceCustody {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "custody_reference", nullable = false, unique = true, length = 20, updatable = false)
    private String custodyReference;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visitor_id", nullable = false, updatable = false)
    private Visitor visitor;

    @Column(name = "item_name", nullable = false, length = 100)
    private String itemName;

    @Column(name = "item_description", length = 300)
    private String itemDescription;

    /** Token number issued at reception for this item (entered manually, optional). */
    @Column(name = "token_number", length = 20)
    private String tokenNumber;

    @Column(nullable = false)
    private int quantity;

    @Column(name = "collection_time", nullable = false, updatable = false)
    private Instant collectionTime;

    @Column(name = "release_time")
    private Instant releaseTime;

    @Enumerated(EnumType.STRING)
    @Column(name = "custody_status", nullable = false, length = 20)
    private CustodyStatus status;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "collected_by", nullable = false, updatable = false)
    private AppUser collectedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "released_by")
    private AppUser releasedBy;

    @Version
    private long version;

    protected DeviceCustody() {
    }

    public DeviceCustody(String custodyReference, Visitor visitor, String itemName, String itemDescription, String tokenNumber,
                         int quantity, AppUser collectedBy, Instant now) {
        this.custodyReference = custodyReference;
        this.visitor = visitor;
        this.itemName = itemName;
        this.itemDescription = itemDescription;
        this.tokenNumber = tokenNumber;
        this.quantity = quantity;
        this.collectedBy = collectedBy;
        this.collectionTime = now;
        this.status = CustodyStatus.PENDING_RELEASE;
    }

    public void release(Instant now, AppUser by) {
        if (status != CustodyStatus.PENDING_RELEASE) {
            throw new IllegalStateException("Custody " + custodyReference + " is already released");
        }
        this.status = CustodyStatus.RELEASED;
        this.releaseTime = now;
        this.releasedBy = by;
    }

    public boolean isPending() {
        return status == CustodyStatus.PENDING_RELEASE;
    }

    public Long getId() { return id; }
    public String getCustodyReference() { return custodyReference; }
    public Visitor getVisitor() { return visitor; }
    public String getItemName() { return itemName; }
    public String getItemDescription() { return itemDescription; }
    public String getTokenNumber() { return tokenNumber; }
    public int getQuantity() { return quantity; }
    public Instant getCollectionTime() { return collectionTime; }
    public Instant getReleaseTime() { return releaseTime; }
    public CustodyStatus getStatus() { return status; }
    public AppUser getCollectedBy() { return collectedBy; }
    public AppUser getReleasedBy() { return releasedBy; }
}
