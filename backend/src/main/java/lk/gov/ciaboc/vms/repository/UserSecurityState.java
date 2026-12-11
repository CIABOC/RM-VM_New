package lk.gov.ciaboc.vms.repository;

/** The parts of an account that decide whether an existing session is still valid. */
public record UserSecurityState(boolean enabled, long securityStamp) {
}
