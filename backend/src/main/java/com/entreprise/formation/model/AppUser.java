package com.entreprise.formation.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.util.List;

@Document("users")
public class AppUser {
    @Id public String id;
    public String email;
    public String password;
    public List<String> roles;
    public String fullName;
    public boolean enabled = true;
    public Instant createdAt = Instant.now();
    public Instant lastLoginAt;

    public AppUser() {}

    public AppUser(String email, String password, List<String> roles) {
        this.email = email;
        this.password = password;
        this.roles = roles;
    }
}
