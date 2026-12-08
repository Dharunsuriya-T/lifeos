package com.lifeos.backend.common;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Provides authenticated AES-256-GCM encryption for sensitive journal fields
 * with versioned payloads, key rotation, and safe legacy data handling.
 */
@Service
public class JournalEncryptionService {

    private static final Logger log = LoggerFactory.getLogger(JournalEncryptionService.class);

    public static final String VERSION_PREFIX = "enc:v1:";
    private static final String GCM_ALGORITHM = "AES/GCM/NoPadding";
    private static final String LEGACY_ECB_ALGORITHM = "AES/ECB/PKCS5Padding";
    private static final int AES_256_KEY_BYTES = 32;
    private static final int GCM_IV_BYTES = 12;
    private static final int GCM_TAG_BITS = 128;
    private static final int GCM_TAG_BYTES = GCM_TAG_BITS / 8;

    private final SecureRandom secureRandom = new SecureRandom();
    private final String activeKeyId;
    private final SecretKey activeKey;
    private final Map<String, SecretKey> decryptionKeys;
    private final SecretKey legacyKey;
    private final boolean allowLegacyPlaintext;

    @Autowired
    public JournalEncryptionService(
            @Value("${lifeos.encryption.key:}") String activeKeySpec,
            @Value("${lifeos.encryption.key-id:k1}") String activeKeyId,
            @Value("${lifeos.encryption.previous-keys:}") String previousKeysSpec,
            @Value("${lifeos.encryption.legacy-key:}") String legacyKeySpec,
            @Value("${lifeos.encryption.allow-legacy-plaintext:true}") boolean allowLegacyPlaintext
    ) {
        if (activeKeyId == null || activeKeyId.isBlank() || activeKeyId.contains(":")) {
            throw new IllegalStateException("Encryption key-id must be non-blank and must not contain ':'");
        }
        this.activeKeyId = activeKeyId.trim();
        this.activeKey = parseAes256Key(activeKeySpec, "lifeos.encryption.key");

        Map<String, SecretKey> keyMap = new LinkedHashMap<>();
        keyMap.put(this.activeKeyId, this.activeKey);
        if (previousKeysSpec != null && !previousKeysSpec.isBlank()) {
            for (String entry : previousKeysSpec.split(",")) {
                String trimmed = entry.trim();
                if (trimmed.isEmpty()) {
                    continue;
                }
                int eqIdx = trimmed.indexOf('=');
                if (eqIdx <= 0 || eqIdx == trimmed.length() - 1) {
                    throw new IllegalArgumentException(
                            "Invalid entry in lifeos.encryption.previous-keys; expected '<keyId>=<keySpec>'");
                }
                String oldKeyId = trimmed.substring(0, eqIdx).trim();
                String oldKeyVal = trimmed.substring(eqIdx + 1).trim();
                if (oldKeyId.contains(":")) {
                    throw new IllegalArgumentException("Previous keyId must not contain ':'");
                }
                keyMap.putIfAbsent(oldKeyId, parseAes256Key(oldKeyVal, "lifeos.encryption.previous-keys[" + oldKeyId + "]"));
            }
        }
        this.decryptionKeys = Collections.unmodifiableMap(keyMap);

        if (legacyKeySpec != null && !legacyKeySpec.isBlank()) {
            this.legacyKey = parseLegacyAesKey(legacyKeySpec);
        } else {
            this.legacyKey = null;
        }
        this.allowLegacyPlaintext = allowLegacyPlaintext;
    }

    public static SecretKey parseAes256Key(String keySpec, String sourceName) {
        if (keySpec == null || keySpec.isBlank()) {
            throw new IllegalStateException(
                    "CRITICAL SECURITY FAILURE: Encryption key '" + sourceName + "' is missing or blank.");
        }
        String trimmed = keySpec.trim();
        byte[] raw;
        if (trimmed.startsWith("base64:")) {
            String b64 = trimmed.substring("base64:".length());
            try {
                raw = Base64.getDecoder().decode(b64);
            } catch (IllegalArgumentException e) {
                throw new IllegalArgumentException("Invalid base64 encoding for '" + sourceName + "'", e);
            }
        } else {
            raw = trimmed.getBytes(StandardCharsets.UTF_8);
        }
        if (raw.length != AES_256_KEY_BYTES) {
            throw new IllegalArgumentException(
                    "AES-256 encryption key '" + sourceName + "' must be exactly 32 bytes (256 bits). Provided: "
                            + raw.length + " bytes");
        }
        return new SecretKeySpec(raw, "AES");
    }

    private static SecretKey parseLegacyAesKey(String keySpec) {
        String trimmed = keySpec.trim();
        byte[] raw = trimmed.startsWith("base64:")
                ? Base64.getDecoder().decode(trimmed.substring("base64:".length()))
                : trimmed.getBytes(StandardCharsets.UTF_8);
        if (raw.length != 16 && raw.length != 24 && raw.length != 32) {
            throw new IllegalArgumentException(
                    "Legacy AES key must be 16, 24, or 32 bytes. Provided: " + raw.length + " bytes");
        }
        return new SecretKeySpec(raw, "AES");
    }

