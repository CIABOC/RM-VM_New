package lk.gov.ciaboc.vms.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import lk.gov.ciaboc.vms.domain.GateEntryStatus;

/** Requests and responses of the vehicle gate log (/api/vehicles/**, /api/admin/company-vehicles). */
public final class VehicleGateDtos {

    private VehicleGateDtos() {
    }

    // ------------------------------------------------------------------ company vehicles (administrators)

    public record CompanyVehicleRequest(
            @NotBlank(message = "Number plate is required") @Size(max = 20, message = "At most 20 characters") String registrationNumber,
            @Size(max = 100, message = "At most 100 characters") String description,
            Boolean active) {
    }

    public record CompanyVehicleResponse(Long id, String registrationNumber, String description, boolean active) {
    }

    // ------------------------------------------------------------------ gate

    /**
     * A vehicle coming in: either a company vehicle from the dropdown ({@code companyVehicleId}) or
     * any other vehicle by its number plate ({@code registrationNumber}).
     */
    public record GateCheckInRequest(
            Long companyVehicleId,
            @Size(max = 20, message = "At most 20 characters") String registrationNumber,
            @Size(max = 300, message = "At most 300 characters") String note) {
    }

    public record GateEntryResponse(
            Long id,
            String entryReference,
            Long companyVehicleId,
            /** True for a company vehicle. */
            boolean companyVehicle,
            String registrationNumber,
            /** The company vehicle's description; null for other vehicles. */
            String description,
            String note,
            Instant checkInTime,
            String checkedInBy,
            Instant checkOutTime,
            String checkedOutBy,
            GateEntryStatus status) {
    }

    public record GateDashboard(
            LocalDate date,
            Instant serverTime,
            long insideNow,
            long companyVehiclesInside,
            long otherVehiclesInside,
            long checkedInToday,
            long checkedOutToday,
            /** Every vehicle inside now, latest arrival first. */
            List<GateEntryResponse> inside,
            List<GateEntryResponse> recentCheckIns,
            List<GateEntryResponse> recentCheckOuts) {
    }
}
