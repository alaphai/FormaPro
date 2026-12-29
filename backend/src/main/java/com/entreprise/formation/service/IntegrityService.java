
package com.entreprise.formation.service;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.Year;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import org.bson.Document;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/** Règles métier : références valides, unicité, capacité des formations, suppressions protégées. */
@Service
public class IntegrityService {

    private static final Set<String> SEAT_TAKING =
            Set.of("PENDING", "APPROVED", "COMPLETED");

    private static final String CODE_ALPHABET =
            "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private static final SecureRandom RANDOM = new SecureRandom();

    // collection -> [collection liée, champ de référence, libellé]
    private static final Map<String, List<String[]>> DEPENDENTS = Map.of(
            "employees", List.<String[]>of(
                    new String[]{"enrollments", "employeeId", "inscription(s)"},
                    new String[]{"evaluations", "employeeId", "évaluation(s)"},
                    new String[]{"certificates", "employeeId", "certificat(s)"}
            ),
            "skills", List.<String[]>of(
                    new String[]{"evaluations", "skillId", "évaluation(s)"}
            ),
            "trainings", List.<String[]>of(
                    new String[]{"enrollments", "trainingId", "inscription(s)"},
                    new String[]{"certificates", "trainingId", "certificat(s)"}
            ),
            "enrollments", List.<String[]>of(
                    new String[]{"attendances", "enrollmentId", "présence(s)"}
            )
    );

    private final MongoTemplate mongo;

    public IntegrityService(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    public static ObjectId toObjectId(String id) {
        if (id == null || !ObjectId.isValid(id)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Élément introuvable"
            );
        }
        return new ObjectId(id);
    }

    /** Contrôles exécutés avant chaque création ou modification. */
    public void beforeSave(
            String collection,
            Map<String, Object> data,
            String selfId
    ) {
        switch (collection) {

            case "employees" -> {
                String email = text(data, "email");
                data.put("email", email.toLowerCase());

                ensureUnique(
                        "employees",
                        "email",
                        email,
                        selfId,
                        "Un collaborateur avec cet e-mail existe déjà."
                );
            }

            case "skills" -> ensureUnique(
                    "skills",
                    "name",
                    text(data, "name"),
                    selfId,
                    "Cette compétence existe déjà."
            );

            case "trainings" -> checkTrainingDates(data);

            case "evaluations" -> {
                requireExisting(
                        data, "employeeId", "employees",
                        "Collaborateur introuvable"
                );
                requireExisting(
                        data, "skillId", "skills",
                        "Compétence introuvable"
                );
            }

            case "enrollments" -> {
                requireExisting(
                        data, "employeeId", "employees",
                        "Collaborateur introuvable"
                );
                requireExisting(
                        data, "trainingId", "trainings",
                        "Formation introuvable"
                );
                checkEnrollmentUnique(data, selfId);
                checkCapacity(data, selfId);
            }

            case "attendances" -> requireExisting(
                    data, "enrollmentId", "enrollments",
                    "Inscription introuvable"
            );

            case "certificates" -> {
                requireExisting(
                        data, "employeeId", "employees",
                        "Collaborateur introuvable"
                );
                requireExisting(
                        data, "trainingId", "trainings",
                        "Formation introuvable"
                );
                ensureCertificateNumber(data, selfId);
            }

            default -> {
                // Aucune règle supplémentaire.
            }
        }
    }

