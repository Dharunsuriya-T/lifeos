package com.lifeos.backend.security;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.lifeos.backend.exception.InvalidCredentialsException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.security.GeneralSecurityException;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GoogleTokenServiceTest {

    private static final String CLIENT_ID = "test-client-id.apps.googleusercontent.com";

    @Mock
    private GoogleIdTokenVerifier verifier;

    private GoogleTokenService googleTokenService;

    @BeforeEach
    void setUp() {
        googleTokenService = new GoogleTokenService(verifier, CLIENT_ID);
    }

    private GoogleIdToken mockToken(String issuer, Object audience, Long expSeconds, Boolean emailVerified, String email) {
        GoogleIdToken token = mock(GoogleIdToken.class);
        GoogleIdToken.Payload payload = new GoogleIdToken.Payload();
        payload.setIssuer(issuer);
        payload.setAudience(audience);
        payload.setExpirationTimeSeconds(expSeconds);
        payload.setEmailVerified(emailVerified);
        payload.setEmail(email);
        when(token.getPayload()).thenReturn(payload);
        return token;
    }

    @Test
    void verifyAcceptsValidGoogleCredential() throws Exception {
        long future = Instant.now().plusSeconds(3600).getEpochSecond();
        GoogleIdToken token = mockToken("https://accounts.google.com", List.of(CLIENT_ID), future, true, "alice@gmail.com");
        when(verifier.verify("valid-token")).thenReturn(token);

        GoogleIdToken.Payload payload = googleTokenService.verify("valid-token");

        assertThat(payload.getEmail()).isEqualTo("alice@gmail.com");
        assertThat(payload.getEmailVerified()).isTrue();
    }

    @Test
    void verifyRejectsInvalidOrNullVerification() throws Exception {
        when(verifier.verify("invalid-token")).thenReturn(null);

        assertThatThrownBy(() -> googleTokenService.verify("invalid-token"))
                .isInstanceOf(InvalidCredentialsException.class);
    }

    @Test
    void verifyRejectsSecurityExceptionFromVerifier() throws Exception {
        when(verifier.verify("tampered-token")).thenThrow(new GeneralSecurityException("Bad signature"));

        assertThatThrownBy(() -> googleTokenService.verify("tampered-token"))
                .isInstanceOf(InvalidCredentialsException.class);
    }

    @Test
    void verifyRejectsExpiredCredential() throws Exception {
        long past = Instant.now().minusSeconds(60).getEpochSecond();
        GoogleIdToken token = mockToken("https://accounts.google.com", List.of(CLIENT_ID), past, true, "alice@gmail.com");
        when(verifier.verify("expired-token")).thenReturn(token);

        assertThatThrownBy(() -> googleTokenService.verify("expired-token"))
                .isInstanceOf(InvalidCredentialsException.class)
                .hasMessageContaining("Expired");
    }

    @Test
    void verifyRejectsIncorrectAudience() throws Exception {
        long future = Instant.now().plusSeconds(3600).getEpochSecond();
        GoogleIdToken token = mockToken("https://accounts.google.com", List.of("other-client-id"), future, true, "alice@gmail.com");
        when(verifier.verify("wrong-aud-token")).thenReturn(token);

        assertThatThrownBy(() -> googleTokenService.verify("wrong-aud-token"))
                .isInstanceOf(InvalidCredentialsException.class)
                .hasMessageContaining("audience");
    }

    @Test
    void verifyRejectsInvalidIssuer() throws Exception {
        long future = Instant.now().plusSeconds(3600).getEpochSecond();
        GoogleIdToken token = mockToken("https://evil.example.com", List.of(CLIENT_ID), future, true, "alice@gmail.com");
        when(verifier.verify("wrong-iss-token")).thenReturn(token);

        assertThatThrownBy(() -> googleTokenService.verify("wrong-iss-token"))
                .isInstanceOf(InvalidCredentialsException.class)
                .hasMessageContaining("issuer");
    }

    @Test
    void verifyRejectsUnverifiedEmail() throws Exception {
        long future = Instant.now().plusSeconds(3600).getEpochSecond();
        GoogleIdToken token = mockToken("https://accounts.google.com", List.of(CLIENT_ID), future, false, "alice@gmail.com");
        when(verifier.verify("unverified-token")).thenReturn(token);

        assertThatThrownBy(() -> googleTokenService.verify("unverified-token"))
                .isInstanceOf(InvalidCredentialsException.class)
                .hasMessageContaining("not verified");
    }
}
