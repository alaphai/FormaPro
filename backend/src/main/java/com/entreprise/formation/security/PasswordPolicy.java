package com.entreprise.formation.security;

/** Règles des mots de passe : 10 à 72 caractères, au moins une lettre et un chiffre. */
public final class PasswordPolicy {
    private PasswordPolicy() {}

    /** Renvoie le message d'erreur, ou null si le mot de passe est conforme. */
    public static String check(String password) {
        if (password == null || password.length() < 10) {
            return "Le mot de passe doit contenir au moins 10 caractères.";
        }
        if (password.length() > 72) {
            return "Le mot de passe ne doit pas dépasser 72 caractères.";
        }
        boolean letter = password.chars().anyMatch(Character::isLetter);
        boolean digit = password.chars().anyMatch(Character::isDigit);
        if (!letter || !digit) {
            return "Le mot de passe doit contenir au moins une lettre et un chiffre.";
        }
        return null;
    }
}
