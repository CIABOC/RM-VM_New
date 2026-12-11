package lk.gov.ciaboc.vms.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "app_user")
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String username;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "full_name", nullable = false, length = 150)
    private String fullName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Role role;

    @Column(nullable = false)
    private boolean enabled = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Incremented whenever the username, role, enabled flag or password changes. A session opened
     * with an older stamp is signed out on its next request (see SessionValidationFilter).
     */
    @Column(name = "security_stamp", nullable = false)
    private long securityStamp;

    protected AppUser() {
    }

    public AppUser(String username, String passwordHash, String fullName, Role role, Instant createdAt) {
        this.username = username;
        this.passwordHash = passwordHash;
        this.fullName = fullName;
        this.role = role;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public String getPasswordHash() { return passwordHash; }
    public String getFullName() { return fullName; }
    public Role getRole() { return role; }
    public boolean isEnabled() { return enabled; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public long getSecurityStamp() { return securityStamp; }

    public void changePasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
        this.securityStamp++;
    }

    /** Applies an administrator's edit; security-relevant changes invalidate existing sessions. */
    public void update(String username, String fullName, Role role, boolean enabled, Instant now) {
        boolean securityChange = !this.username.equals(username) || this.role != role || this.enabled != enabled;
        this.username = username;
        this.fullName = fullName;
        this.role = role;
        this.enabled = enabled;
        this.updatedAt = now;
        if (securityChange) {
            this.securityStamp++;
        }
    }

    public void touch(Instant now) {
        this.updatedAt = now;
    }
}
