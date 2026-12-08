package com.lifeos.backend.security;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import com.lifeos.backend.exception.InvalidCredentialsException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Set;

@Service
public class GoogleTokenService {

    private static final Set<String> VALID_ISSUERS = Set.of("accounts.google.com", "https://accounts.google.com");

    private final GoogleIdTokenVerifier verifier;
    private final String expectedClientId;

    @Autowired
    public GoogleTokenService(@Value("${google.client-id}") String clientId) {
        this(
                new GoogleIdTokenVerifier.Builder(
                        new NetHttpTransport.Builder()
                                .setConnectionFactory(url -> {
                                    java.net.HttpURLConnection conn = (java.net.HttpURLConnection) url.openConnection();
                                    conn.setConnectTimeout(5000);
                                    conn.setReadTimeout(5000);
                                    return conn;
                                })
                                .build(),
                        GsonFactory.getDefaultInstance()
                )
                        .setAudience(Collections.singletonList(clientId))
                        .build(),
                clientId
        );
    }

    GoogleTokenService(GoogleIdTokenVerifier verifier, String expectedClientId) {
        this.verifier = verifier;
        this.expectedClientId = expectedClientId;
    }

    public GoogleIdToken.Payload verify(String idTokenString) {
        if (idTokenString == null || idTokenString.isBlank()) {
            throw new InvalidCredentialsException("Google ID token is required");
        }
        if (expectedClientId == null || expectedClientId.isBlank()) {
            throw new IllegalStateException("Google client ID is not configured");
        }

        GoogleIdToken idToken;
        try {
            idToken = verifier.verify(idTokenString);
        } catch (GeneralSecurityException | IOException | IllegalArgumentException e) {
            throw new InvalidCredentialsException("Invalid Google ID token");
        }

        if (idToken == null) {
            throw new InvalidCredentialsException("Invalid or expired Google ID token");
        }

        GoogleIdToken.Payload payload = idToken.getPayload();
        if (payload == null) {
            throw new InvalidCredentialsException("Invalid Google token payload");
        }

        String issuer = payload.getIssuer();
        if (issuer == null || !VALID_ISSUERS.contains(issuer)) {
            throw new InvalidCredentialsException("Invalid Google token issuer");
        }

        List<String> audiences = payload.getAudienceAsList();
        if (audiences == null || !audiences.contains(expectedClientId)) {
            throw new InvalidCredentialsException("Invalid Google token audience");
        }

        Long expSeconds = payload.getExpirationTimeSeconds();
        if (expSeconds == null || Instant.ofEpochSecond(expSeconds).isBefore(Instant.now())) {
            throw new InvalidCredentialsException("Expired Google ID token");
        }

        if (!Boolean.TRUE.equals(payload.getEmailVerified())) {
            throw new InvalidCredentialsException("Google account email is not verified");
        }

        String email = payload.getEmail();
        if (email == null || email.isBlank()) {
            throw new InvalidCredentialsException("Google token did not provide an email");
        }

        return payload;
    }
}
