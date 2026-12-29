package com.entreprise.formation.security;

import com.entreprise.formation.model.AppUser;
import com.entreprise.formation.repo.UserRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Lit le jeton « Authorization: Bearer ... ». Les rôles sont relus en base à chaque requête :
 * un compte désactivé ou un changement de rôle s'applique immédiatement.
 */
@Component
public class JwtFilter extends OncePerRequestFilter {
    private final JwtService jwt;
    private final UserRepository users;

    public JwtFilter(JwtService jwt, UserRepository users) {
        this.jwt = jwt;
        this.users = users;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                String email = jwt.subject(header.substring(7));
                AppUser user = email == null ? null : users.findByEmail(email).orElse(null);
                if (user != null && user.enabled) {
                    List<SimpleGrantedAuthority> authorities = (user.roles == null ? List.<String>of() : user.roles)
                            .stream().map(role -> new SimpleGrantedAuthority("ROLE_" + role)).toList();
                    SecurityContextHolder.getContext()
                            .setAuthentication(new UsernamePasswordAuthenticationToken(user.email, null, authorities));
                }
            } catch (JwtException | IllegalArgumentException ignored) {
                // Jeton invalide ou expiré : la requête reste anonyme et sera refusée (401)
            }
        }
        chain.doFilter(request, response);
    }
}
