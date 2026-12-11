package lk.gov.ciaboc.vms.util;

import java.util.regex.Pattern;

/** Normalisation and validation of phone numbers (local Sri Lankan or international). */
public final class PhoneNumbers {

    /** Optional leading +, then 9-15 digits, e.g. 0771234567, +94771234567, 0112345678. */
    private static final Pattern VALID = Pattern.compile("^\\+?[0-9]{9,15}$");
    private static final Pattern SEPARATORS = Pattern.compile("[\\s\\-().]");

    private PhoneNumbers() {
    }

    public static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        return SEPARATORS.matcher(raw.trim()).replaceAll("");
    }

    public static boolean isValid(String normalized) {
        return normalized != null && VALID.matcher(normalized).matches();
    }
}
