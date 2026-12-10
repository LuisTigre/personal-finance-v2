package com.tigtech.persfinance.receipts.infrastructure;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Duration;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LocalReceiptFallbackStoreTest {

    @TempDir
    Path tempDir;

    @Test
    void fourthFileDeletesTheOldest() throws Exception {
        LocalReceiptFallbackStore store = new LocalReceiptFallbackStore(tempDir, 3, Duration.ofHours(24));
        Instant now = Instant.now();
        store.write("a.txt", new byte[]{1});
        Files.setLastModifiedTime(tempDir.resolve("a.txt"), FileTime.from(now.minusSeconds(30)));
        store.write("b.txt", new byte[]{2});
        Files.setLastModifiedTime(tempDir.resolve("b.txt"), FileTime.from(now.minusSeconds(20)));
        store.write("c.txt", new byte[]{3});
        Files.setLastModifiedTime(tempDir.resolve("c.txt"), FileTime.from(now.minusSeconds(10)));

        store.write("d.txt", new byte[]{4});

        assertFalse(Files.exists(tempDir.resolve("a.txt")));
        assertTrue(Files.exists(tempDir.resolve("b.txt")));
        assertTrue(Files.exists(tempDir.resolve("c.txt")));
        assertTrue(Files.exists(tempDir.resolve("d.txt")));
        try (var files = Files.list(tempDir)) {
            assertEquals(3, files.count());
        }
    }

    @Test
    void filesOlderThanTheGracePeriodAreRemoved() throws Exception {
        LocalReceiptFallbackStore store = new LocalReceiptFallbackStore(tempDir, 3, Duration.ofHours(24));
        store.write("old.txt", new byte[]{1});
        store.write("fresh.txt", new byte[]{2});
        Files.setLastModifiedTime(tempDir.resolve("old.txt"), FileTime.from(Instant.now().minus(Duration.ofHours(25))));

        int removed = store.purgeExpired();

        assertEquals(1, removed);
        assertFalse(Files.exists(tempDir.resolve("old.txt")));
        assertTrue(Files.exists(tempDir.resolve("fresh.txt")));
    }
}
