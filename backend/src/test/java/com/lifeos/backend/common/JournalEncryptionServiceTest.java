package com.lifeos.backend.common;

import org.junit.jupiter.api.Test;

import javax.crypto.Cipher;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JournalEncryptionServiceTest {

    private static final String TEST_KEY_1 = "base64:" + Base64.getEncoder().encodeToString("0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));
    private static final String TEST_KEY_2 = "base64:" + Base64.getEncoder().encodeToString("fedcba9876543210fedcba9876543210".getBytes(StandardCharsets.UTF_8));

    private JournalEncryptionService newService() {
        return new JournalEncryptionService(TEST_KEY_1, "k1", "", "", true);
    }

    @Test
    void encryptAndDecryptRoundTripWithUniqueNonces() {
        JournalEncryptionService service = newService();
        String plaintext = "Today I shipped multi-tenant security fixes.";

        String cipher1 = service.encrypt(plaintext);
        String cipher2 = service.encrypt(plaintext);

        assertThat(cipher1).startsWith("enc:v1:k1:");
        assertThat(cipher2).startsWith("enc:v1:k1:");
        assertThat(cipher1).isNotEqualTo(cipher2);
        assertThat(service.decrypt(cipher1)).isEqualTo(plaintext);
        assertThat(service.decrypt(cipher2)).isEqualTo(plaintext);
    }

    @Test
    void supportsUnicodeEmptyAndNullValues() {
        JournalEncryptionService service = newService();

        assertThat(service.encrypt(null)).isNull();
        assertThat(service.decrypt(null)).isNull();

        String emptyCipher = service.encrypt("");
        assertThat(emptyCipher).startsWith("enc:v1:k1:");
        assertThat(service.decrypt(emptyCipher)).isEmpty();

        String unicode = "Gratitude: 🙏 日本語 — Café & résumé 🚀";
        String unicodeCipher = service.encrypt(unicode);
        assertThat(service.decrypt(unicodeCipher)).isEqualTo(unicode);
    }

    @Test
    void rejectsMissingOrInvalidKeyLengths() {
        assertThatThrownBy(() -> new JournalEncryptionService("", "k1", "", "", true))
                .isInstanceOf(IllegalStateException.class);

        assertThatThrownBy(() -> new JournalEncryptionService("LifeOSSecretKey12", "k1", "", "", true))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("32 bytes");

        assertThatThrownBy(() -> new JournalEncryptionService("16bytekey1234567", "k1", "", "", true))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("32 bytes");
    }

    @Test
    void rejectsTamperedCiphertextInvalidNonceAndInvalidAuthTag() {
        JournalEncryptionService service = newService();
        String cipher = service.encrypt("Sensitive reflection");
        String prefix = "enc:v1:k1:";
        byte[] raw = Base64.getDecoder().decode(cipher.substring(prefix.length()));

        // Tamper with nonce (IV) byte
        byte[] badNonce = raw.clone();
        badNonce[0] ^= 0x01;
        String tamperedNonce = prefix + Base64.getEncoder().encodeToString(badNonce);
        assertThatThrownBy(() -> service.decrypt(tamperedNonce))
                .isInstanceOf(SecurityException.class);

        // Tamper with ciphertext byte
        byte[] badCipher = raw.clone();
        badCipher[12] ^= 0x01;
        String tamperedCipher = prefix + Base64.getEncoder().encodeToString(badCipher);
        assertThatThrownBy(() -> service.decrypt(tamperedCipher))
                .isInstanceOf(SecurityException.class);

        // Tamper with GCM auth tag byte (last byte)
        byte[] badTag = raw.clone();
        badTag[badTag.length - 1] ^= 0x01;
        String tamperedTag = prefix + Base64.getEncoder().encodeToString(badTag);
        assertThatThrownBy(() -> service.decrypt(tamperedTag))
                .isInstanceOf(SecurityException.class);

        // Truncated payload (< 12 IV + 16 tag)
        String truncated = prefix + Base64.getEncoder().encodeToString(new byte[20]);
        assertThatThrownBy(() -> service.decrypt(truncated))
                .isInstanceOf(SecurityException.class);

        // Non-base64 garbage after version prefix
        assertThatThrownBy(() -> service.decrypt(prefix + "!!!not-base64!!!"))
                .isInstanceOf(SecurityException.class);
    }

    @Test
    void rejectsWrongKeyOnDecryption() {
        JournalEncryptionService service1 = new JournalEncryptionService(TEST_KEY_1, "k1", "", "", true);
        JournalEncryptionService service2 = new JournalEncryptionService(TEST_KEY_2, "k1", "", "", true);

        String cipher = service1.encrypt("Secret journal");
        assertThatThrownBy(() -> service2.decrypt(cipher))
                .isInstanceOf(SecurityException.class);
    }

    @Test
    void supportsLegacyPlaintextAndLegacyAesEcbWithExplicitKey() throws Exception {
        String legacyEcbKey = "Legacy16ByteKey!";
        Cipher ecb = Cipher.getInstance("AES/ECB/PKCS5Padding");
        ecb.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(legacyEcbKey.getBytes(StandardCharsets.UTF_8), "AES"));
        String legacyCiphertext = Base64.getEncoder().encodeToString(
                ecb.doFinal("Legacy encrypted wins".getBytes(StandardCharsets.UTF_8))
        );

        JournalEncryptionService service = new JournalEncryptionService(
                TEST_KEY_1, "k1", "", legacyEcbKey, true
        );

        assertThat(service.decrypt("Legacy plain text entry")).isEqualTo("Legacy plain text entry");
        assertThat(service.decrypt(legacyCiphertext)).isEqualTo("Legacy encrypted wins");

        JournalEncryptionService strictService = new JournalEncryptionService(
                TEST_KEY_1, "k1", "", legacyEcbKey, false
        );
        assertThatThrownBy(() -> strictService.decrypt("Legacy plain text entry"))
                .isInstanceOf(SecurityException.class);
    }

    @Test
    void supportsKeyRotationWithPreviousKeys() {
        JournalEncryptionService oldService = new JournalEncryptionService(TEST_KEY_1, "k1", "", "", true);
        String oldCipher = oldService.encrypt("Written under k1");

        JournalEncryptionService rotatedService = new JournalEncryptionService(
                TEST_KEY_2, "k2", "k1=" + TEST_KEY_1, "", true
        );

        assertThat(rotatedService.decrypt(oldCipher)).isEqualTo("Written under k1");
        assertThat(rotatedService.isCurrentVersion(oldCipher)).isFalse();

        String newCipher = rotatedService.encrypt("Written under k2");
        assertThat(newCipher).startsWith("enc:v1:k2:");
        assertThat(rotatedService.isCurrentVersion(newCipher)).isTrue();
        assertThat(rotatedService.decrypt(newCipher)).isEqualTo("Written under k2");
    }

    @Test
    void supportsRandom256BitGeneratedKey() {
        byte[] randomBytes = new byte[32];
        new SecureRandom().nextBytes(randomBytes);
        String keySpec = "base64:" + Base64.getEncoder().encodeToString(randomBytes);
        JournalEncryptionService service = new JournalEncryptionService(keySpec, "k1", "", "", false);

        String cipher = service.encrypt("Random key test");
        assertThat(service.decrypt(cipher)).isEqualTo("Random key test");
    }
}
