package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;
import java.time.Instant;

/** Photo of one side of a visitor's identity card. Sensitive: only served through an audited endpoint. */
@Entity
@Table(name = "visitor_id_card_image")
public class IdCardImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visitor_id", nullable = false, updatable = false)
    private Visitor visitor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 5, updatable = false)
    private IdCardSide side;

    @Column(name = "content_type", nullable = false, length = 30, updatable = false)
    private String contentType;

    @Column(name = "size_bytes", nullable = false, updatable = false)
    private int sizeBytes;

    @Column(name = "image_data", nullable = false, updatable = false)
    private byte[] imageData;

    @Column(name = "uploaded_at", nullable = false, updatable = false)
    private Instant uploadedAt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "uploaded_by", nullable = false, updatable = false)
    private AppUser uploadedBy;

    protected IdCardImage() {
    }

    public IdCardImage(Visitor visitor, IdCardSide side, String contentType, byte[] imageData,
                       AppUser uploadedBy, Instant now) {
        this.visitor = visitor;
        this.side = side;
        this.contentType = contentType;
        this.imageData = imageData;
        this.sizeBytes = imageData.length;
        this.uploadedBy = uploadedBy;
        this.uploadedAt = now;
    }

    public Long getId() { return id; }
    public Visitor getVisitor() { return visitor; }
    public IdCardSide getSide() { return side; }
    public String getContentType() { return contentType; }
    public int getSizeBytes() { return sizeBytes; }
    public byte[] getImageData() { return imageData; }
    public Instant getUploadedAt() { return uploadedAt; }
}
