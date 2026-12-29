package com.entreprise.formation.model;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDate;

@Document("evaluations")
public class Evaluation extends BaseDocument {
    @NotBlank(message = "Le collaborateur est obligatoire")
    public String employeeId;

    @NotBlank(message = "La compétence est obligatoire")
    public String skillId;

    @NotNull(message = "Le niveau est obligatoire")
    @Min(value = 0, message = "Le niveau est compris entre 0 et 5")
    @Max(value = 5, message = "Le niveau est compris entre 0 et 5")
    public Integer level;

    @Min(value = 0, message = "Le niveau cible est compris entre 0 et 5")
    @Max(value = 5, message = "Le niveau cible est compris entre 0 et 5")
    public Integer targetLevel;

    @Size(max = 1000, message = "1000 caractères maximum")
    public String comment;

    public LocalDate evaluatedAt = LocalDate.now();
}
