package ch.gdevxy.gemumasuta.provider;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.bookshelf.Bookshelf;
import ch.gdevxy.gemumasuta.identity.PublishedDocuments;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** Includes identity, so that the real rules decide who may see and change keys. */
@Retention(RetentionPolicy.RUNTIME)
@ApplicationModuleTest(extraIncludes = {"shared", "identity"})
@AutoConfigureMockMvc
@Import({TestDatabase.class, PublishedDocuments.class})
@ActiveProfiles("test")
@MockitoBean(types = Bookshelf.class)
public @interface ProviderTest {
}
