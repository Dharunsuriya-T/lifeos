package com.lifeos.backend.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RateLimitingFilter extends OncePerRequestFilter {

    private static final int MAX_REQUESTS_PER_MINUTE = 10;
    private static final long ONE_MINUTE_IN_MILLIS = 60 * 1000L;

    @Value("${lifeos.rate-limit.auth.enabled:true}")
    private boolean authRateLimitEnabled;

    // IP -> Deque of request timestamps (in milliseconds)
    private final Map<String, Deque<Long>> requestLogs = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String path = request.getRequestURI();

        // Rate limit /auth/login and /auth/register endpoints only
        if (authRateLimitEnabled && isAuthRateLimitedPath(path)) {
            String clientIp = getClientIp(request);
            long currentTime = System.currentTimeMillis();

            Deque<Long> timestamps = requestLogs.computeIfAbsent(clientIp, k -> new ArrayDeque<>());

            synchronized (timestamps) {
                // Remove timestamps older than 1 minute
                while (!timestamps.isEmpty() && (currentTime - timestamps.peekFirst()) > ONE_MINUTE_IN_MILLIS) {
                    timestamps.pollFirst();
                }

                if (timestamps.size() >= MAX_REQUESTS_PER_MINUTE) {
                    response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    String jsonResponse = String.format(
                        "{\"timestamp\":\"%s\",\"status\":429,\"message\":\"Too many authentication requests. Please try again in 1 minute.\"}",
                        Instant.now()
                    );
                    response.getWriter().write(jsonResponse);
                    return;
                }

                timestamps.addLast(currentTime);
            }
        }

        filterChain.doFilter(request, response);
    }

    private boolean isAuthRateLimitedPath(String path) {
        return path != null && (path.endsWith("/auth/login") || path.endsWith("/auth/register"));
    }

    private String getClientIp(HttpServletRequest request) {
        String xForwardedFor = request.getHeader("X-Forwarded-For");
        if (xForwardedFor != null && !xForwardedFor.isBlank()) {
            return xForwardedFor.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
