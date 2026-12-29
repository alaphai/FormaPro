package com.entreprise.formation.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class JwtServiceTest {
    private static final String SECRET = "0123456789abcdef0123456789abcdef";

    @Test
    void generateThenParseKeepsSubjectAndRoles() {
        JwtService service = new JwtService(SECRET, 60_000);
        String token = service.generate("lina@exemple.com", List.of("ADMIN", "MANAGER"));

        Claims claims = service.parse(token);
        assertEquals("lina@exemple.com", claims.getSubject());
        assertEquals(List.of("ADMIN", "MANAGER"), claims.get("roles", List.class));
    }

    @Test
    void shortSecretIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> new JwtService("trop-court", 1000));
    }

    @Test
    void tamperedTokenIsRejected() {
        JwtService service = new JwtService(SECRET, 60_000);
        String token = service.generate("lina@exemple.com", List.of("ADMIN"));
        assertThrows(JwtException.class, () -> service.parse(token + "x"));
    }

    @Test
    void expiredTokenIsRejected() {
        JwtService service = new JwtService(SECRET, -1000);
        String token = service.generate("lina@exemple.com", List.of("ADMIN"));
        assertThrows(JwtException.class, () -> service.parse(token));
    }
}
