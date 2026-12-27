package ch.gdevxy.gemumasuta.illustration;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** Includes identity, so that the real rules decide who may see and change pictures. */
@Retention(RetentionPolicy.RUNTIME)
@ApplicationModuleTest(extraIncludes = {"shared", "identity"})
@AutoConfigureMockMvc
@Import(TestDatabase.class)
@ActiveProfiles("test")
@TestPropertySource(properties = "gemumasuta.illustration.paintings-per-day=3")
@MockitoBean(types = Bookshelf.class)
public @interface IllustrationTest {
}
