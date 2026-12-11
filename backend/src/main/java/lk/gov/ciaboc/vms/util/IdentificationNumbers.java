package lk.gov.ciaboc.vms.util;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/** Normalisation, validation and masking of NIC / passport numbers. */
public final class IdentificationNumbers {

    /** Old NIC (9 digits + V/X), new NIC (12 digits) or a passport number (5-20 letters/digits). */
    private static final Pattern VALID = Pattern.compile("^[A-Z0-9]{5,20}$");
    private static final Pattern SEPARATORS = Pattern.compile("[\\s\\-/]");

    private IdentificationNumbers() {
    }

    /** Upper-case and strip spaces, hyphens and slashes so the same document always matches. */
    public static String normalize(String raw) {
        if (raw == null) {
            return null;
        }
        return SEPARATORS.matcher(raw.trim()).replaceAll("").toUpperCase(Locale.ROOT);
    }

    public static boolean isValid(String normalized) {
        return normalized != null && VALID.matcher(normalized).matches();
    }

    private static final Pattern OLD_NIC = Pattern.compile("^\\d{9}[VX]$");
    private static final Pattern NEW_NIC = Pattern.compile("^\\d{12}$");
    private static final int[] NIC_MONTH_DAYS = {31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};

    /**
     * Decodes the date of birth from a Sri Lankan NIC (old 9 digits + V/X, or new 12 digits).
     * The day-of-year counts February as 29 days in every year, and female numbers add 500.
     * Returns empty for a passport number or a NIC that does not decode to a real past date.
     */
    public static Optional<LocalDate> dateOfBirthFromNic(String normalized, LocalDate today) {
        if (normalized == null) {
            return Optional.empty();
        }
        int year;
        int dayCode;
        if (OLD_NIC.matcher(normalized).matches()) {
            year = 1900 + Integer.parseInt(normalized.substring(0, 2));
            dayCode = Integer.parseInt(normalized.substring(2, 5));
        } else if (NEW_NIC.matcher(normalized).matches()) {
            year = Integer.parseInt(normalized.substring(0, 4));
            dayCode = Integer.parseInt(normalized.substring(4, 7));
        } else {
            return Optional.empty();
        }
        int day = dayCode > 500 ? dayCode - 500 : dayCode;
        if (year < 1900 || day < 1 || day > 366) {
            return Optional.empty();
        }
        int month = 0;
        while (month < 12 && day > NIC_MONTH_DAYS[month]) {
            day -= NIC_MONTH_DAYS[month];
            month++;
        }
        if (month >= 12) {
            return Optional.empty();
        }
        try {
            LocalDate date = LocalDate.of(year, month + 1, day);
            return date.isBefore(today) ? Optional.of(date) : Optional.empty();
        } catch (DateTimeException e) {
            return Optional.empty(); // 29 February in a non-leap year
        }
    }

    /** Masks the middle of the number, e.g. 199012345678 -> 19*******678, for list views. */
    public static String mask(String value) {
        if (value == null) {
            return null;
        }
        int length = value.length();
        if (length <= 5) {
            return "*".repeat(length);
        }
        int keepStart = 2;
        int keepEnd = 3;
        return value.substring(0, keepStart) + "*".repeat(length - keepStart - keepEnd) + value.substring(length - keepEnd);
    }
}
