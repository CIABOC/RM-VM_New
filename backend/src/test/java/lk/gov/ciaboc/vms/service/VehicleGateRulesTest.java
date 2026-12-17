package lk.gov.ciaboc.vms.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.CompanyVehicle;
import lk.gov.ciaboc.vms.domain.GateEntry;
import lk.gov.ciaboc.vms.domain.GateEntryStatus;
import lk.gov.ciaboc.vms.domain.Role;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.GateCheckInRequest;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.GateEntryResponse;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.repository.CompanyVehicleRepository;
import lk.gov.ciaboc.vms.repository.GateEntryRepository;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

/** Gate check-in (vehicle comes in) and check-out (vehicle leaves). */
@ExtendWith(MockitoExtension.class)
class VehicleGateRulesTest {

    static final Instant NOW = Instant.parse("2026-12-16T04:00:00Z");

    @Mock GateEntryRepository entries;
    @Mock CompanyVehicleRepository vehicles;
    @Mock AppUserRepository users;
    @Mock ReferenceNumberService references;
    @Mock AuditService audit;
    @Mock TimeService time;
    @InjectMocks VehicleGateService gate;

    final AppUser officer = withId(new AppUser("gate", "hash", "Gate Officer", Role.VEHICLE_MANAGER, NOW), 5L);
    final AppUserPrincipal principal = new AppUserPrincipal(officer);

    static <T> T withId(T entity, Long id) {
        ReflectionTestUtils.setField(entity, "id", id);
        return entity;
    }

    static CompanyVehicle company(long id, boolean active) {
        return withId(new CompanyVehicle("WP CAB-1234", "WPCAB1234", "Toyota Hiace", active, NOW), id);
    }

    @BeforeEach
    void setUp() {
        lenient().when(time.now()).thenReturn(NOW);
        lenient().when(time.format(any())).thenReturn("16 Dec 2026, 09:30 AM");
        lenient().when(users.getReferenceById(5L)).thenReturn(officer);
        lenient().when(references.next(ReferenceNumberService.VEHICLE_ENTRY_PREFIX)).thenReturn("VEH-20261216-0001");
        lenient().when(entries.saveAndFlush(any(GateEntry.class))).thenAnswer(inv -> withId(inv.<GateEntry>getArgument(0), 40L));
        lenient().when(entries.findDetailedById(40L)).thenAnswer(inv -> Optional.ofNullable(saved()));
    }

    private GateEntry lastSaved;

    private GateEntry saved() {
        if (lastSaved == null) {
            ArgumentCaptor<GateEntry> captor = ArgumentCaptor.forClass(GateEntry.class);
            verify(entries).saveAndFlush(captor.capture());
            lastSaved = captor.getValue();
        }
        return lastSaved;
    }

    private GateEntry inside(String plate, String key) {
        return withId(new GateEntry("VEH-20261216-0009", null, plate, key, null, officer, NOW.minusSeconds(3600)), 9L);
    }

    // ------------------------------------------------------------------ check-in

    @Test
    void checksInACompanyVehicleChosenFromTheList() {
        when(vehicles.findById(3L)).thenReturn(Optional.of(company(3, true)));

        GateEntryResponse entry = gate.checkIn(new GateCheckInRequest(3L, null, "  Back from Kandy "), principal);

        assertThat(entry.companyVehicle()).isTrue();
        assertThat(entry.registrationNumber()).isEqualTo("WP CAB-1234");
        assertThat(entry.description()).isEqualTo("Toyota Hiace");
        assertThat(entry.note()).isEqualTo("Back from Kandy");
        assertThat(entry.status()).isEqualTo(GateEntryStatus.INSIDE);
        assertThat(entry.checkInTime()).isEqualTo(NOW);
        assertThat(entry.checkedInBy()).isEqualTo("Gate Officer");
        verify(audit).record(eq(AuditService.VEHICLE_CHECKED_IN), eq("VEHICLE"), eq("WP CAB-1234"), anyString());
    }

    @Test
    void checksInAnyOtherVehicleByItsNumberPlate() {
        when(vehicles.findByRegistrationKey("CAR5678")).thenReturn(Optional.empty());

        GateEntryResponse entry = gate.checkIn(new GateCheckInRequest(null, " car - 5678 ", null), principal);

        assertThat(entry.companyVehicle()).isFalse();
        assertThat(entry.registrationNumber()).isEqualTo("CAR-5678");
        assertThat(saved().getRegistrationKey()).isEqualTo("CAR5678");
        assertThat(entry.note()).isNull();
    }

