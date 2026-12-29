package com.entreprise.formation.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

class PasswordPolicyTest {
    @Test
    void acceptsLongPasswordWithLetterAndDigit() {
        assertNull(PasswordPolicy.check("Formation2026"));
    }

    @Test
    void rejectsTooShortOrNull() {
        assertNotNull(PasswordPolicy.check("abc123"));
        assertNotNull(PasswordPolicy.check(null));
    }

    @Test
    void rejectsPasswordsWithoutDigitOrLetter() {
        assertNotNull(PasswordPolicy.check("uniquementdeslettres"));
        assertNotNull(PasswordPolicy.check("12345678901234"));
    }

    @Test
    void rejectsTooLongPassword() {
        assertNotNull(PasswordPolicy.check("a1".repeat(40)));
    }
}
