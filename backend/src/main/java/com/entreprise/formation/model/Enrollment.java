package com.entreprise.formation.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document("enrollments")
public class Enrollment extends BaseDocument {
    @NotBlank(message = "Le collaborateur est obligatoire")
    public String employeeId;

    @NotBlank(message = "La formation est obligatoire")
    public String trainingId;

    @Pattern(regexp = "PENDING|APPROVED|REJECTED|COMPLETED|CANCELLED", message = "Statut invalide")
    public String status = "PENDING";

    public Instant enrolledAt = Instant.now();
}
