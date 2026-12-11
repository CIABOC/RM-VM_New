package lk.gov.ciaboc.vms.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lk.gov.ciaboc.vms.repository.AppUserRepository;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Changing an account's password, username or role bumps its security stamp, which signs out
 * every session of that account (SessionValidationFilter). When users change their own account,
 * this re-issues the principal of the session making the change so that session stays signed in.
 */
@Component
public class SessionPrincipalRefresher {

    private final AppUserRepository users;
    private final SecurityContextRepository contextRepository;
    private final SecurityContextHolderStrategy contextHolder = SecurityContextHolder.getContextHolderStrategy();

    public SessionPrincipalRefresher(AppUserRepository users, SecurityContextRepository contextRepository) {
        this.users = users;
        this.contextRepository = contextRepository;
    }

    @Transactional(readOnly = true)
    public void refresh(Long userId, HttpServletRequest request, HttpServletResponse response) {
        users.findById(userId).ifPresent(user -> {
            AppUserPrincipal principal = new AppUserPrincipal(user);
            principal.eraseCredentials();
            SecurityContext context = contextHolder.createEmptyContext();
            context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities()));
            contextHolder.setContext(context);
            contextRepository.saveContext(context, request, response);
        });
    }
}
