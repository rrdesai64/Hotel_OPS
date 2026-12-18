package com.hotel.ops.service;

/** Small string helpers shared by the services. */
final class Text {

    private Text() {
    }

    /** Lower-cased, trimmed search term; empty when null. */
    static String norm(String value) {
        return value == null ? "" : value.trim().toLowerCase();
    }

    /** Case-insensitive "contains"; needle must already be normalised. */
    static boolean contains(String value, String needle) {
        return value != null && value.toLowerCase().contains(needle);
    }

    /** Trimmed value, or null when blank. */
    static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
