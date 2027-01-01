package ch.gdevxy.gemumasuta;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.assertj.core.api.Assertions.assertThat;

import ch.gdevxy.gemumasuta.shared.GmId;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.web.bind.annotation.RequestMapping;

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

	/** Whatever is added here can be reached without saying whose it is. */
	private static final Set<String> NOBODYS_ENDPOINTS = Set.of(
			"GameController.games", "GameController.combatProfile", "SamplesController.all",
			"IdentityController.options", "LocalSignInController.signIn", "ConnectionController.goOn",
			"IllustrationController.picture", "TableController.view", "TableController.picture", "TableController.stream");

	@ArchTest
	static void every_other_endpoint_asks_who_is_signed_in(JavaClasses classes) {
		var withoutGameMaster = classes.stream().flatMap(type -> type.getMethods().stream())
				.filter(method -> method.isAnnotatedWith(RequestMapping.class) || method.isMetaAnnotatedWith(RequestMapping.class))
				.filter(method -> method.getRawParameterTypes().stream().noneMatch(parameter -> parameter.isEquivalentTo(GmId.class)))
				.map(method -> method.getOwner().getSimpleName() + "." + method.getName());

		assertThat(withoutGameMaster).containsExactlyInAnyOrderElementsOf(NOBODYS_ENDPOINTS);
	}

	@Test
	void contexts_only_use_what_they_declare() {
		System.setProperty("spring.modulith.detection-strategy", "explicitly-annotated");
		ApplicationModules.of(GemumasutaApplication.class).verify();
	}
}
