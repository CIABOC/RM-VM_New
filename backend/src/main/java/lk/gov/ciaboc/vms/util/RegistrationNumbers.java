package lk.gov.ciaboc.vms.util;

import java.util.Locale;

/**
 * Vehicle registration numbers, e.g. "WP CAB-1234" or "19-5678". The number is shown as typed
 * (upper case, single spaces); its key keeps letters and digits only, so "wp cab 1234" and
 * "WP CAB-1234" are recognised as the same vehicle (unique index ux_vehicle_registration).
 */
public final class RegistrationNumbers {

    private RegistrationNumbers() {
    }

    /** Display form: trimmed, upper case, single spaces around words; hyphens kept. */
    public static String normalize(String raw) {
        if (raw == null) {
            return "";
        }
        return raw.trim().toUpperCase(Locale.ROOT).replaceAll("\\s+", " ").replaceAll("\\s*-\\s*", "-");
    }

    /** Comparison key: letters and digits only, upper case. */
    public static String key(String raw) {
        return raw == null ? "" : raw.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
    }

    /** Letters, digits, spaces and hyphens; starts and ends with a letter or digit; at least 2 letters/digits. */
    public static boolean isValid(String normalized) {
        return normalized != null
                && normalized.matches("^[A-Z0-9](?:[A-Z0-9 -]{0,18}[A-Z0-9])?$")
                && key(normalized).length() >= 2;
    }
}
