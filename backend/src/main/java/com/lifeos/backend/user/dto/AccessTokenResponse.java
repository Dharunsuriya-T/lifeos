package com.lifeos.backend.user.dto;

public record AccessTokenResponse(
        String accessToken,
        String refreshToken
) {}
