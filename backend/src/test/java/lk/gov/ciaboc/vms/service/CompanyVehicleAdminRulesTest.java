package lk.gov.ciaboc.vms.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.CompanyVehicle;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.CompanyVehicleRequest;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.CompanyVehicleResponse;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.exception.FieldValidationException;
import lk.gov.ciaboc.vms.repository.CompanyVehicleRepository;
import lk.gov.ciaboc.vms.repository.GateEntryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

/** The administrators' company vehicle list (the check-in dropdown). */
@ExtendWith(MockitoExtension.class)
class CompanyVehicleAdminRulesTest {

    static final Instant NOW = Instant.parse("2026-12-16T04:00:00Z");

    @Mock CompanyVehicleRepository vehicles;
    @Mock GateEntryRepository entries;
    @Mock AuditService audit;
    @Mock TimeService time;
    @InjectMocks CompanyVehicleAdminService admin;

    @BeforeEach
    void setUp() {
        lenient().when(time.now()).thenReturn(NOW);
        lenient().when(vehicles.saveAndFlush(any(CompanyVehicle.class))).thenAnswer(inv -> {
            CompanyVehicle v = inv.getArgument(0);
            ReflectionTestUtils.setField(v, "id", 3L);
            return v;
        });
    }

    private static CompanyVehicle existing() {
        CompanyVehicle v = new CompanyVehicle("WP CAB-1234", "WPCAB1234", "Toyota Hiace", true, NOW);
        ReflectionTestUtils.setField(v, "id", 3L);
        return v;
    }

    @Test
    void addsAVehicleWithANormalisedNumberPlate() {
        CompanyVehicleResponse added = admin.create(new CompanyVehicleRequest(" wp cab - 1234 ", "  Toyota   Hiace ", null));

        assertThat(added.registrationNumber()).isEqualTo("WP CAB-1234");
        assertThat(added.description()).isEqualTo("Toyota Hiace");
        assertThat(added.active()).isTrue();
        verify(audit).record(eq(AuditService.REFERENCE_DATA_CREATED), eq("COMPANY_VEHICLE"), eq("WP CAB-1234"), anyString());
    }

    @Test
    void refusesTheSameNumberPlateTwice() {
        when(vehicles.existsByRegistrationKey("WPCAB1234")).thenReturn(true);

        assertThatThrownBy(() -> admin.create(new CompanyVehicleRequest("WP CAB 1234", null, true)))
                .isInstanceOf(FieldValidationException.class);
        verify(vehicles, never()).saveAndFlush(any());
    }

    @Test
    void editsAndDeactivatesAVehicle() {
        CompanyVehicle vehicle = existing();
        when(vehicles.findById(3L)).thenReturn(Optional.of(vehicle));

        CompanyVehicleResponse edited = admin.update(3L, new CompanyVehicleRequest("WP CAB-1234", "Pool van", false));

        assertThat(edited.description()).isEqualTo("Pool van");
        assertThat(edited.active()).isFalse();
        assertThat(vehicle.getUpdatedAt()).isEqualTo(NOW);
        verify(audit).record(eq(AuditService.REFERENCE_DATA_UPDATED), eq("COMPANY_VEHICLE"), eq("WP CAB-1234"), anyString());
    }

    @Test
    void refusesToDeleteAVehicleWithGateRecords() {
        when(vehicles.findById(3L)).thenReturn(Optional.of(existing()));
        when(entries.existsByCompanyVehicleId(3L)).thenReturn(true);

        assertThatThrownBy(() -> admin.delete(3L))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.IN_USE);
        verify(vehicles, never()).delete(any());
    }

    @Test
    void deletesAnUnusedVehicle() {
        CompanyVehicle vehicle = existing();
        when(vehicles.findById(3L)).thenReturn(Optional.of(vehicle));

        admin.delete(3L);

        verify(vehicles).delete(vehicle);
        verify(audit).record(eq(AuditService.REFERENCE_DATA_DELETED), eq("COMPANY_VEHICLE"), eq("WP CAB-1234"), anyString());
    }
}
