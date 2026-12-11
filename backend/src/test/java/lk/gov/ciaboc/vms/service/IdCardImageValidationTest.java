package lk.gov.ciaboc.vms.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Base64;
import lk.gov.ciaboc.vms.dto.VisitorDtos.ImageUpload;
import org.junit.jupiter.api.Test;

class IdCardImageValidationTest {

    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 16, 'J', 'F', 'I', 'F'};
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13};

    private static String b64(byte[] data) {
        return Base64.getEncoder().encodeToString(data);
    }

    @Test
    void noImageMeansNothingToStore() {
        assertThat(IdCardImageService.decode(null)).isNull();
        assertThat(IdCardImageService.decode(new ImageUpload("image/jpeg", "  "))).isNull();
    }

    @Test
    void realImagesAreAcceptedIncludingDataUrls() {
        var jpeg = IdCardImageService.decode(new ImageUpload("image/jpeg", b64(JPEG)));
        assertThat(jpeg.contentType()).isEqualTo("image/jpeg");
        assertThat(jpeg.data()).isEqualTo(JPEG);

        var png = IdCardImageService.decode(new ImageUpload("IMAGE/PNG", "data:image/png;base64," + b64(PNG)));
        assertThat(png.contentType()).isEqualTo("image/png");
    }

    @Test
    void aFileDisguisedAsAnImageIsRejected() {
        String script = b64("<script>alert(1)</script>".getBytes());
        assertThatThrownBy(() -> IdCardImageService.decode(new ImageUpload("image/jpeg", script)))
                .hasMessageContaining("not a valid image");
        // declared PNG but actually JPEG
        assertThatThrownBy(() -> IdCardImageService.decode(new ImageUpload("image/png", b64(JPEG))))
                .hasMessageContaining("not a valid image");
    }

    @Test
    void disallowedTypesOversizedFilesAndBrokenDataAreRejected() {
        assertThatThrownBy(() -> IdCardImageService.decode(new ImageUpload("application/pdf", b64(JPEG))))
                .hasMessageContaining("JPEG, PNG or WebP");
        byte[] huge = new byte[IdCardImageService.MAX_BYTES + 1];
        System.arraycopy(JPEG, 0, huge, 0, JPEG.length);
        assertThatThrownBy(() -> IdCardImageService.decode(new ImageUpload("image/jpeg", b64(huge))))
                .hasMessageContaining("too large");
        assertThatThrownBy(() -> IdCardImageService.decode(new ImageUpload("image/jpeg", "%%not-base64%%")))
                .hasMessageContaining("could not be read");
    }
}
