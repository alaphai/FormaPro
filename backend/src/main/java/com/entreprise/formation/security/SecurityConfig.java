
package com.entreprise.formation.security;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import jakarta.servlet.http.HttpServletResponse;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(
            HttpSecurity http,
            JwtFilter jwt,
            @Qualifier("corsSource") CorsConfigurationSource cors
    ) throws Exception {

        return http

                // Désactivation CSRF pour API REST avec JWT
                .csrf(csrf -> csrf.disable())

                // Configuration CORS explicite
                .cors(corsConfig ->
                        corsConfig.configurationSource(cors)
                )

                // Authentification sans session
                .sessionManagement(session ->
                        session.sessionCreationPolicy(
                                SessionCreationPolicy.STATELESS
                        )
                )

                // Gestion des erreurs de sécurité
                .exceptionHandling(exception -> exception

                        .authenticationEntryPoint(
                                (request, response, ex) ->
                                        writeJson(
                                                response,
                                                HttpServletResponse.SC_UNAUTHORIZED,
                                                "Authentification requise"
                                        )
                        )

                        .accessDeniedHandler(
                                (request, response, ex) ->
                                        writeJson(
                                                response,
                                                HttpServletResponse.SC_FORBIDDEN,
                                                "Accès refusé : droits insuffisants"
                                        )
                        )
                )

                // Autorisations des routes
                .authorizeHttpRequests(auth -> auth

                        .requestMatchers(
                                HttpMethod.OPTIONS,
                                "/**"
                        ).permitAll()

                        .requestMatchers(
                                "/api/auth/login",
                                "/api/health",
                                "/error"
                        ).permitAll()

                        .anyRequest().authenticated()
                )

                // Filtre JWT
                .addFilterBefore(
                        jwt,
                        UsernamePasswordAuthenticationFilter.class
                )

                .build();
    }

    /**
     * Configuration CORS.
     * Les origines autorisées sont définies dans
     * app.cors.allowed-origins.
     */
    @Bean
    public CorsConfigurationSource corsSource(
            @Value("${app.cors.allowed-origins}") String origins
    ) {

        List<String> allowed = Arrays.stream(
                        origins.split(",")
                )
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .map(origin ->
                        origin.endsWith("/")
                                ? origin.substring(0, origin.length() - 1)
                                : origin
                )
                .toList();

        CorsConfiguration config = new CorsConfiguration();

        config.setAllowedOrigins(allowed);

        config.setAllowedMethods(
                List.of(
                        "GET",
                        "POST",
                        "PUT",
                        "PATCH",
                        "DELETE",
                        "OPTIONS"
                )
        );

        config.setAllowedHeaders(
                List.of(
                        "Authorization",
                        "Content-Type",
                        "Accept"
                )
        );

        config.setAllowCredentials(false);

        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration(
                "/api/**",
                config
        );

        return source;
    }

    /**
     * Retourne une réponse JSON en cas d'erreur de sécurité.
     */
    private static void writeJson(
            HttpServletResponse response,
            int status,
            String message
    ) throws IOException {

        response.setStatus(status);

        response.setContentType(
                "application/json;charset=UTF-8"
        );

        response.getWriter().write(
                "{\"status\":" + status
                        + ",\"message\":\"" + message + "\"}"
        );
    }
}
