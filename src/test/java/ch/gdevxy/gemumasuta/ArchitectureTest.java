package ch.gdevxy.gemumasuta;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

@AnalyzeClasses(packages = "ch.gdevxy.gemumasuta", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

	@ArchTest
	static final ArchRule the_domain_knows_no_framework = noClasses().that().resideInAPackage("..domain..")
			.should().dependOnClassesThat().resideInAnyPackage("org.springframework..", "tools.jackson..", "jakarta..", "java.sql..", "com.google..", "com.openai..", "software.amazon..")
			.allowEmptyShould(true);

	@ArchTest
	static final ArchRule the_domain_knows_no_outer_layer = noClasses().that().resideInAPackage("..domain..")
			.should().dependOnClassesThat().resideInAnyPackage("..application..", "..adapter..")
			.allowEmptyShould(true);

	@ArchTest
	static final ArchRule use_cases_know_no_adapter = noClasses().that().resideInAPackage("..application..")
			.should().dependOnClassesThat().resideInAnyPackage("..adapter..", "org.springframework.web..", "org.springframework.jdbc..", "org.springframework.ai..", "java.sql..")
			.allowEmptyShould(true);

	@ArchTest
	static final ArchRule incoming_and_outgoing_adapters_are_strangers = noClasses().that().resideInAPackage("..adapter.in..")
			.should().dependOnClassesThat().resideInAPackage("..adapter.out..")
			.allowEmptyShould(true);

	@ArchTest
	static final ArchRule controllers_are_incoming_adapters = classes().that()
			.areAnnotatedWith("org.springframework.web.bind.annotation.RestController")
			.should().resideInAPackage("..adapter.in.web..").allowEmptyShould(true);

	@Test
	void contexts_only_use_what_they_declare() {
		System.setProperty("spring.modulith.detection-strategy", "explicitly-annotated");
		ApplicationModules.of(GemumasutaApplication.class).verify();
	}
}
