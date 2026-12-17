package lk.gov.ciaboc.vms.domain;

/**
 * Sign-in roles. Visitor Management: ADMIN and RECEPTIONIST. Vehicle Management: ADMIN and
 * VEHICLE_MANAGER. Enforced on the API in SecurityConfig; see also {@link SystemModule}.
 */
public enum Role {
    ADMIN,
    RECEPTIONIST,
    VEHICLE_MANAGER
}
