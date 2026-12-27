package ch.gdevxy.gemumasuta.world;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.bookshelf.OpenBooks;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.modulith.test.ApplicationModuleTest.BootstrapMode;
import org.springframework.test.context.ActiveProfiles;

/** One configuration for all of them, so that one database is started. */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@ApplicationModuleTest(mode = BootstrapMode.DIRECT_DEPENDENCIES)
@AutoConfigureMockMvc
@Import({TestDatabase.class, RemovalWitness.class, OpenBooks.class})
@ActiveProfiles("test")
@interface WorldIntegrationTest {
}
