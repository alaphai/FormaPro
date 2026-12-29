package com.entreprise.formation.model;
import org.springframework.data.annotation.Id;
import java.time.Instant;
public abstract class BaseDocument {
 @Id public String id;
 public Instant createdAt = Instant.now();
 public Instant updatedAt = Instant.now();
}
