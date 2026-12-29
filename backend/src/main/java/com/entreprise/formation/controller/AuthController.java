package com.entreprise.formation.controller;

import com.entreprise.formation.model.AppUser;
import com.entreprise.formation.repo.UserRepository;
import com.entreprise.formation.security.JwtService;
import com.entreprise.formation.security.LoginAttemptService;
import com.entreprise.formation.security.PasswordPolicy;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    public record LoginRequest(@NotBlank(message = "L'e-mail est obligatoire") @Size(max = 254) String email,
                               @NotBlank(message = "Le mot de passe est obligatoire") @Size(max = 128) String password) {}

    public record ChangePasswordRequest(@NotBlank(message = "Mot de passe actuel obligatoire") @Size(max = 128) String currentPassword,
                                        @NotBlank(message = "Nouveau mot de passe obligatoire") @Size(max = 128) String newPassword) {}

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final LoginAttemptService attempts;
    private final String dummyHash;

    public AuthController(UserRepository users, PasswordEncoder encoder, JwtService jwt, LoginAttemptService attempts) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
        this.attempts = attempts;
        this.dummyHash = encoder.encode("mot-de-passe-factice");
    }

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        String email = request.email().trim().toLowerCase();
        String key = http.getRemoteAddr() + "|" + email;
        if (attempts.isBlocked(key)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Trop de tentatives. Réessayez dans quelques minutes.");
        }

        AppUser user = users.findByEmail(email).orElse(null);
        // On compare toujours un hash, pour que le temps de réponse ne révèle pas si le compte existe
        boolean passwordOk = encoder.matches(request.password(), user != null ? user.password : dummyHash);
        if (user == null || !passwordOk || !user.enabled) {
            attempts.failure(key);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou mot de passe incorrect");
        }

        attempts.success(key);
        user.lastLoginAt = Instant.now();
        users.save(user);

        Map<String, Object> session = profile(user);
        session.put("token", jwt.generate(user.email, user.roles == null ? List.of() : user.roles));
        session.put("expiresInMs", jwt.expirationMs());
        return session;
    }

    @GetMapping("/me")
    public Map<String, Object> me(Authentication authentication) {
        return profile(current(authentication));
    }

    @PostMapping("/change-password")
    public Map<String, String> changePassword(@Valid @RequestBody ChangePasswordRequest request,
                                              Authentication authentication) {
        AppUser user = current(authentication);
        if (!encoder.matches(request.currentPassword(), user.password)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mot de passe actuel incorrect");
        }
        String problem = PasswordPolicy.check(request.newPassword());
        if (problem != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, problem);
        }
        if (encoder.matches(request.newPassword(), user.password)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Le nouveau mot de passe doit être différent de l'ancien.");
        }
        user.password = encoder.encode(request.newPassword());
        users.save(user);
        return Map.of("message", "Mot de passe modifié");
    }

    private AppUser current(Authentication authentication) {
        return users.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session invalide"));
    }

    private static Map<String, Object> profile(AppUser user) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("email", user.email);
        out.put("fullName", user.fullName == null || user.fullName.isBlank() ? user.email : user.fullName);
        out.put("roles", user.roles == null ? List.of() : user.roles);
        return out;
    }
}
