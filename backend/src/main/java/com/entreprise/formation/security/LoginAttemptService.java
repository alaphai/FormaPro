package com.entreprise.formation.security;

import org.springframework.stereotype.Service;

import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Limite les essais de connexion : 5 échecs en 15 minutes bloquent l'accès pendant 15 minutes. */
@Service
public class LoginAttemptService {
    static final int MAX_FAILURES = 5;
    static final long WINDOW_MS = 15 * 60 * 1000L;
    private static final int MAX_ENTRIES = 10_000;

    private record Attempt(int failures, long firstFailureAt) {}

    private final Map<String, Attempt> attempts = new ConcurrentHashMap<>();

    public boolean isBlocked(String key) {
        Attempt attempt = attempts.get(key);
        if (attempt == null) return false;
        if (System.currentTimeMillis() - attempt.firstFailureAt() > WINDOW_MS) {
            attempts.remove(key);
            return false;
        }
        return attempt.failures() >= MAX_FAILURES;
    }

    public void failure(String key) {
        long now = System.currentTimeMillis();
        if (attempts.size() > MAX_ENTRIES) purge(now);
        attempts.merge(key, new Attempt(1, now), (old, ignored) ->
                now - old.firstFailureAt() > WINDOW_MS
                        ? new Attempt(1, now)
                        : new Attempt(old.failures() + 1, old.firstFailureAt()));
    }

    public void success(String key) {
        attempts.remove(key);
    }

    private void purge(long now) {
        Iterator<Map.Entry<String, Attempt>> iterator = attempts.entrySet().iterator();
        while (iterator.hasNext()) {
            if (now - iterator.next().getValue().firstFailureAt() > WINDOW_MS) iterator.remove();
        }
    }
}
