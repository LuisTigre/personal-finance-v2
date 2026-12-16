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

    @org.junit.jupiter.api.Test
    void storeCodesFromCardStatementsAreDropped() {
        assertEquals("ZABKA", StoreNameMatch.clean("ZABKA Z7180 K.1"));
        assertEquals("ZABKA", StoreNameMatch.clean("ZABKA Z0412 K.2"));
        assertEquals("BIEDRONKA", StoreNameMatch.clean("BIEDRONKA 4411 WARSZAWA"));
        assertEquals("SHELL", StoreNameMatch.clean("SHELL #1234 KRAKOW"));
        assertEquals("Rossmann", StoreNameMatch.clean("Rossmann NR.5 Gdansk"));
    }

    @org.junit.jupiter.api.Test
    void companyFormsAreDropped() {
        assertEquals("Jeronimo Martins Polska", StoreNameMatch.clean("Jeronimo Martins Polska S.A."));
        assertEquals("Lidl", StoreNameMatch.clean("Lidl sp. z o.o. 123"));
        assertEquals("Aldi", StoreNameMatch.clean("Aldi GmbH"));
    }

    @org.junit.jupiter.api.Test
    void namesThatAreNotStoreCodesStay() {
        assertEquals("Studio 54 Bar", StoreNameMatch.clean("Studio 54 Bar"));
        assertEquals("7-Eleven", StoreNameMatch.clean("7-Eleven"));
        assertEquals("Uber Eats", StoreNameMatch.clean("Uber Eats"));
        assertEquals("Casa Pia", StoreNameMatch.clean("Casa Pia"));
    }
}
