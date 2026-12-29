package com.entreprise.formation.config;

import com.entreprise.formation.model.AppUser;
import com.entreprise.formation.repo.UserRepository;
import com.entreprise.formation.security.PasswordPolicy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;

/** Crée le premier administrateur s'il n'en existe aucun (identifiants lus dans les variables d'environnement). */
@Configuration
public class SeedData {
    private static final Logger log = LoggerFactory.getLogger(SeedData.class);

    @Bean
    CommandLineRunner seed(UserRepository users, PasswordEncoder encoder, Environment env,
                           @Value("${app.admin.email}") String email,
                           @Value("${app.admin.password}") String password,
                           @Value("${app.admin.name}") String name) {
        return args -> {
            boolean hasAdmin = users.findAll().stream().anyMatch(u -> u.roles != null && u.roles.contains("ADMIN"));
            if (hasAdmin) return;

            if (env.acceptsProfiles(Profiles.of("prod"))) {
                String problem = PasswordPolicy.check(password);
                if (problem != null) {
                    throw new IllegalStateException("ADMIN_PASSWORD invalide : " + problem);
                }
            } else {
                log.warn("Mode développement : compte administrateur créé avec le mot de passe par défaut.");
            }

            AppUser admin = new AppUser(email.trim().toLowerCase(), encoder.encode(password), List.of("ADMIN", "MANAGER"));
            admin.fullName = name;
            users.save(admin);
            log.info("Administrateur créé : {}", admin.email);
        };
    }
}
