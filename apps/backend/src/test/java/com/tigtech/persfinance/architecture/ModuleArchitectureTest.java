package com.tigtech.persfinance.architecture;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.CompositeArchRule;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

/**
 * Dependency rules between the backend modules.
 *
 * <pre>
 *   identity  &lt;-  ledger  &lt;-  planning  &lt;-  analytics
 *   receipts depends on ledger and identity.
 *   shared depends on no module; every module may use shared.
 * </pre>
 *
 * When a lower module needs something from a higher one, it publishes an event
 * (shared/events) or owns an interface that the higher module implements.
 */
@AnalyzeClasses(packages = "com.tigtech.persfinance", importOptions = ImportOption.DoNotIncludeTests.class)
class ModuleArchitectureTest {

    private static final String BASE = "com.tigtech.persfinance";

    @ArchTest
    static final ArchRule modules_depend_only_in_the_allowed_direction = layeredArchitecture()
            .consideringOnlyDependenciesInLayers()
            .layer("Shared").definedBy(BASE + ".shared..")
            .layer("Identity").definedBy(BASE + ".identity..")
            .layer("Ledger").definedBy(BASE + ".ledger..")
            .layer("Planning").definedBy(BASE + ".planning..")
            .layer("Receipts").definedBy(BASE + ".receipts..")
            .layer("Analytics").definedBy(BASE + ".analytics..")
            .whereLayer("Analytics").mayNotBeAccessedByAnyLayer()
            .whereLayer("Receipts").mayNotBeAccessedByAnyLayer()
            .whereLayer("Planning").mayOnlyBeAccessedByLayers("Analytics")
            .whereLayer("Ledger").mayOnlyBeAccessedByLayers("Planning", "Analytics", "Receipts")
            .whereLayer("Identity").mayOnlyBeAccessedByLayers("Ledger", "Planning", "Analytics", "Receipts")
            .whereLayer("Shared").mayOnlyBeAccessedByLayers("Identity", "Ledger", "Planning", "Analytics", "Receipts");

    @ArchTest
    static final ArchRule modules_are_free_of_cycles = slices()
            .matching(BASE + ".(*)..")
            .should().beFreeOfCycles();

    @ArchTest
    static final ArchRule domain_does_not_depend_on_other_layers = noClasses()
            .that().resideInAPackage(BASE + "..domain..")
            .should().dependOnClassesThat()
            .resideInAnyPackage(BASE + "..application..", BASE + "..infrastructure..", BASE + "..api..");

    @ArchTest
    static final ArchRule no_module_uses_another_modules_api = CompositeArchRule
            .of(apiIsPrivateTo("identity"))
            .and(apiIsPrivateTo("ledger"))
            .and(apiIsPrivateTo("planning"))
            .and(apiIsPrivateTo("receipts"))
            .and(apiIsPrivateTo("analytics"));

    private static ArchRule apiIsPrivateTo(String module) {
        return noClasses()
                .that().resideOutsideOfPackage(BASE + "." + module + "..")
                .should().dependOnClassesThat().resideInAPackage(BASE + "." + module + ".api..")
                .as("no class outside " + module + " depends on " + module + ".api");
    }
}
