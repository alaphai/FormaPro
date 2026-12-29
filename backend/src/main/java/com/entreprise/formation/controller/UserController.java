package com.entreprise.formation.controller;

import com.entreprise.formation.model.AppUser;
import com.entreprise.formation.repo.UserRepository;
import com.entreprise.formation.security.PasswordPolicy;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Gestion des comptes : réservée aux administrateurs. */
@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasRole('ADMIN')")
public class UserController {
    private static final Set<String> ROLES = Set.of("ADMIN", "MANAGER", "EMPLOYEE");

    public record CreateUser(@NotBlank(message = "L'e-mail est obligatoire") @Email(message = "Adresse e-mail invalide") @Size(max = 150) String email,
                             @Size(max = 100, message = "100 caractères maximum") String fullName,
                             @NotBlank(message = "Le mot de passe est obligatoire") @Size(max = 128) String password,
                             @NotEmpty(message = "Choisissez au moins un rôle") List<String> roles) {}

    public record UpdateUser(@Size(max = 100, message = "100 caractères maximum") String fullName,
                             List<String> roles,
                             Boolean enabled,
                             @Size(max = 128) String password) {}

    private final UserRepository users;
    private final PasswordEncoder encoder;

    public UserController(UserRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    @GetMapping
    public List<Map<String, Object>> list() {
        return users.findAll().stream().map(UserController::dto).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@Valid @RequestBody CreateUser request) {
        String email = request.email().trim().toLowerCase();
        if (users.findByEmail(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Un compte avec cet e-mail existe déjà.");
        }
        requirePassword(request.password());
        AppUser user = new AppUser(email, encoder.encode(request.password()), cleanRoles(request.roles()));
        user.fullName = blankToNull(request.fullName());
        return dto(users.save(user));
    }

    @PutMapping("/{id}")
    public Map<String, Object> update(@PathVariable String id, @Valid @RequestBody UpdateUser request,
                                      Authentication authentication) {
        AppUser user = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
        boolean self = user.email.equals(authentication.getName());

        List<String> roles = request.roles() == null ? user.roles : cleanRoles(request.roles());
        boolean enabled = request.enabled() == null ? user.enabled : request.enabled();
        boolean staysAdmin = enabled && roles != null && roles.contains("ADMIN");

        if (self && !staysAdmin) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Vous ne pouvez pas retirer vos propres droits d'administrateur ni désactiver votre compte.");
        }
        if (isActiveAdmin(user) && !staysAdmin && activeAdmins() <= 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Il doit rester au moins un administrateur actif.");
        }

        if (request.fullName() != null) user.fullName = blankToNull(request.fullName());
        user.roles = roles;
        user.enabled = enabled;
        if (request.password() != null && !request.password().isBlank()) {
            requirePassword(request.password());
            user.password = encoder.encode(request.password());
        }
        return dto(users.save(user));
    }

    @DeleteMapping("/{id}")
    public Map<String, String> delete(@PathVariable String id, Authentication authentication) {
        AppUser user = users.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
        if (user.email.equals(authentication.getName())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vous ne pouvez pas supprimer votre propre compte.");
        }
        if (isActiveAdmin(user) && activeAdmins() <= 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Il doit rester au moins un administrateur actif.");
        }
        users.delete(user);
        return Map.of("message", "Utilisateur supprimé");
    }

    // ----- utilitaires -----

    private static boolean isActiveAdmin(AppUser user) {
        return user.enabled && user.roles != null && user.roles.contains("ADMIN");
    }

    private long activeAdmins() {
        return users.findAll().stream().filter(UserController::isActiveAdmin).count();
    }

    private static void requirePassword(String password) {
        String problem = PasswordPolicy.check(password);
        if (problem != null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, problem);
    }

    private static List<String> cleanRoles(List<String> roles) {
        List<String> cleaned = roles.stream().map(r -> r == null ? "" : r.trim().toUpperCase()).distinct().toList();
        if (cleaned.isEmpty() || !ROLES.containsAll(cleaned)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rôle invalide (ADMIN, MANAGER ou EMPLOYEE).");
        }
        return cleaned;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static Map<String, Object> dto(AppUser user) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", user.id);
        out.put("email", user.email);
        out.put("fullName", user.fullName);
        out.put("roles", user.roles == null ? List.of() : user.roles);
        out.put("enabled", user.enabled);
        out.put("createdAt", user.createdAt);
        out.put("lastLoginAt", user.lastLoginAt);
        return out;
    }
}
