package lk.gov.ciaboc.vms.web;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import lk.gov.ciaboc.vms.config.AppProperties;
import lk.gov.ciaboc.vms.config.SecurityConfig;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.Role;
import lk.gov.ciaboc.vms.dto.PageResponse;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.repository.UserSecurityState;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import lk.gov.ciaboc.vms.security.LoginAttemptService;
import lk.gov.ciaboc.vms.security.SessionPrincipalRefresher;
import lk.gov.ciaboc.vms.service.AccountService;
import lk.gov.ciaboc.vms.service.AuditService;
import lk.gov.ciaboc.vms.service.CompanyVehicleAdminService;
import lk.gov.ciaboc.vms.service.DashboardService;
import lk.gov.ciaboc.vms.service.IdCardImageService;
import lk.gov.ciaboc.vms.service.VehicleGateService;
import lk.gov.ciaboc.vms.service.VisitorService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * Role-based access to the two modules, enforced by the real SecurityConfig: vehicle managers use the
 * vehicle gate log only, receptionists Visitor Management only, administrators both, and only
 * administrators change the company vehicle list. Also the module check at sign-in.
 */
@WebMvcTest(controllers = {VehicleGateController.class, AdminCompanyVehicleController.class, AuthController.class,
        DashboardController.class, VisitorController.class})
@Import(SecurityConfig.class)
@EnableConfigurationProperties(AppProperties.class)
@TestPropertySource(properties = {"app.time-zone=Asia/Colombo", "app.cors.allowed-origins=http://localhost:5173"})
class ModuleAuthorizationTest {

    private static final String CHECK_IN_JSON = """
            {"registrationNumber":"WP CAB-1234","note":"Delivery"}""";
    private static final String COMPANY_VEHICLE_JSON = """
            {"registrationNumber":"WP CAB-1234","description":"Toyota Hiace","active":true}""";

    @Autowired MockMvc mvc;

    @MockitoBean AppUserRepository users;
    @MockitoBean UserDetailsService userDetailsService;
    @MockitoBean AuthenticationManager authenticationManager;
    @MockitoBean LoginAttemptService loginAttempts;
    @MockitoBean AuditService audit;
    @MockitoBean AccountService accountService;
    @MockitoBean SessionPrincipalRefresher sessionRefresher;
    @MockitoBean VehicleGateService gateService;
    @MockitoBean CompanyVehicleAdminService companyVehicleService;
    @MockitoBean DashboardService dashboardService;
    @MockitoBean VisitorService visitorService;
    @MockitoBean IdCardImageService idCardImageService;

    @BeforeEach
    void setUp() {
        // Every test session is current (see SessionValidationFilter).
        when(users.findSecurityStateById(anyLong())).thenReturn(Optional.of(new UserSecurityState(true, 0)));
        when(gateService.history(any(), anyInt(), anyInt())).thenReturn(new PageResponse<>(List.of(), 0, 20, 0, 0));
        when(visitorService.search(any(), any(), any(), any(), anyInt(), anyInt())).thenReturn(new PageResponse<>(List.of(), 0, 20, 0, 0));
    }

    private static AppUserPrincipal principalOf(Role role) {
        AppUser account = new AppUser(role.name().toLowerCase(), "hash", "Test " + role, role, Instant.EPOCH);
        ReflectionTestUtils.setField(account, "id", (long) role.ordinal() + 1);
        return new AppUserPrincipal(account);
    }

    private static RequestPostProcessor as(Role role) {
        return user(principalOf(role));
    }

    // ------------------------------------------------------------------ vehicle manager

