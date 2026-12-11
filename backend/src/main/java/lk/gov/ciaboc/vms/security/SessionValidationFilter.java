package lk.gov.ciaboc.vms.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import lk.gov.ciaboc.vms.repository.UserSecurityState;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Ends a signed-in session as soon as an administrator disables the account or changes its
 * username, role or password (the account's security stamp no longer matches the session's).
 * The request then continues anonymously and is answered with 401 by the authorization rules.
 * <p>
 * Created inside SecurityConfig, deliberately not a Spring bean, so it runs only in the
 * security filter chain and is not registered a second time as a servlet filter.
 */
public class SessionValidationFilter extends OncePerRequestFilter {

    private final AppUserRepository users;
    private final SecurityContextHolderStrategy contextHolder = SecurityContextHolder.getContextHolderStrategy();

    public SessionValidationFilter(AppUserRepository users) {
        this.users = users;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Authentication authentication = contextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof AppUserPrincipal principal) {
            boolean valid = users.findSecurityStateById(principal.getId())
                    .filter(UserSecurityState::enabled)
                    .filter(state -> state.securityStamp() == principal.getSecurityStamp())
                    .isPresent();
            if (!valid) {
                contextHolder.clearContext();
                HttpSession session = request.getSession(false);
                if (session != null) {
                    session.invalidate();
                }
            }
        }
        chain.doFilter(request, response);
    }
}
