package lk.gov.ciaboc.vms.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import lk.gov.ciaboc.vms.domain.Gender;
import lk.gov.ciaboc.vms.domain.VisitorCustodyStatus;
import lk.gov.ciaboc.vms.domain.VisitorStatus;
import lk.gov.ciaboc.vms.dto.CustodyDtos.CustodyItemRequest;
import lk.gov.ciaboc.vms.dto.CustodyDtos.CustodyResponse;

public final class VisitorDtos {

    private VisitorDtos() {
    }

    /** The visitor's personal and visit details, shared by registration and editing. */
    public interface VisitorDetailsInput {
        String fullName();
        String identificationNumber();
        String address();
        String phoneNumber();
        String email();
        Gender gender();
        Long categoryId();
        String categoryOther();
        Long departmentId();
        String departmentOther();
        Long personToMeetId();
        String personToMeetOther();
    }

    /**
     * Correction of a visit's personal and visit details. Reference number, check-in / check-out
     * times, status, custody items and identity card images cannot be changed here.
     */
    public record VisitorUpdateRequest(
            @NotBlank(message = "Visitor full name is required")
            @Size(max = 150, message = "Name must be 150 characters or less")
            @Pattern(regexp = "^[\\p{L}][\\p{L}\\p{M} .'-]*$",
                    message = "Name may contain letters, spaces, dots, hyphens and apostrophes only")
            String fullName,

            @NotBlank(message = "NIC / Passport number is required")
            @Size(max = 30, message = "Identification number is too long")
            String identificationNumber,

            @NotBlank(message = "Residential address is required")
            @Size(max = 300, message = "Address must be 300 characters or less")
            String address,

            @NotBlank(message = "Phone number is required")
            @Size(max = 25, message = "Phone number is too long")
            String phoneNumber,

            @Email(regexp = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", message = "Enter a valid email address")
            @Size(max = 150, message = "Email must be 150 characters or less")
            String email,

            @NotNull(message = "Gender is required")
            Gender gender,

            @NotNull(message = "Purpose of visit is required")
            Long categoryId,

            @Size(max = 150, message = "Purpose must be 150 characters or less")
            String categoryOther,

            Long departmentId,

            @Size(max = 150, message = "Department must be 150 characters or less")
            String departmentOther,

            Long personToMeetId,

            @Size(max = 150, message = "Name must be 150 characters or less")
            String personToMeetOther) implements VisitorDetailsInput {
    }

    /**
     * Registration payload. Check-in time, status and reference number are deliberately absent:
     * the backend generates them.
     */
    public record VisitorRegistrationRequest(
            @NotBlank(message = "Visitor full name is required")
            @Size(max = 150, message = "Name must be 150 characters or less")
            @Pattern(regexp = "^[\\p{L}][\\p{L}\\p{M} .'-]*$",
                    message = "Name may contain letters, spaces, dots, hyphens and apostrophes only")
            String fullName,

            @NotBlank(message = "NIC / Passport number is required")
            @Size(max = 30, message = "Identification number is too long")
            String identificationNumber,

            @NotBlank(message = "Residential address is required")
            @Size(max = 300, message = "Address must be 300 characters or less")
            String address,

            /**
             * Optional and not shown in the UI: for a NIC the backend decodes it from the number.
             * Only used for passport numbers (e.g. a returning visitor's earlier record).
             */
            @Past(message = "Date of birth must be in the past")
            LocalDate dateOfBirth,

            @NotBlank(message = "Phone number is required")
            @Size(max = 25, message = "Phone number is too long")
            String phoneNumber,

            @Email(regexp = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", message = "Enter a valid email address")
            @Size(max = 150, message = "Email must be 150 characters or less")
            String email,

            @NotNull(message = "Gender is required")
            Gender gender,

            @NotNull(message = "Purpose of visit is required")
            Long categoryId,

            /** Required when the selected category is "Other". */
            @Size(max = 150, message = "Purpose must be 150 characters or less")
            String categoryOther,

            /** Optional: a listed department ... */
            Long departmentId,

            /** ... or one typed manually ("Other"). */
            @Size(max = 150, message = "Department must be 150 characters or less")
            String departmentOther,

            /** Optional: a listed person ... */
            Long personToMeetId,

            /** ... or a name typed manually ("Other"). */
            @Size(max = 150, message = "Name must be 150 characters or less")
            String personToMeetOther,

            @Valid
            @Size(max = 20, message = "At most 20 custody items can be recorded at once")
            List<CustodyItemRequest> custodyItems,

            /** Optional photo of the front of the identity card. */
            ImageUpload idCardFront,

            /** Optional photo of the back of the identity card. */
            ImageUpload idCardBack) implements VisitorDetailsInput {
    }

    /** An image sent inline as base64 (the frontend compresses it to JPEG first). */
    public record ImageUpload(String contentType, String data) {
    }

    /** Row of the visitors table. The identification number is masked. */
    public record VisitorSummaryResponse(
            Long id,
            String visitorReference,
            String identificationNumberMasked,
            String fullName,
            String departmentName,
            String personToMeetName,
            Instant checkInTime,
            Instant checkOutTime,
            VisitorStatus status,
            VisitorCustodyStatus custodyStatus,
            long pendingCustodyCount) {
    }

    /**
     * Full record for the authorised details view. {@code purpose}, {@code departmentName} and
     * {@code personToMeetName} are display values: the listed name or the text typed under "Other"
     * (department and person may be null when not given). The ids are null for typed entries.
     */
    public record VisitorDetailResponse(
            Long id,
            String visitorReference,
            String fullName,
            String identificationNumber,
            String address,
            LocalDate dateOfBirth,
            String phoneNumber,
            String email,
            Gender gender,
            Long categoryId,
            String categoryName,
            String purpose,
            Long departmentId,
            String departmentName,
            Long personToMeetId,
            String personToMeetName,
            String personToMeetDesignation,
            Instant checkInTime,
            Instant checkOutTime,
            VisitorStatus status,
            VisitorCustodyStatus custodyStatus,
            String checkedInBy,
            String checkedOutBy,
            List<CustodyResponse> custodyItems,
            /** Whether a front / back identity card image is on file (fetched separately, audited). */
            boolean idCardFront,
            boolean idCardBack) {
    }

    /**
     * Result of looking up an identification number while registering: personal details from the
     * person's most recent visit (to avoid re-typing) and any visit that is still active.
     */
    public record VisitorLookupResponse(
            boolean found,
            String fullName,
            String address,
            LocalDate dateOfBirth,
            String phoneNumber,
            String email,
            Gender gender,
            Instant lastVisitTime,
            ActiveVisit activeVisit) {

        public static VisitorLookupResponse notFound() {
            return new VisitorLookupResponse(false, null, null, null, null, null, null, null, null);
        }
    }

    public record ActiveVisit(Long id, String visitorReference, Instant checkInTime) {
    }
}