    @Test
    void aTypedCompanyVehiclePlateIsRecordedAsThatCompanyVehicle() {
        when(vehicles.findByRegistrationKey("WPCAB1234")).thenReturn(Optional.of(company(3, true)));

        GateEntryResponse entry = gate.checkIn(new GateCheckInRequest(null, "wp cab 1234", null), principal);

        assertThat(entry.companyVehicle()).isTrue();
        assertThat(entry.companyVehicleId()).isEqualTo(3L);
        assertThat(entry.registrationNumber()).isEqualTo("WP CAB-1234");
    }

    @Test
    void requiresAVehicle() {
        assertThatThrownBy(() -> gate.checkIn(new GateCheckInRequest(null, "  ", null), principal))
                .isInstanceOf(FieldValidationException.class)
                .extracting("fieldErrors").isEqualTo(Map.of("registrationNumber", "Select a company vehicle or enter the number plate"));
        verify(entries, never()).saveAndFlush(any());
    }

    @Test
    void refusesAnInvalidNumberPlate() {
        assertThatThrownBy(() -> gate.checkIn(new GateCheckInRequest(null, "WP#12", null), principal))
                .isInstanceOf(FieldValidationException.class);
        verify(entries, never()).saveAndFlush(any());
    }

    @Test
    void refusesAnInactiveCompanyVehicle() {
        when(vehicles.findById(3L)).thenReturn(Optional.of(company(3, false)));

        assertThatThrownBy(() -> gate.checkIn(new GateCheckInRequest(3L, null, null), principal))
                .isInstanceOf(FieldValidationException.class)
                .extracting("fieldErrors").isEqualTo(Map.of("companyVehicleId", "Select a company vehicle from the list"));
    }

    @Test
    void refusesAVehicleThatIsAlreadyInside() {
        when(vehicles.findByRegistrationKey("CAR5678")).thenReturn(Optional.empty());
        when(entries.findFirstByRegistrationKeyAndStatus("CAR5678", GateEntryStatus.INSIDE))
                .thenReturn(Optional.of(inside("CAR-5678", "CAR5678")));

        assertThatThrownBy(() -> gate.checkIn(new GateCheckInRequest(null, "CAR 5678", null), principal))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.VEHICLE_ALREADY_INSIDE);
        verify(entries, never()).saveAndFlush(any());
        verify(audit).recordIndependently(eq("gate"), eq(AuditService.VEHICLE_GATE_BLOCKED), eq("VEHICLE"), eq("CAR 5678"), anyString());
    }

    // ------------------------------------------------------------------ check-out

    @Test
    void checksOutAVehicleThatIsInside() {
        GateEntry entry = inside("CAR-5678", "CAR5678");
        when(entries.findByIdForUpdate(9L)).thenReturn(Optional.of(entry));
        when(entries.findDetailedById(9L)).thenReturn(Optional.of(entry));

        GateEntryResponse result = gate.checkOut(9L, principal);

        assertThat(result.status()).isEqualTo(GateEntryStatus.CHECKED_OUT);
        assertThat(result.checkOutTime()).isEqualTo(NOW);
        assertThat(result.checkedOutBy()).isEqualTo("Gate Officer");
        verify(audit).record(eq(AuditService.VEHICLE_CHECKED_OUT), eq("VEHICLE"), eq("CAR-5678"), anyString());
    }

    @Test
    void refusesToCheckOutTheSameVehicleTwice() {
        GateEntry entry = inside("CAR-5678", "CAR5678");
        entry.checkOut(officer, NOW.minusSeconds(60));
        when(entries.findByIdForUpdate(9L)).thenReturn(Optional.of(entry));

        assertThatThrownBy(() -> gate.checkOut(9L, principal))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.VEHICLE_ALREADY_CHECKED_OUT);
        verify(audit).recordIndependently(eq("gate"), eq(AuditService.VEHICLE_GATE_BLOCKED), eq("VEHICLE"), eq("CAR-5678"), anyString());
        verify(audit, never()).record(eq(AuditService.VEHICLE_CHECKED_OUT), anyString(), anyString(), anyString());
        verify(entries, never()).findDetailedById(anyLong());
    }
}
