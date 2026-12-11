package com.tigtech.persfinance.smartshop.application;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class StoreNameMatchTest {

    @Test
    void quotedNameDropsTimestampScraps() {
        assertEquals("Javca", StoreNameMatch.clean("scrap \"Javca\" 23 9 23 9 47"));
        assertEquals("Javca", StoreNameMatch.clean("Javca 23:09:23"));
    }

    @Test
    void quotedStoreNumberDropsToTheBrand() {
        assertEquals("żabka", StoreNameMatch.clean("Sklep \"żabka\" 23947"));
    }

    @Test
    void cleanedBrandMentionsTheCanonicalStore() {
        assertTrue(StoreNameMatch.mentions(StoreNameMatch.clean("Sklep \"żabka\" 23947"), "Żabka"));
        assertEquals("Javca", StoreNameMatch.displayForm("javca"));
    }
}
