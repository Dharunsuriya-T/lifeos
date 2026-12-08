package com.lifeos.backend.common;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

@Component
@Converter
public class CryptoConverter implements AttributeConverter<String, String> {

    private static volatile JournalEncryptionService staticFallbackService;

    private final JournalEncryptionService injectedService;

    public CryptoConverter() {
        this.injectedService = null;
    }

    @Autowired
    public CryptoConverter(JournalEncryptionService journalEncryptionService) {
        this.injectedService = journalEncryptionService;
        staticFallbackService = journalEncryptionService;
    }

    public static void registerService(JournalEncryptionService service) {
        staticFallbackService = service;
    }

    public static void clearService() {
        staticFallbackService = null;
    }

    private JournalEncryptionService resolveService() {
        JournalEncryptionService service = injectedService != null ? injectedService : staticFallbackService;
        if (service == null) {
            throw new IllegalStateException(
                    "JournalEncryptionService is not initialized. Ensure EncryptionConfig / Spring context is active.");
        }
        return service;
    }

    @Override
    public String convertToDatabaseColumn(String attribute) {
        return resolveService().encrypt(attribute);
    }

    @Override
    public String convertToEntityAttribute(String dbData) {
        return resolveService().decrypt(dbData);
    }
}
