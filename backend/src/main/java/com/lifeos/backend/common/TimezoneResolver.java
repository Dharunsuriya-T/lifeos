package com.lifeos.backend.common;

import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.zone.ZoneRulesException;

public final class TimezoneResolver {

    private TimezoneResolver() {}

    public static ZoneId resolveZoneId(String ianaTimeZone) {
        if (ianaTimeZone == null || ianaTimeZone.isBlank()) {
            return ZoneOffset.UTC;
        }
        try {
            return ZoneId.of(ianaTimeZone.trim());
        } catch (ZoneRulesException e) {
            throw new IllegalArgumentException("Invalid IANA timezone: " + ianaTimeZone);
        }
    }
}
