package com.entreprise.formation.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LoginAttemptServiceTest {
    @Test
    void blocksAfterMaxFailures() {
        LoginAttemptService service = new LoginAttemptService();
        for (int i = 0; i < LoginAttemptService.MAX_FAILURES - 1; i++) service.failure("ip|a@b.com");
        assertFalse(service.isBlocked("ip|a@b.com"));
        service.failure("ip|a@b.com");
        assertTrue(service.isBlocked("ip|a@b.com"));
        assertFalse(service.isBlocked("ip|autre@b.com"));
    }

    @Test
    void successResetsCounter() {
        LoginAttemptService service = new LoginAttemptService();
        for (int i = 0; i < LoginAttemptService.MAX_FAILURES; i++) service.failure("k");
        assertTrue(service.isBlocked("k"));
        service.success("k");
        assertFalse(service.isBlocked("k"));
    }
}
