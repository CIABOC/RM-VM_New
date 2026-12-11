package lk.gov.ciaboc.vms.service;

import java.time.Instant;
import java.util.Base64;
import java.util.Locale;
import java.util.Set;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.IdCardImage;
import lk.gov.ciaboc.vms.domain.IdCardSide;
import lk.gov.ciaboc.vms.domain.Visitor;
import lk.gov.ciaboc.vms.dto.VisitorDtos.ImageUpload;
import lk.gov.ciaboc.vms.exception.NotFoundException;
import lk.gov.ciaboc.vms.repository.IdCardImageRepository;
import lk.gov.ciaboc.vms.repository.VisitorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Photos of the visitor's identity card (front / back). */
@Service
public class IdCardImageService {

    public static final int MAX_BYTES = 3 * 1024 * 1024;
    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/png", "image/webp");

    private final IdCardImageRepository images;
    private final VisitorRepository visitors;
    private final AuditService audit;

    public IdCardImageService(IdCardImageRepository images, VisitorRepository visitors, AuditService audit) {
        this.images = images;
        this.visitors = visitors;
        this.audit = audit;
    }

    /** A decoded, verified image ready to store. */
    public record DecodedImage(String contentType, byte[] data) {
    }

    /**
     * Decodes and verifies an uploaded image. The declared type must be allowed AND match the
     * file's actual signature, so arbitrary files cannot be stored as "images".
     *
     * @return the decoded image, or null when nothing was uploaded
     * @throws IllegalArgumentException with a receptionist-facing message when the image is invalid
     */
    public static DecodedImage decode(ImageUpload upload) {
        if (upload == null || upload.data() == null || upload.data().isBlank()) {
            return null;
        }
        String declared = upload.contentType() == null ? "" : upload.contentType().trim().toLowerCase(Locale.ROOT);
        if (!ALLOWED_TYPES.contains(declared)) {
            throw new IllegalArgumentException("Use a JPEG, PNG or WebP image");
        }
        String base64 = upload.data().trim();
        int comma = base64.indexOf(',');
        if (base64.startsWith("data:") && comma > 0) {
            base64 = base64.substring(comma + 1);   // tolerate a data URL
        }
        if (base64.length() > (MAX_BYTES / 3 + 1) * 4 + 4) {
            throw new IllegalArgumentException("The image is too large (maximum 3 MB)");
        }
        byte[] data;
        try {
            data = Base64.getDecoder().decode(base64);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("The image could not be read. Capture or upload it again");
        }
        if (data.length == 0 || data.length > MAX_BYTES) {
            throw new IllegalArgumentException("The image is too large (maximum 3 MB)");
        }
        if (!declared.equals(detectType(data))) {
            throw new IllegalArgumentException("The file is not a valid image. Capture or upload it again");
        }
        return new DecodedImage(declared, data);
    }

    /** Identifies JPEG / PNG / WebP from the file signature ("magic bytes"). */
    static String detectType(byte[] d) {
        if (d.length >= 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (d.length >= 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G'
                && d[4] == 0x0D && d[5] == 0x0A && d[6] == 0x1A && d[7] == 0x0A) {
            return "image/png";
        }
        if (d.length >= 12 && d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F'
                && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P') {
            return "image/webp";
        }
        return null;
    }

    /** Stores one side. Runs inside the registration transaction. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void store(Visitor visitor, IdCardSide side, DecodedImage image, AppUser by, Instant now) {
        images.save(new IdCardImage(visitor, side, image.contentType(), image.data(), by, now));
    }

    /** Returns one image. Every access is audited because it exposes an identity document. */
    @Transactional
    public IdCardImage get(Long visitorId, IdCardSide side) {
        Visitor visitor = visitors.findById(visitorId).orElseThrow(() -> new NotFoundException("Visitor not found"));
        IdCardImage image = images.findByVisitorIdAndSide(visitorId, side)
                .orElseThrow(() -> new NotFoundException("No " + side.name().toLowerCase(Locale.ROOT)
                        + " identity card image for this visitor"));
        audit.record(AuditService.ID_CARD_VIEWED, "VISITOR", visitor.getVisitorReference(), "side=" + side);
        return image;
    }
}
