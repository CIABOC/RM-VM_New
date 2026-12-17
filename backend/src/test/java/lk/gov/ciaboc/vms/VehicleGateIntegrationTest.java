package lk.gov.ciaboc.vms;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.GateEntryStatus;
import lk.gov.ciaboc.vms.domain.Role;
import lk.gov.ciaboc.vms.dto.PageResponse;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.CompanyVehicleRequest;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.CompanyVehicleResponse;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.GateCheckInRequest;
import lk.gov.ciaboc.vms.dto.VehicleGateDtos.GateEntryResponse;
import lk.gov.ciaboc.vms.exception.BusinessRuleException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import lk.gov.ciaboc.vms.service.CompanyVehicleAdminService;
import lk.gov.ciaboc.vms.service.GateEntrySpecifications.Filter;
import lk.gov.ciaboc.vms.service.GateEntrySpecifications.VehicleType;
import lk.gov.ciaboc.vms.service.VehicleGateService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * The vehicle gate log against a real PostgreSQL (all Flyway migrations, constraints, row locks).
 * Runs in a throwaway container; skipped automatically when Docker is not running.
 */
@SpringBootTest(properties = {"app.admin.username=", "app.admin.password="})
@Testcontainers(disabledWithoutDocker = true)
class VehicleGateIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:18-alpine");

    private static final AtomicInteger SEQUENCE = new AtomicInteger();

    @Autowired VehicleGateService gate;
    @Autowired CompanyVehicleAdminService companyVehicles;
    @Autowired AppUserRepository users;
    @Autowired JdbcTemplate jdbc;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    private AppUserPrincipal account(Role role) {
        AppUser user = users.save(new AppUser(role.name().toLowerCase() + SEQUENCE.incrementAndGet(), "hash",
                "Test " + role, role, Instant.now()));
        return new AppUserPrincipal(user);
    }

    /** Audit entries take the username from the security context. */
    private void signIn(AppUserPrincipal principal) {
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities()));
    }

    private static String plate(String prefix) {
        return prefix + "-" + (1000 + SEQUENCE.incrementAndGet());
    }

    private long auditCount(String action, String entityId) {
        return jdbc.queryForObject("select count(*) from audit_log where action = ? and entity_id = ?", Long.class, action, entityId);
    }

    @Test
    void migrationsReplaceTheFleetTablesWithTheGateLog() {
        assertThat(jdbc.queryForObject("select max(version::int) from flyway_schema_history where success", Integer.class))
                .isGreaterThanOrEqualTo(10);
        assertThat(jdbc.queryForObject("select count(*) from information_schema.tables where table_name in "
                + "('company_vehicle', 'gate_entry')", Integer.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from information_schema.tables where table_name in "
                + "('vehicle', 'vehicle_usage', 'vehicle_image')", Integer.class)).isZero();
    }

    @Test
    void companyAndOtherVehiclesComeInAndGoOut() {
        AppUserPrincipal admin = account(Role.ADMIN);
        AppUserPrincipal officer = account(Role.VEHICLE_MANAGER);
        String companyPlate = plate("WP CAB");
        signIn(admin);
        CompanyVehicleResponse van = companyVehicles.create(new CompanyVehicleRequest(companyPlate, "Toyota Hiace", true));
        assertThat(gate.companyVehicles()).extracting(CompanyVehicleResponse::id).contains(van.id());

        signIn(officer);
        GateEntryResponse companyIn = gate.checkIn(new GateCheckInRequest(van.id(), null, null), officer);
        String visitorPlate = plate("CAR");
        GateEntryResponse visitorIn = gate.checkIn(new GateCheckInRequest(null, visitorPlate.toLowerCase(), "Delivery"), officer);
        assertThat(companyIn.companyVehicle()).isTrue();
        assertThat(visitorIn.companyVehicle()).isFalse();
        assertThat(visitorIn.entryReference()).startsWith("VEH-");
        assertThat(gate.inside()).extracting(GateEntryResponse::id).contains(companyIn.id(), visitorIn.id());

        assertThatThrownBy(() -> gate.checkIn(new GateCheckInRequest(null, visitorPlate, null), officer))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.VEHICLE_ALREADY_INSIDE);

        GateEntryResponse visitorOut = gate.checkOut(visitorIn.id(), officer);
        assertThat(visitorOut.status()).isEqualTo(GateEntryStatus.CHECKED_OUT);
        assertThat(visitorOut.checkOutTime()).isAfterOrEqualTo(visitorOut.checkInTime());
        assertThatThrownBy(() -> gate.checkOut(visitorIn.id(), officer))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.VEHICLE_ALREADY_CHECKED_OUT);

        // Back again after leaving: a new record.
        GateEntryResponse again = gate.checkIn(new GateCheckInRequest(null, visitorPlate, null), officer);
        assertThat(again.id()).isNotEqualTo(visitorIn.id());

        PageResponse<GateEntryResponse> companyHistory = gate.history(
                new Filter(companyPlate.replace(" ", ""), null, null, null, VehicleType.COMPANY), 0, 20);
        assertThat(companyHistory.content()).extracting(GateEntryResponse::id).containsExactly(companyIn.id());

        assertThat(auditCount("VEHICLE_CHECKED_IN", visitorOut.registrationNumber())).isEqualTo(2);
        assertThat(auditCount("VEHICLE_CHECKED_OUT", visitorOut.registrationNumber())).isEqualTo(1);
        assertThat(auditCount("VEHICLE_GATE_BLOCKED", visitorOut.registrationNumber())).isEqualTo(2);
        assertThat(auditCount("REFERENCE_DATA_CREATED", companyPlate)).isEqualTo(1);

        // A company vehicle with gate records is kept.
        signIn(admin);
        assertThatThrownBy(() -> companyVehicles.delete(van.id()))
                .isInstanceOf(BusinessRuleException.class)
                .extracting("code").isEqualTo(BusinessRuleException.IN_USE);
    }

    @Test
    void simultaneousCheckInsOfOneVehicleLetExactlyOneThrough() throws Exception {
        List<AppUserPrincipal> officers = List.of(account(Role.VEHICLE_MANAGER), account(Role.VEHICLE_MANAGER),
                account(Role.VEHICLE_MANAGER), account(Role.VEHICLE_MANAGER));
        String sharedPlate = plate("NC PQ");

        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(officers.size());
        List<Future<GateEntryResponse>> attempts = new ArrayList<>();
        for (AppUserPrincipal officer : officers) {
            Callable<GateEntryResponse> attempt = () -> {
                start.await();
                return gate.checkIn(new GateCheckInRequest(null, sharedPlate, null), officer);
            };
            attempts.add(pool.submit(attempt));
        }
        start.countDown();

        int succeeded = 0;
        for (Future<GateEntryResponse> attempt : attempts) {
            try {
                attempt.get(30, TimeUnit.SECONDS);
                succeeded++;
            } catch (ExecutionException ex) {
                assertThat(ex.getCause()).isInstanceOfAny(BusinessRuleException.class, DataIntegrityViolationException.class);
            }
        }
        pool.shutdown();

        assertThat(succeeded).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from gate_entry where registration_number = ? and status = 'INSIDE'",
                Long.class, sharedPlate)).isEqualTo(1);
    }

    @Test
    void theDatabaseRejectsAnExitWithoutTimeOrOfficer() {
        AppUserPrincipal officer = account(Role.VEHICLE_MANAGER);
        GateEntryResponse entry = gate.checkIn(new GateCheckInRequest(null, plate("DB"), null), officer);

        assertThatThrownBy(() -> jdbc.update("update gate_entry set status = 'CHECKED_OUT' where id = ?", entry.id()))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("ck_gate_entry_exit");
    }
}
