package com.entreprise.formation.service;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonMappingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.springframework.stereotype.Service;

import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * Nettoie et valide les données reçues d'un formulaire.
 * Le corps JSON est converti vers la classe du modèle (types, dates), validé avec
 * Bean Validation, puis reconverti en Map : seuls les champs connus sont conservés.
 */
@Service
public class RecordValidator {
    private static final Set<String> RESERVED = Set.of("_id", "id", "createdAt", "updatedAt");
    private static final Validator VALIDATOR = Validation.buildDefaultValidatorFactory().getValidator();

    private final ObjectMapper mapper;

    public RecordValidator(ObjectMapper base) {
        this.mapper = base.copy()
                .findAndRegisterModules()
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false)
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
                .setSerializationInclusion(JsonInclude.Include.NON_NULL);
    }

    /** Retire les champs techniques, les valeurs vides et supprime les espaces superflus. */
    public static Map<String, Object> normalize(Map<String, Object> input) {
        Map<String, Object> out = new LinkedHashMap<>();
        for (Map.Entry<String, Object> entry : input.entrySet()) {
            String key = entry.getKey();
            Object value = entry.getValue();
            if (key == null || RESERVED.contains(key) || value == null) continue;
            if (value instanceof String text) {
                String trimmed = text.trim();
                if (trimmed.isEmpty()) continue;
                value = trimmed;
            } else if (value instanceof Date date) {
                value = date.toInstant().toString();
            }
            out.put(key, value);
        }
        return out;
    }

    public Map<String, Object> clean(Class<?> type, Map<String, Object> input) {
        Object bean;
        try {
            bean = mapper.convertValue(normalize(input), type);
        } catch (IllegalArgumentException e) {
            throw InvalidDataException.of(fieldOf(e), "Valeur invalide (format attendu non respecté)");
        }

        Set<ConstraintViolation<Object>> violations = VALIDATOR.validate(bean);
        if (!violations.isEmpty()) {
            Map<String, String> errors = new LinkedHashMap<>();
            for (ConstraintViolation<Object> violation : violations) {
                errors.putIfAbsent(violation.getPropertyPath().toString(), violation.getMessage());
            }
            throw new InvalidDataException(errors);
        }

        Map<String, Object> out = mapper.convertValue(bean, new TypeReference<LinkedHashMap<String, Object>>() {});
        RESERVED.forEach(out::remove);
        return out;
    }

    private static String fieldOf(IllegalArgumentException e) {
        if (e.getCause() instanceof JsonMappingException mapping && !mapping.getPath().isEmpty()) {
            String field = mapping.getPath().get(0).getFieldName();
            if (field != null) return field;
        }
        return "body";
    }
}
