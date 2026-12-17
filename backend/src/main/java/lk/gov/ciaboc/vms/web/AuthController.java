package lk.gov.ciaboc.vms.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lk.gov.ciaboc.vms.domain.SystemModule;
import lk.gov.ciaboc.vms.dto.AuthDtos.LoginRequest;
import lk.gov.ciaboc.vms.exception.ModuleAccessDeniedException;
import lk.gov.ciaboc.vms.dto.AuthDtos.PasswordChangeRequest;
import lk.gov.ciaboc.vms.dto.AuthDtos.UserResponse;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import lk.gov.ciaboc.vms.security.LoginAttemptService;
import lk.gov.ciaboc.vms.security.SessionPrincipalRefresher;
import lk.gov.ciaboc.vms.service.AccountService;
import lk.gov.ciaboc.vms.service.AuditService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository contextRepository;
    private final LoginAttemptService loginAttempts;
    private final AuditService audit;
    private final AccountService account;
    private final SessionPrincipalRefresher sessionRefresher;
    private final SecurityContextHolderStrategy contextHolder = SecurityContextHolder.getContextHolderStrategy();

    public AuthController(AuthenticationManager authenticationManager, SecurityContextRepository contextRepository,
                          LoginAttemptService loginAttempts, AuditService audit, AccountService account,
                          SessionPrincipalRefresher sessionRefresher) {
        this.authenticationManager = authenticationManager;
        this.contextRepository = contextRepository;
        this.loginAttempts = loginAttempts;
        this.audit = audit;
        this.account = account;
        this.sessionRefresher = sessionRefresher;
    }

    /** Issues the CSRF cookie before the first state-changing request (sign-in). */
    @GetMapping("/csrf")
    public ResponseEntity<Void> csrf() {
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/login")
    public UserResponse login(@Valid @RequestBody LoginRequest body, HttpServletRequest request,
                              HttpServletResponse response) {
        String username = body.username().trim();
        if (loginAttempts.isLocked(username)) {
            audit.recordIndependently(username, AuditService.LOGIN_LOCKED, "USER", username, null);
            throw new LockedException("Too many failed sign-in attempts. Try again in 15 minutes.");
        }
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(username, body.password()));
        } catch (AuthenticationException ex) {
            loginAttempts.recordFailure(username);
            audit.recordIndependently(username, AuditService.LOGIN_FAILURE, "USER", username, ex.getClass().getSimpleName());
            throw ex;
        }
        loginAttempts.recordSuccess(username);

        // Each sign-in page belongs to one module; refuse roles that may not use it (no session is created).
        AppUserPrincipal authenticated = (AppUserPrincipal) authentication.getPrincipal();
        if (body.module() != null && !body.module().permits(authenticated.getRole())) {
            audit.recordIndependently(authenticated.getUsername(), AuditService.LOGIN_DENIED_MODULE, "USER",
                    authenticated.getUsername(), "module=%s role=%s".formatted(body.module(), authenticated.getRole()));
            throw new ModuleAccessDeniedException(body.module() == SystemModule.VEHICLE
                    ? "This account does not have access to the Vehicle Management System."
                    : "This account is for the Vehicle Management System. Sign in on the Vehicle Management sign-in page.");
        }

        // New session id on sign-in (session fixation protection), then store the security context.
        request.getSession(true);
        request.changeSessionId();
        SecurityContext context = contextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        contextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);

        AppUserPrincipal principal = (AppUserPrincipal) authentication.getPrincipal();
        audit.recordIndependently(principal.getUsername(), AuditService.LOGIN_SUCCESS, "USER", principal.getUsername(), null);
        return toResponse(principal);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(Authentication authentication, HttpServletRequest request,
                                       HttpServletResponse response) {
        if (authentication != null) {
            audit.recordIndependently(authentication.getName(), AuditService.LOGOUT, "USER", authentication.getName(), null);
        }
        new SecurityContextLogoutHandler().logout(request, response, authentication);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal AppUserPrincipal principal) {
        return toResponse(principal);
    }

    /** Any signed-in user changes their own password. Their other sessions are signed out; this one stays. */
    @PostMapping("/password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody PasswordChangeRequest body,
                                               @AuthenticationPrincipal AppUserPrincipal principal,
                                               HttpServletRequest request, HttpServletResponse response) {
        account.changeOwnPassword(principal.getId(), body.currentPassword(), body.newPassword());
        sessionRefresher.refresh(principal.getId(), request, response);
        return ResponseEntity.noContent().build();
    }

    private static UserResponse toResponse(AppUserPrincipal p) {
        return new UserResponse(p.getId(), p.getUsername(), p.getFullName(), p.getRole());
    }
}