    @Test
    void vehicleManagerRecordsVehiclesAtTheGate() throws Exception {
        mvc.perform(get("/api/vehicles/company-vehicles").with(as(Role.VEHICLE_MANAGER))).andExpect(status().isOk());
        mvc.perform(get("/api/vehicles/gate/dashboard").with(as(Role.VEHICLE_MANAGER))).andExpect(status().isOk());
        mvc.perform(get("/api/vehicles/gate/inside").with(as(Role.VEHICLE_MANAGER))).andExpect(status().isOk());
        mvc.perform(get("/api/vehicles/gate/entries").with(as(Role.VEHICLE_MANAGER))).andExpect(status().isOk());
        mvc.perform(post("/api/vehicles/gate/check-in").with(as(Role.VEHICLE_MANAGER)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(CHECK_IN_JSON)).andExpect(status().isCreated());
        mvc.perform(post("/api/vehicles/gate/entries/1/check-out").with(as(Role.VEHICLE_MANAGER)).with(csrf()))
                .andExpect(status().isOk());
        mvc.perform(get("/api/auth/me").with(as(Role.VEHICLE_MANAGER))).andExpect(status().isOk())
                .andExpect(jsonPath("$.role", is("VEHICLE_MANAGER")));
    }

    @Test
    void vehicleManagerCannotChangeTheCompanyVehicleListOrUseVisitorManagement() throws Exception {
        mvc.perform(get("/api/admin/company-vehicles").with(as(Role.VEHICLE_MANAGER))).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/company-vehicles").with(as(Role.VEHICLE_MANAGER)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(COMPANY_VEHICLE_JSON)).andExpect(status().isForbidden());
        mvc.perform(put("/api/admin/company-vehicles/1").with(as(Role.VEHICLE_MANAGER)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(COMPANY_VEHICLE_JSON)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/admin/company-vehicles/1").with(as(Role.VEHICLE_MANAGER)).with(csrf()))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users").with(as(Role.VEHICLE_MANAGER))).andExpect(status().isForbidden());
        mvc.perform(get("/api/visitors").with(as(Role.VEHICLE_MANAGER))).andExpect(status().isForbidden());
        mvc.perform(get("/api/dashboard/statistics").with(as(Role.VEHICLE_MANAGER))).andExpect(status().isForbidden());
        verify(companyVehicleService, never()).create(any());
        verify(companyVehicleService, never()).update(anyLong(), any());
        verify(companyVehicleService, never()).delete(anyLong());
    }

    // ------------------------------------------------------------------ receptionist

    @Test
    void receptionistHasNoVehicleAccess() throws Exception {
        mvc.perform(get("/api/vehicles/gate/dashboard").with(as(Role.RECEPTIONIST))).andExpect(status().isForbidden());
        mvc.perform(get("/api/vehicles/company-vehicles").with(as(Role.RECEPTIONIST))).andExpect(status().isForbidden());
        mvc.perform(post("/api/vehicles/gate/check-in").with(as(Role.RECEPTIONIST)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(CHECK_IN_JSON)).andExpect(status().isForbidden());
        mvc.perform(get("/api/visitors").with(as(Role.RECEPTIONIST))).andExpect(status().isOk());
        verify(gateService, never()).checkIn(any(), any());
    }

    // ------------------------------------------------------------------ administrator

    @Test
    void administratorRecordsVehiclesAndMaintainsTheCompanyVehicleList() throws Exception {
        mvc.perform(get("/api/vehicles/gate/entries").with(as(Role.ADMIN))).andExpect(status().isOk());
        mvc.perform(post("/api/vehicles/gate/check-in").with(as(Role.ADMIN)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(CHECK_IN_JSON)).andExpect(status().isCreated());
        mvc.perform(get("/api/admin/company-vehicles").with(as(Role.ADMIN))).andExpect(status().isOk());
        mvc.perform(post("/api/admin/company-vehicles").with(as(Role.ADMIN)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(COMPANY_VEHICLE_JSON)).andExpect(status().isCreated());
        mvc.perform(put("/api/admin/company-vehicles/1").with(as(Role.ADMIN)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(COMPANY_VEHICLE_JSON)).andExpect(status().isOk());
        mvc.perform(delete("/api/admin/company-vehicles/1").with(as(Role.ADMIN)).with(csrf())).andExpect(status().isNoContent());
        mvc.perform(get("/api/visitors").with(as(Role.ADMIN))).andExpect(status().isOk());
    }

    @Test
    void anonymousAndCsrfLessRequestsAreRefused() throws Exception {
        mvc.perform(get("/api/vehicles/gate/dashboard")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/vehicles/gate/check-in").with(as(Role.VEHICLE_MANAGER))
                .contentType(MediaType.APPLICATION_JSON).content(CHECK_IN_JSON)).andExpect(status().isForbidden());
        verify(gateService, never()).checkIn(any(), any());
    }

    @Test
    void invalidBodiesAreRejectedWithFieldErrors() throws Exception {
        mvc.perform(post("/api/vehicles/gate/check-in").with(as(Role.VEHICLE_MANAGER)).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"registrationNumber\":\"" + "X".repeat(21) + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.registrationNumber").exists());
        mvc.perform(post("/api/admin/company-vehicles").with(as(Role.ADMIN)).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"description\":\"Hiace\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.registrationNumber").exists());
    }

    // ------------------------------------------------------------------ sign-in per module

    private void credentialsAreValidFor(Role role) {
        AppUserPrincipal principal = principalOf(role);
        when(authenticationManager.authenticate(any()))
                .thenReturn(UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities()));
    }

    @Test
    void receptionistCannotSignInToVehicleManagement() throws Exception {
        credentialsAreValidFor(Role.RECEPTIONIST);

        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"receptionist\",\"password\":\"secret123\",\"module\":\"VEHICLE\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code", is("MODULE_NOT_PERMITTED")));
        verify(audit).recordIndependently(eq("receptionist"), eq(AuditService.LOGIN_DENIED_MODULE), eq("USER"),
                eq("receptionist"), anyString());
    }

    @Test
    void vehicleManagerCannotSignInToVisitorManagement() throws Exception {
        credentialsAreValidFor(Role.VEHICLE_MANAGER);

        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"vehicle_manager\",\"password\":\"secret123\",\"module\":\"VISITOR\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code", is("MODULE_NOT_PERMITTED")));
    }

    @Test
    void vehicleManagerAndAdministratorSignInToVehicleManagement() throws Exception {
        credentialsAreValidFor(Role.VEHICLE_MANAGER);
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"vehicle_manager\",\"password\":\"secret123\",\"module\":\"VEHICLE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role", is("VEHICLE_MANAGER")));

        credentialsAreValidFor(Role.ADMIN);
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"secret123\",\"module\":\"VEHICLE\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void everyAccountSignsInOnTheMainPage() throws Exception {
        // The main sign-in page sends no module: vehicle managers are accepted and the client opens their dashboard.
        credentialsAreValidFor(Role.VEHICLE_MANAGER);
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"vehicle_manager\",\"password\":\"secret123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role", is("VEHICLE_MANAGER")));
    }

    @Test
    void existingVisitorSignInIsUnchanged() throws Exception {
        credentialsAreValidFor(Role.RECEPTIONIST);
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"receptionist\",\"password\":\"secret123\",\"module\":\"VISITOR\"}"))
                .andExpect(status().isOk());
        // Older clients send no module: no module check.
        mvc.perform(post("/api/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"receptionist\",\"password\":\"secret123\"}"))
                .andExpect(status().isOk());
    }
}