    public String getActiveKeyId() {
        return activeKeyId;
    }

    public boolean isCurrentVersion(String dbValue) {
        return dbValue != null && dbValue.startsWith(VERSION_PREFIX + activeKeyId + ":");
    }

    public String encrypt(String plaintext) {
        if (plaintext == null) {
            return null;
        }
        try {
            byte[] iv = new byte[GCM_IV_BYTES];
            secureRandom.nextBytes(iv);

            Cipher cipher = Cipher.getInstance(GCM_ALGORITHM);
            cipher.init(Cipher.ENCRYPT_MODE, activeKey, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] cipherBytes = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));

            ByteBuffer buffer = ByteBuffer.allocate(iv.length + cipherBytes.length);
            buffer.put(iv);
            buffer.put(cipherBytes);

            String encodedPayload = Base64.getEncoder().encodeToString(buffer.array());
            return VERSION_PREFIX + activeKeyId + ":" + encodedPayload;
        } catch (Exception e) {
            throw new SecurityException("AES-256-GCM encryption failed", e);
        }
    }

    public String decrypt(String dbValue) {
        if (dbValue == null) {
            return null;
        }
        if (dbValue.startsWith(VERSION_PREFIX)) {
            return decryptVersionedGcm(dbValue);
        }
        return decryptLegacyOrPlaintext(dbValue);
    }

    private String decryptVersionedGcm(String dbValue) {
        String remainder = dbValue.substring(VERSION_PREFIX.length());
        int separatorIdx = remainder.indexOf(':');
        if (separatorIdx <= 0 || separatorIdx == remainder.length() - 1) {
            throw new SecurityException("Malformed versioned ciphertext header");
        }
        String keyId = remainder.substring(0, separatorIdx);
        String payloadB64 = remainder.substring(separatorIdx + 1);

        SecretKey key = decryptionKeys.get(keyId);
        if (key == null) {
            throw new SecurityException("Unknown encryption keyId '" + keyId + "'");
        }

        byte[] decoded;
        try {
            decoded = Base64.getDecoder().decode(payloadB64);
        } catch (IllegalArgumentException e) {
            throw new SecurityException("Corrupted base64 ciphertext payload", e);
        }

        if (decoded.length < GCM_IV_BYTES + GCM_TAG_BYTES) {
            throw new SecurityException("Ciphertext payload too short for nonce and GCM authentication tag");
        }

        return decryptGcmBytes(decoded, key);
    }

    private String decryptGcmBytes(byte[] combined, SecretKey key) {
        try {
            byte[] iv = new byte[GCM_IV_BYTES];
            System.arraycopy(combined, 0, iv, 0, GCM_IV_BYTES);
            byte[] cipherText = new byte[combined.length - GCM_IV_BYTES];
            System.arraycopy(combined, GCM_IV_BYTES, cipherText, 0, cipherText.length);

            Cipher cipher = Cipher.getInstance(GCM_ALGORITHM);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(GCM_TAG_BITS, iv));
            byte[] plainBytes = cipher.doFinal(cipherText);
            return new String(plainBytes, StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new SecurityException("Failed to authenticate or decrypt AES-GCM payload", e);
        }
    }

    private String decryptLegacyOrPlaintext(String dbValue) {
        // 1. Check if dbValue is unprefixed AES-GCM from an intermediate format (authenticated by GCM tag)
        byte[] decoded = tryDecodeBase64(dbValue);
        if (decoded != null && decoded.length >= GCM_IV_BYTES + GCM_TAG_BYTES) {
            for (SecretKey candidate : decryptionKeys.values()) {
                try {
                    return decryptGcmBytes(decoded, candidate);
                } catch (SecurityException ignored) {
                    // Tag mismatch: not unprefixed GCM under this key
                }
            }
        }

        // 2. Check legacy AES/ECB/PKCS5Padding if legacy key is explicitly configured
        if (legacyKey != null && decoded != null && decoded.length >= 16 && decoded.length % 16 == 0) {
            try {
                Cipher legacyCipher = Cipher.getInstance(LEGACY_ECB_ALGORITHM);
                legacyCipher.init(Cipher.DECRYPT_MODE, legacyKey);
                byte[] plainBytes = legacyCipher.doFinal(decoded);
                return new String(plainBytes, StandardCharsets.UTF_8);
            } catch (Exception e) {
                log.debug("Legacy AES/ECB decryption did not match; evaluating legacy plaintext fallback");
            }
        }

        if (allowLegacyPlaintext) {
            return dbValue;
        }
        throw new SecurityException("Unencrypted or unrecognized legacy journal format is rejected in strict mode");
    }

    private byte[] tryDecodeBase64(String value) {
        if (value.isEmpty() || value.length() % 4 != 0) {
            return null;
        }
        try {
            return Base64.getDecoder().decode(value);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
