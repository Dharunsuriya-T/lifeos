package com.lifeos.backend.common;

/**
 * Backward-compatible facade delegating to the configured JournalEncryptionService.
 * Do not call outside a configured encryption lifecycle.
 */
public final class CryptoUtils {

    private static volatile JournalEncryptionService delegate;

    private CryptoUtils() {}

    public static void setService(JournalEncryptionService service) {
        delegate = service;
    }

    public static void clearService() {
        delegate = null;
    }

    public static void setSecretKey(String key) {
        JournalEncryptionService service = new JournalEncryptionService(key, "k1", "", "", true);
        delegate = service;
        CryptoConverter.registerService(service);
    }

    public static String encrypt(String value) {
        return requireService().encrypt(value);
    }

    public static String decrypt(String encryptedValue) {
        return requireService().decrypt(encryptedValue);
    }

    private static JournalEncryptionService requireService() {
        JournalEncryptionService service = delegate;
        if (service == null) {
            throw new IllegalStateException(
                    "CRITICAL SECURITY ERROR: JournalEncryptionService is not initialized.");
        }
        return service;
    }
}
