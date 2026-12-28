package ch.gdevxy.gemumasuta.identity;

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

@Retention(RetentionPolicy.RUNTIME)
@ApplicationModuleTest(extraIncludes = "shared")
@AutoConfigureMockMvc
@Import({TestDatabase.class, PublishedDocuments.class})
@ActiveProfiles("test")
@TestPropertySource(properties = {
		"gemumasuta.identity.google.client-id=google-id", "gemumasuta.identity.google.client-secret=google-secret",
		"gemumasuta.identity.github.client-id=github-id", "gemumasuta.identity.github.client-secret=github-secret",
		"gemumasuta.identity.discord.client-id=discord-id", "gemumasuta.identity.discord.client-secret=discord-secret"
})
@MockitoBean(types = Bookshelf.class)
public @interface IdentityTest {
}
