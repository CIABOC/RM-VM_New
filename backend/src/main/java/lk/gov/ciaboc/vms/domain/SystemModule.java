package lk.gov.ciaboc.vms.domain;

import java.util.Set;

/** The two applications sharing one sign-in: which roles may use each. */
public enum SystemModule {
    VISITOR(Set.of(Role.ADMIN, Role.RECEPTIONIST)),
    VEHICLE(Set.of(Role.ADMIN, Role.VEHICLE_MANAGER));

    private final Set<Role> roles;

    SystemModule(Set<Role> roles) {
        this.roles = roles;
    }

    public boolean permits(Role role) {
        return roles.contains(role);
    }
}
