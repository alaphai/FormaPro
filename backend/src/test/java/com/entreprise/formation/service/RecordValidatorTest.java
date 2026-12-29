package com.entreprise.formation.service;

import com.entreprise.formation.model.Employee;
import com.entreprise.formation.model.Training;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.LinkedHashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RecordValidatorTest {
    private final RecordValidator validator = new RecordValidator(new ObjectMapper());

    private static Map<String, Object> map(Object... pairs) {
        Map<String, Object> map = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) map.put((String) pairs[i], pairs[i + 1]);
        return map;
    }

    @Test
    void validEmployeeIsCleanedAndDefaultsApplied() {
        Map<String, Object> out = validator.clean(Employee.class,
                map("firstName", "  Lina ", "lastName", "Ben Ali", "email", "lina@exemple.com",
                    "phone", "", "hack", "x", "_id", "abc"));

        assertEquals("Lina", out.get("firstName"));
        assertEquals("ACTIVE", out.get("status"));
        assertFalse(out.containsKey("phone"));
        assertFalse(out.containsKey("hack"));
        assertFalse(out.containsKey("_id"));
    }

    @Test
    void missingRequiredFieldsAreReportedPerField() {
        InvalidDataException error = assertThrows(InvalidDataException.class,
                () -> validator.clean(Employee.class, map("email", "pas-un-mail")));

        assertTrue(error.getErrors().containsKey("firstName"));
        assertTrue(error.getErrors().containsKey("lastName"));
        assertTrue(error.getErrors().containsKey("email"));
    }

    @Test
    void numbersAndDatesAreCoercedFromText() {
        Map<String, Object> out = validator.clean(Training.class,
                map("title", "Java", "capacity", "5", "startDate", "2026-03-01", "endDate", ""));

        assertEquals(5, out.get("capacity"));
        assertEquals("2026-03-01", out.get("startDate"));
        assertFalse(out.containsKey("endDate"));
    }

    @Test
    void invalidNumberAndInvalidDateAreRejected() {
        InvalidDataException number = assertThrows(InvalidDataException.class,
                () -> validator.clean(Training.class, map("title", "Java", "capacity", "abc")));
        assertTrue(number.getErrors().containsKey("capacity"));

        InvalidDataException date = assertThrows(InvalidDataException.class,
                () -> validator.clean(Training.class, map("title", "Java", "startDate", "pas une date")));
        assertTrue(date.getErrors().containsKey("startDate"));
    }

    @Test
    void capacityBelowOneIsRejected() {
        InvalidDataException error = assertThrows(InvalidDataException.class,
                () -> validator.clean(Training.class, map("title", "Java", "capacity", 0)));
        assertTrue(error.getErrors().containsKey("capacity"));
    }

    @Test
    void invalidStatusIsRejected() {
        InvalidDataException error = assertThrows(InvalidDataException.class,
                () -> validator.clean(Training.class, map("title", "Java", "status", "ENCOURS")));
        assertTrue(error.getErrors().containsKey("status"));
    }
}
