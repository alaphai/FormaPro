package com.entreprise.formation.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDate;

@Document("attendances")
public class Attendance extends BaseDocument {
    @NotBlank(message = "L'inscription est obligatoire")
    public String enrollmentId;

    @NotNull(message = "La date de séance est obligatoire")
    public LocalDate sessionDate;

    @Pattern(regexp = "PRESENT|ABSENT|LATE|EXCUSED", message = "Statut invalide")
    public String status = "PRESENT";

    @Size(max = 500, message = "500 caractères maximum")
    public String comment;
}
