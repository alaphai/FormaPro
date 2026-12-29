package com.entreprise.formation.controller;

import org.bson.Document;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private static final List<String> COLLECTIONS = List.of(
            "employees", "skills", "trainings", "evaluations", "enrollments", "attendances", "certificates");

    private final MongoTemplate mongo;

    public DashboardController(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @GetMapping
    public Map<String, Object> stats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        for (String collection : COLLECTIONS) {
            stats.put(collection, mongo.getCollection(collection).countDocuments());
        }
        stats.put("upcomingTrainings", count("trainings", "status", "PLANNED"));
        stats.put("activeEmployees", count("employees", "status", "ACTIVE"));
        stats.put("issuedCertificates", count("certificates", "status", "ISSUED"));
        stats.put("completionRate", completionRate());
        stats.put("employeesByDepartment", group("employees", "department"));
        stats.put("trainingsByStatus", group("trainings", "status"));
        stats.put("enrollmentsByStatus", group("enrollments", "status"));
        stats.put("nextTrainings", nextTrainings());
        stats.put("skillGaps", skillGaps());
        return stats;
    }

    private long count(String collection, String field, String value) {
        return mongo.count(Query.query(Criteria.where(field).is(value)), collection);
    }

    private long completionRate() {
        long total = mongo.count(Query.query(Criteria.where("status").ne("CANCELLED")), "enrollments");
        if (total == 0) return 0;
        return Math.round(count("enrollments", "status", "COMPLETED") * 100.0 / total);
    }

    private Map<String, Long> group(String collection, String field) {
        Map<String, Long> counts = new HashMap<>();
        for (Document document : mongo.findAll(Document.class, collection)) {
            Object value = document.get(field);
            String key = value == null || value.toString().isBlank() ? "Non renseigné" : value.toString();
            counts.merge(key, 1L, Long::sum);
        }
        Map<String, Long> sorted = new LinkedHashMap<>();
        counts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed())
                .forEach(entry -> sorted.put(entry.getKey(), entry.getValue()));
        return sorted;
    }

    private List<Map<String, Object>> nextTrainings() {
        Query query = Query.query(Criteria.where("status").is("PLANNED").and("startDate").gte(LocalDate.now().toString()))
                .with(Sort.by(Sort.Direction.ASC, "startDate"))
                .limit(5);
        return mongo.find(query, Document.class, "trainings").stream().map(CrudController::dto).toList();
    }

    /** Compétences où l'écart entre niveau cible et niveau actuel est le plus grand. */
    private List<Map<String, Object>> skillGaps() {
        Map<String, String> names = new HashMap<>();
        for (Document skill : mongo.findAll(Document.class, "skills")) {
            names.put(String.valueOf(skill.get("_id")), String.valueOf(skill.get("name")));
        }
        Map<String, double[]> totals = new HashMap<>(); // [somme des écarts, nombre d'évaluations]
        for (Document evaluation : mongo.findAll(Document.class, "evaluations")) {
            if (!(evaluation.get("level") instanceof Number level)
                    || !(evaluation.get("targetLevel") instanceof Number target)) continue;
            int gap = target.intValue() - level.intValue();
            if (gap <= 0) continue;
            double[] entry = totals.computeIfAbsent(String.valueOf(evaluation.get("skillId")), k -> new double[2]);
            entry[0] += gap;
            entry[1] += 1;
        }
        return totals.entrySet().stream()
                .sorted((a, b) -> Double.compare(b.getValue()[0], a.getValue()[0]))
                .limit(5)
                .map(entry -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("skill", names.getOrDefault(entry.getKey(), "Compétence supprimée"));
                    row.put("employees", (long) entry.getValue()[1]);
                    row.put("averageGap", Math.round(entry.getValue()[0] / entry.getValue()[1] * 10) / 10.0);
                    return row;
                })
                .toList();
    }
}
