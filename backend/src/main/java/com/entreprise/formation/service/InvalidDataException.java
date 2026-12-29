package com.entreprise.formation.service;

import java.util.Map;

/** Données refusées : renvoyée au client avec un message par champ (HTTP 400). */
public class InvalidDataException extends RuntimeException {
    private final Map<String, String> errors;

    public InvalidDataException(Map<String, String> errors) {
        super("Données invalides");
        this.errors = errors;
    }

    public static InvalidDataException of(String field, String message) {
        return new InvalidDataException(Map.of(field, message));
    }

    public Map<String, String> getErrors() {
        return errors;
    }
}
