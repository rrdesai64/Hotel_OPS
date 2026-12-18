package com.hotel.ops.service;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.function.Predicate;
import org.springframework.stereotype.Component;

/** Generates human-readable business identifiers that are unique according to the supplied check. */
@Component
public class CodeGenerator {

    private static final String LETTERS_AND_DIGITS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final String DIGITS = "0123456789";
    private final SecureRandom random = new SecureRandom();

    /** Example: RSV-20261218-K7QX */
    public String reservationNumber(Predicate<String> alreadyUsed) {
        for (int attempt = 0; attempt < 20; attempt++) {
            String candidate = "RSV-" + LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE)
                    + "-" + randomString(LETTERS_AND_DIGITS, 4);
            if (!alreadyUsed.test(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Could not generate a unique reservation number");
    }

    /** Example: GST-482913 */
    public String guestCode(Predicate<String> alreadyUsed) {
        for (int attempt = 0; attempt < 20; attempt++) {
            String candidate = "GST-" + randomString(DIGITS, 6);
            if (!alreadyUsed.test(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Could not generate a unique guest code");
    }

    private String randomString(String alphabet, int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(alphabet.charAt(random.nextInt(alphabet.length())));
        }
        return sb.toString();
    }
}
