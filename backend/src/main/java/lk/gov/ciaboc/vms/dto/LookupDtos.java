package lk.gov.ciaboc.vms.dto;

public final class LookupDtos {

    private LookupDtos() {
    }

    public record DepartmentResponse(Long id, String departmentName) {
    }

    /** {@code requiresDetails} is true for "Other": the purpose must then be typed manually. */
    public record CategoryResponse(Long id, String categoryName, boolean requiresDetails) {
    }

    public record PersonToMeetResponse(Long id, String fullName, String designation, Long departmentId) {
    }

    /** A "Quick add" suggestion for the device custody section. */
    public record CustodyItemPresetResponse(Long id, String itemName) {
    }
}
