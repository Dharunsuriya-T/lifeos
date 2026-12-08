package com.lifeos.backend.config;

import com.lifeos.backend.common.CryptoConverter;
import com.lifeos.backend.common.CryptoUtils;
import com.lifeos.backend.common.JournalEncryptionService;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;

@Configuration
@RequiredArgsConstructor
public class EncryptionConfig {

    private final JournalEncryptionService journalEncryptionService;

    @PostConstruct
    public void init() {
        CryptoConverter.registerService(journalEncryptionService);
        CryptoUtils.setService(journalEncryptionService);
    }

    @PreDestroy
    public void destroy() {
        CryptoConverter.clearService();
        CryptoUtils.clearService();
    }
}
