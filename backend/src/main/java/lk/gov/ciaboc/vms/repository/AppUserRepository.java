package lk.gov.ciaboc.vms.repository;

import java.util.List;
import java.util.Optional;
import lk.gov.ciaboc.vms.domain.AppUser;
import lk.gov.ciaboc.vms.domain.Role;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {

    Optional<AppUser> findByUsernameIgnoreCase(String username);

    List<AppUser> findAllByOrderByFullNameAsc();

    boolean existsByUsernameIgnoreCase(String username);

    boolean existsByUsernameIgnoreCaseAndIdNot(String username, Long id);

    long countByRoleAndEnabledTrue(Role role);

    /** Checked on every authenticated request, so it reads two columns only. */
    @Query("select new lk.gov.ciaboc.vms.repository.UserSecurityState(u.enabled, u.securityStamp) from AppUser u where u.id = :id")
    Optional<UserSecurityState> findSecurityStateById(@Param("id") Long id);
}
