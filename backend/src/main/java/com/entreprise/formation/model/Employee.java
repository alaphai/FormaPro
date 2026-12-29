package com.entreprise.formation.model;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("employees")
public class Employee extends BaseDocument {
    @NotBlank(message = "Le prénom est obligatoire")
    @Size(max = 80, message = "80 caractères maximum")
    public String firstName;

    @NotBlank(message = "Le nom est obligatoire")
    @Size(max = 80, message = "80 caractères maximum")
    public String lastName;

    @NotBlank(message = "L'e-mail est obligatoire")
    @Email(message = "Adresse e-mail invalide")
    @Size(max = 150, message = "150 caractères maximum")
    public String email;

    @Size(max = 100, message = "100 caractères maximum")
    public String department;

    @Size(max = 100, message = "100 caractères maximum")
    public String position;

    @Pattern(regexp = "^[0-9+()\\-. ]{6,25}$", message = "Numéro de téléphone invalide")
    public String phone;

    @Pattern(regexp = "ACTIVE|INACTIVE|ON_LEAVE", message = "Statut invalide")
    public String status = "ACTIVE";
}