    /** Refuse de supprimer un élément encore utilisé ailleurs. */
    public void beforeDelete(String collection, String id) {

        for (String[] dependent :
                DEPENDENTS.getOrDefault(collection, List.of())) {

            long count = mongo.count(
                    Query.query(Criteria.where(dependent[1]).is(id)),
                    dependent[0]
            );

            if (count > 0) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Suppression impossible : " + count + " "
                                + dependent[2]
                                + " liée(s) à cet élément. Supprimez-les d'abord."
                );
            }
        }
    }

    // ----- vérifications -----

    private void requireExisting(
            Map<String, Object> data,
            String field,
            String collection,
            String message
    ) {
        String id = text(data, field);

        if (id == null
                || !ObjectId.isValid(id)
                || !mongo.exists(
                        Query.query(
                                Criteria.where("_id").is(new ObjectId(id))
                        ),
                        collection
                )) {

            throw InvalidDataException.of(field, message);
        }
    }

    private void ensureUnique(
            String collection,
            String field,
            String value,
            String selfId,
            String message
    ) {
        if (value == null) {
            return;
        }

        Pattern sameIgnoringCase = Pattern.compile(
                "^" + Pattern.quote(value) + "$",
                Pattern.CASE_INSENSITIVE
        );

        Query query = Query.query(
                Criteria.where(field).regex(sameIgnoringCase)
        );

        excludeSelf(query, selfId);

        if (mongo.exists(query, collection)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    message
            );
        }
    }

    private void checkTrainingDates(Map<String, Object> data) {

        String start = text(data, "startDate");
        String end = text(data, "endDate");

        if (start != null
                && end != null
                && LocalDate.parse(end).isBefore(LocalDate.parse(start))) {

            throw InvalidDataException.of(
                    "endDate",
                    "La date de fin doit être postérieure à la date de début"
            );
        }
    }

    private void checkEnrollmentUnique(
            Map<String, Object> data,
            String selfId
    ) {
        Query query = Query.query(
                Criteria.where("employeeId").is(text(data, "employeeId"))
                        .and("trainingId").is(text(data, "trainingId"))
        );

        excludeSelf(query, selfId);

        if (mongo.exists(query, "enrollments")) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Ce collaborateur est déjà inscrit à cette formation."
            );
        }
    }

    private void checkCapacity(
            Map<String, Object> data,
            String selfId
    ) {
        String status = text(data, "status");

        if (status == null || !SEAT_TAKING.contains(status)) {
            return;
        }

        String trainingId = text(data, "trainingId");

        Document training = mongo.findOne(
                Query.query(
                        Criteria.where("_id").is(new ObjectId(trainingId))
                ),
                Document.class,
                "trainings"
        );

        if (training == null
                || !(training.get("capacity") instanceof Number capacity)) {
            return;
        }

        Query taken = Query.query(
                Criteria.where("trainingId").is(trainingId)
                        .and("status").in(SEAT_TAKING)
        );

        excludeSelf(taken, selfId);

        if (mongo.count(taken, "enrollments") >= capacity.intValue()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cette formation est complète ("
                            + capacity.intValue() + " places)."
            );
        }
    }

    private void ensureCertificateNumber(
            Map<String, Object> data,
            String selfId
    ) {
        String number = text(data, "certificateNumber");

        if (number == null) {

            do {
                number = "CERT-" + Year.now().getValue()
                        + "-" + randomCode(6);

            } while (mongo.exists(
                    Query.query(
                            Criteria.where("certificateNumber").is(number)
                    ),
                    "certificates"
            ));

            data.put("certificateNumber", number);
            return;
        }

        Query query = Query.query(
                Criteria.where("certificateNumber").is(number)
        );

        excludeSelf(query, selfId);

        if (mongo.exists(query, "certificates")) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Ce numéro de certificat existe déjà."
            );
        }
    }

    // ----- utilitaires -----

    private static void excludeSelf(Query query, String selfId) {

        if (selfId != null && ObjectId.isValid(selfId)) {
            query.addCriteria(
                    Criteria.where("_id").ne(new ObjectId(selfId))
            );
        }
    }

    private static String text(
            Map<String, Object> data,
            String key
    ) {
        Object value = data.get(key);
        return value == null ? null : value.toString();
    }

    private static String randomCode(int length) {

        StringBuilder code = new StringBuilder(length);

        for (int i = 0; i < length; i++) {
            code.append(
                    CODE_ALPHABET.charAt(
                            RANDOM.nextInt(CODE_ALPHABET.length())
                    )
            );
        }

        return code.toString();
    }
}
