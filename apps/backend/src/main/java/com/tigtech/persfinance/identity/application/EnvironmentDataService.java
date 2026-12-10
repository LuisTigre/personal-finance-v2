package com.tigtech.persfinance.identity.application;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.shared.events.EnvironmentDeletionRequestedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class EnvironmentDataService {

    private final EnvironmentMemberRepository environmentMemberRepository;
    private final EnvironmentRepository environmentRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public void deleteEnvironmentCompletely(Environment environment) {
        // Ledger and planning delete their data for this workspace, in this transaction:
        // transactions, then budgets, then accounts and categories.
        eventPublisher.publishEvent(new EnvironmentDeletionRequestedEvent(environment.getId()));

        environmentMemberRepository.deleteAllByEnvironmentId(environment.getId());
        environmentRepository.delete(environment);
    }
}
