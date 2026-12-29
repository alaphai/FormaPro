package com.entreprise.formation.controller;

import com.entreprise.formation.model.Attendance;
import com.entreprise.formation.model.Certificate;
import com.entreprise.formation.model.Employee;
import com.entreprise.formation.model.Enrollment;
import com.entreprise.formation.model.Evaluation;
import com.entreprise.formation.model.Skill;
import com.entreprise.formation.model.Training;
import com.entreprise.formation.service.IntegrityService;
import com.entreprise.formation.service.RecordValidator;
import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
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

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * API générique des 7 modules. Lecture : tout utilisateur connecté.
 * Création, modification, suppression : rôles ADMIN ou MANAGER.
 */
@RestController
@RequestMapping("/api")
public class CrudController {
    static final Map<String, Class<?>> MODULES = Map.of(
            "employees", Employee.class,
            "skills", Skill.class,
            "trainings", Training.class,
            "evaluations", Evaluation.class,
            "enrollments", Enrollment.class,
            "attendances", Attendance.class,
            "certificates", Certificate.class);

    private static final Set<String> RESERVED_FIELDS = Set.of("_id", "id", "createdAt", "updatedAt");

    private final MongoTemplate mongo;
    private final RecordValidator validator;
    private final IntegrityService rules;

    public CrudController(MongoTemplate mongo, RecordValidator validator, IntegrityService rules) {
        this.mongo = mongo;
        this.validator = validator;
        this.rules = rules;
    }

    private static String checked(String collection) {
        if (!MODULES.containsKey(collection)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Module inconnu");
        }
        return collection;
    }

    /** Identifiant au format texte, sous les clés « id » et « _id » (compatibilité). */
    public static Map<String, Object> dto(Document document) {
        Map<String, Object> out = new LinkedHashMap<>();
        Object id = document.get("_id");
        String text = id == null ? null : id.toString();
        out.put("id", text);
        out.put("_id", text);
        document.forEach((key, value) -> {
            if (!"_id".equals(key)) out.put(key, value instanceof ObjectId ? value.toString() : value);
        });
        return out;
    }

    private Document find(String collection, ObjectId id) {
        Document document = mongo.findOne(Query.query(Criteria.where("_id").is(id)), Document.class, collection);
        if (document == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Élément introuvable");
        return document;
    }

    @GetMapping("/{collection}")
    public List<Map<String, Object>> all(@PathVariable String collection) {
        String name = checked(collection);
        Query query = new Query().with(Sort.by(Sort.Direction.DESC, "createdAt"));
        return mongo.find(query, Document.class, name).stream().map(CrudController::dto).toList();
    }

    @GetMapping("/{collection}/{id}")
    public Map<String, Object> one(@PathVariable String collection, @PathVariable String id) {
        String name = checked(collection);
        return dto(find(name, IntegrityService.toObjectId(id)));
    }

    @PostMapping("/{collection}")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    public Map<String, Object> create(@PathVariable String collection, @RequestBody Map<String, Object> body) {
        String name = checked(collection);
        Map<String, Object> data = validator.clean(MODULES.get(name), body);
        rules.beforeSave(name, data, null);

        String now = Instant.now().toString();
        Document document = new Document(data);
        document.put("_id", new ObjectId());
        document.put("createdAt", now);
        document.put("updatedAt", now);
        mongo.insert(document, name);
        return dto(document);
    }

    @PutMapping("/{collection}/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    public Map<String, Object> update(@PathVariable String collection, @PathVariable String id,
                                      @RequestBody Map<String, Object> body) {
        String name = checked(collection);
        ObjectId objectId = IntegrityService.toObjectId(id);
        Document existing = find(name, objectId);

        // Fusion : valeurs existantes + modifications reçues, puis validation complète
        Map<String, Object> merged = new LinkedHashMap<>(existing);
        merged.putAll(body);
        Map<String, Object> data = validator.clean(MODULES.get(name), merged);
        rules.beforeSave(name, data, id);

        Update update = new Update().set("updatedAt", Instant.now().toString());
        data.forEach(update::set);
        // Un champ envoyé vide (null ou texte vide) est effacé de la fiche
        body.forEach((key, value) -> {
            boolean blank = value == null || (value instanceof String text && text.isBlank());
            if (blank && !data.containsKey(key) && existing.containsKey(key) && !RESERVED_FIELDS.contains(key)) {
                update.unset(key);
            }
        });
        mongo.updateFirst(Query.query(Criteria.where("_id").is(objectId)), update, name);
        return dto(find(name, objectId));
    }

    @DeleteMapping("/{collection}/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGER')")
    public Map<String, String> delete(@PathVariable String collection, @PathVariable String id) {
        String name = checked(collection);
        ObjectId objectId = IntegrityService.toObjectId(id);
        find(name, objectId);
        rules.beforeDelete(name, id);
        mongo.remove(Query.query(Criteria.where("_id").is(objectId)), name);
        return Map.of("message", "Élément supprimé");
    }
}
