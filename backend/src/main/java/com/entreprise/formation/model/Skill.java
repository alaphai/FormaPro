package com.entreprise.formation.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("skills")
public class Skill extends BaseDocument {
    @NotBlank(message = "Le nom de la compétence est obligatoire")
    @Size(max = 100, message = "100 caractères maximum")
    public String name;

    @Size(max = 100, message = "100 caractères maximum")
    public String category;

    @Size(max = 1000, message = "1000 caractères maximum")
    public String description;
}
