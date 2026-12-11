package lk.gov.ciaboc.vms.config;

import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.Role;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.service.TimeService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Seeds the initial administrator from configuration (APP_ADMIN_USERNAME / APP_ADMIN_PASSWORD).
 * The password is only ever stored as a BCrypt hash. An existing account is left untouched unless
 * APP_ADMIN_RESET_PASSWORD=true, which allows the password to be rotated through configuration.
 */
@Component
public class AdminAccountInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminAccountInitializer.class);
    private static final String DEVELOPMENT_PASSWORD = "Admin1954";

    private final AppProperties properties;
    private final AppUserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TimeService time;

    public AdminAccountInitializer(AppProperties properties, AppUserRepository users,
                                   PasswordEncoder passwordEncoder, TimeService time) {
        this.properties = properties;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.time = time;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        AppProperties.Admin admin = properties.admin();
        if (admin == null || !StringUtils.hasText(admin.username()) || !StringUtils.hasText(admin.password())) {
            log.info("APP_ADMIN_USERNAME / APP_ADMIN_PASSWORD not set - administrator seeding skipped");
            return;
        }
        String username = admin.username().trim();
        if (admin.password().length() < 8) {
            throw new IllegalStateException("APP_ADMIN_PASSWORD must be at least 8 characters");
        }

        users.findByUsernameIgnoreCase(username).ifPresentOrElse(existing -> {
            if (admin.resetPasswordOnStart()) {
                existing.changePasswordHash(passwordEncoder.encode(admin.password()));
                log.warn("Password of administrator '{}' was reset from configuration. "
                        + "Set APP_ADMIN_RESET_PASSWORD=false again.", username);
            }
        }, () -> {
            String fullName = StringUtils.hasText(admin.fullName()) ? admin.fullName().trim() : "System Administrator";
            users.save(new AppUser(username, passwordEncoder.encode(admin.password()), fullName, Role.ADMIN, time.now()));
            log.info("Initial administrator account '{}' created", username);
        });

        if (DEVELOPMENT_PASSWORD.equals(admin.password())) {
            log.warn("The administrator is configured with the DEVELOPMENT password. "
                    + "Change APP_ADMIN_PASSWORD before production deployment.");
        }
    }
}
