package com.entreprise.formation.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDate;

@Document("certificates")
public class Certificate extends BaseDocument {
    @NotBlank(message = "Le collaborateur est obligatoire")
    public String employeeId;

    @NotBlank(message = "La formation est obligatoire")
    public String trainingId;

    @Size(max = 50, message = "50 caractères maximum")
    public String certificateNumber;

    public LocalDate issuedAt = LocalDate.now();

    @Pattern(regexp = "ISSUED|REVOKED", message = "Statut invalide")
    public String status = "ISSUED";
}
