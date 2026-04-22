package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.ExchangeRate;
import com.tigtech.persfinance.repository.ExchangeRateRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.Set;

/**
 * Fetches daily exchange rates from exchangerate-api (EUR base) and persists
 * them for the supported non-EUR currencies: PLN, USD, AOA.
 *
 * <p>Runs once per day at midnight UTC. Failures are logged and silently swallowed
 * so a transient network issue never breaks the application. Existing rates for
 * the same date are left untouched (no destructive overwrites).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ExchangeRateSyncJob {

    private static final String API_URL = "https://api.exchangerate-api.com/v4/latest/EUR";
    private static final String BASE = "EUR";
    private static final Set<String> TARGETS = Set.of("PLN", "USD", "AOA");

    private final ExchangeRateRepository exchangeRateRepository;

    @Scheduled(cron = "0 0 0 * * *", zone = "UTC")
    @Transactional
    public void syncRates() {
        log.info("ExchangeRateSyncJob: starting daily FX sync");
        try {
            RestTemplate restTemplate = new RestTemplate();
            @SuppressWarnings("unchecked")
            Map<String, Object> response = restTemplate.getForObject(API_URL, Map.class);
            if (response == null) {
                log.warn("ExchangeRateSyncJob: received null response from API — skipping");
                return;
            }

            @SuppressWarnings("unchecked")
            Map<String, Object> rates = (Map<String, Object>) response.get("rates");
            if (rates == null) {
                log.warn("ExchangeRateSyncJob: 'rates' field missing in API response — skipping");
                return;
            }

            LocalDate today = LocalDate.now();
            int saved = 0;

            for (String target : TARGETS) {
                Object rawRate = rates.get(target);
                if (rawRate == null) {
                    log.warn("ExchangeRateSyncJob: rate for {} not found in API response", target);
                    continue;
                }

                BigDecimal rate = new BigDecimal(rawRate.toString());

                boolean exists = exchangeRateRepository
                        .findByBaseCurrencyAndTargetCurrencyAndRateDate(BASE, target, today)
                        .isPresent();

                if (!exists) {
                    exchangeRateRepository.save(ExchangeRate.builder()
                            .baseCurrency(BASE)
                            .targetCurrency(target)
                            .rate(rate)
                            .rateDate(today)
                            .build());
                    saved++;
                }
            }

            log.info("ExchangeRateSyncJob: sync complete — {} new rate(s) saved for {}", saved, today);
        } catch (Exception e) {
            log.error("ExchangeRateSyncJob: sync failed — existing rates remain intact", e);
        }
    }
}
