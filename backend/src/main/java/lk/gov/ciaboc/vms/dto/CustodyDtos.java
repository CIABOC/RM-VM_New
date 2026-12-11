package lk.gov.ciaboc.vms.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import lk.gov.ciaboc.vms.domain.CustodyStatus;
import lk.gov.ciaboc.vms.domain.DeviceCustody;

public final class CustodyDtos {

    private CustodyDtos() {
    }

    /** One item collected at registration time. */
    public record CustodyItemRequest(
            @NotBlank(message = "Item / device name is required") @Size(max = 100) String itemName,
            @Size(max = 300) String itemDescription,
            /** Token handed to the visitor at reception for this item; typed in manually. */
            @Size(max = 20, message = "Token number must be 20 characters or less") String tokenNumber,
            @NotNull(message = "Quantity is required")
            @Min(value = 1, message = "Quantity must be at least 1")
            @Max(value = 99, message = "Quantity must be 99 or less") Integer quantity) {
    }

    /** An item collected later from a visitor who is already inside. */
    public record CustodyCreateRequest(
            @NotNull(message = "Visitor is required") Long visitorId,
            @NotBlank(message = "Item / device name is required") @Size(max = 100) String itemName,
            @Size(max = 300) String itemDescription,
            /** Token handed to the visitor at reception for this item; typed in manually. */
            @Size(max = 20, message = "Token number must be 20 characters or less") String tokenNumber,
            @NotNull(message = "Quantity is required")
            @Min(value = 1, message = "Quantity must be at least 1")
            @Max(value = 99, message = "Quantity must be 99 or less") Integer quantity) {
    }

    public record CustodyResponse(
            Long id,
            String custodyReference,
            Long visitorId,
            String itemName,
            String itemDescription,
            String tokenNumber,
            int quantity,
            Instant collectionTime,
            Instant releaseTime,
            CustodyStatus status,
            String collectedBy,
            String releasedBy) {

        public static CustodyResponse from(DeviceCustody c) {
            return new CustodyResponse(
                    c.getId(),
                    c.getCustodyReference(),
                    c.getVisitor().getId(),
                    c.getItemName(),
                    c.getItemDescription(),
                    c.getTokenNumber(),
                    c.getQuantity(),
                    c.getCollectionTime(),
                    c.getReleaseTime(),
                    c.getStatus(),
                    c.getCollectedBy().getFullName(),
                    c.getReleasedBy() == null ? null : c.getReleasedBy().getFullName());
        }
    }
}
