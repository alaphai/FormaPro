package com.entreprise.formation.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDate;

@Document("trainings")
public class Training extends BaseDocument {
    @NotBlank(message = "L'intitulé est obligatoire")
    @Size(max = 150, message = "150 caractères maximum")
    public String title;

    @Size(max = 2000, message = "2000 caractères maximum")
    public String description;

    @Size(max = 120, message = "120 caractères maximum")
    public String provider;

    @Size(max = 120, message = "120 caractères maximum")
    public String location;

    public LocalDate startDate;
    public LocalDate endDate;

    @Min(value = 1, message = "La capacité doit être d'au moins 1")
    @Max(value = 1000, message = "La capacité ne peut pas dépasser 1000")
    public Integer capacity = 10;

    @Pattern(regexp = "PLANNED|IN_PROGRESS|COMPLETED|CANCELLED", message = "Statut invalide")
    public String status = "PLANNED";

    @PositiveOrZero(message = "Le coût ne peut pas être négatif")
    public Double cost = 0.0;
}
