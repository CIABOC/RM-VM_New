package lk.gov.ciaboc.vms.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.List;
import lk.gov.ciaboc.vms.dto.AdminDtos.PasswordResetRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.UserCreateRequest;
import lk.gov.ciaboc.vms.dto.AdminDtos.UserResponse;
import lk.gov.ciaboc.vms.dto.AdminDtos.UserUpdateRequest;
import lk.gov.ciaboc.vms.security.AppUserPrincipal;
import lk.gov.ciaboc.vms.security.SessionPrincipalRefresher;
import lk.gov.ciaboc.vms.service.UserAdminService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** User account management. Restricted to administrators in SecurityConfig (/api/admin/**). */
@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {

    private final UserAdminService userAdmin;
    private final SessionPrincipalRefresher sessionRefresher;

    public AdminUserController(UserAdminService userAdmin, SessionPrincipalRefresher sessionRefresher) {
        this.userAdmin = userAdmin;
        this.sessionRefresher = sessionRefresher;
    }

    @GetMapping
    public List<UserResponse> list() {
        return userAdmin.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse create(@Valid @RequestBody UserCreateRequest body) {
        return userAdmin.create(body);
    }

    @PutMapping("/{id}")
    public UserResponse update(@PathVariable Long id, @Valid @RequestBody UserUpdateRequest body,
                               @AuthenticationPrincipal AppUserPrincipal acting,
                               HttpServletRequest request, HttpServletResponse response) {
        UserResponse result = userAdmin.update(id, body, acting.getId());
        refreshIfOwnAccount(id, acting, request, response);
        return result;
    }

    @PostMapping("/{id}/password")
    public UserResponse resetPassword(@PathVariable Long id, @Valid @RequestBody PasswordResetRequest body,
                                      @AuthenticationPrincipal AppUserPrincipal acting,
                                      HttpServletRequest request, HttpServletResponse response) {
        UserResponse result = userAdmin.resetPassword(id, body.password());
        refreshIfOwnAccount(id, acting, request, response);
        return result;
    }

    /** Administrators editing their own account stay signed in on this session. */
    private void refreshIfOwnAccount(Long id, AppUserPrincipal acting, HttpServletRequest request, HttpServletResponse response) {
        if (id.equals(acting.getId())) {
            sessionRefresher.refresh(id, request, response);
        }
    }
}
